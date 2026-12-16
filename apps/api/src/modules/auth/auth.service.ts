import type admin from 'firebase-admin';
import { Role, UserStatus, WorkerVerificationStatus } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { firebaseService } from '../../config/firebase.js';
import { BadRequestError, ConflictError } from '../../common/errors/app-error.js';
import type { UserWithRelations } from '../../common/types/index.js';
import type { SyncAuthInput } from './auth.schema.js';
import { logger } from '../../common/utils/logger.js';

export interface SanitizedCustomerProfile {
  id: string;
  preferredLanguage: string;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  specialInstructions: string | null;
}

export interface SanitizedWorkerProfile {
  id: string;
  verificationStatus: WorkerVerificationStatus;
  isVerified: boolean;
  isAvailable: boolean;
  bio: string | null;
  experienceYears: number | null;
  averageRating: number;
  totalReviews: number;
  totalCompletedJobs: number;
}

export interface SanitizedUserProfile {
  id: string;
  firebaseUid: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatus;
  emailVerified: boolean;
  phoneVerified: boolean;
  roles: Role[];
  customerProfile: SanitizedCustomerProfile | null;
  workerProfile: SanitizedWorkerProfile | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Strips all sensitive credentials, document URLs/numbers, and internal tracking fields.
 * Safe for client presentation.
 */
export function formatAuthUser(user: UserWithRelations): SanitizedUserProfile {
  return {
    id: user.id,
    firebaseUid: user.firebaseUid,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    status: user.status,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    roles: user.userRoles.map((ur) => ur.role),
    customerProfile: user.customerProfile
      ? {
          id: user.customerProfile.id,
          preferredLanguage: user.customerProfile.preferredLanguage,
          emergencyContactName: user.customerProfile.emergencyContactName,
          emergencyContactPhone: user.customerProfile.emergencyContactPhone,
          specialInstructions: user.customerProfile.specialInstructions,
        }
      : null,
    workerProfile: user.workerProfile
      ? {
          id: user.workerProfile.id,
          verificationStatus: user.workerProfile.verificationStatus,
          isVerified: user.workerProfile.isVerified,
          isAvailable: user.workerProfile.isAvailable,
          bio: user.workerProfile.bio,
          experienceYears: user.workerProfile.experienceYears
            ? Number(user.workerProfile.experienceYears)
            : null,
          averageRating: Number(user.workerProfile.averageRating),
          totalReviews: user.workerProfile.totalReviews,
          totalCompletedJobs: user.workerProfile.totalCompletedJobs,
        }
      : null,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * Synchronizes an authenticated Firebase identity with MySQL user record.
 * - Extracts UID strictly from verified token.
 * - Enforces required fields from schema (email, fullName).
 * - Assigns only customer role on registration.
 * - Preserves existing roles and account status.
 * - Rejects admin role self-assignment and status overrides.
 * - Handles duplicate UID, email and phone conflicts safely.
 */
export async function syncUserIdentity(
  decodedToken: admin.auth.DecodedIdToken,
  input: SyncAuthInput
): Promise<SanitizedUserProfile> {
  const firebaseUid = decodedToken.uid;

  // Retrieve additional verified identity info from Firebase Admin if needed and configured
  let fbRecord: admin.auth.UserRecord | null = null;
  if (firebaseService.isConfigured()) {
    try {
      const auth = firebaseService.getFirebaseAuth();
      fbRecord = await auth.getUser(firebaseUid);
    } catch (err) {
      logger.debug(
        { err, firebaseUid },
        'Firebase getUser lookup skipped or failed during sync'
      );
    }
  }

  // Resolve verified or supplied email
  const resolvedEmail =
    decodedToken.email || fbRecord?.email || input.email;

  if (!resolvedEmail || resolvedEmail.trim() === '') {
    throw new BadRequestError(
      'Email address is required for user synchronization',
      'MISSING_REQUIRED_EMAIL'
    );
  }

  const cleanEmail = resolvedEmail.trim().toLowerCase();

  // Resolve verified or supplied full name
  const resolvedFullName =
    input.fullName ||
    (decodedToken.name as string | undefined) ||
    fbRecord?.displayName;

  if (!resolvedFullName || resolvedFullName.trim() === '') {
    throw new BadRequestError(
      'Full name is required for user synchronization',
      'MISSING_REQUIRED_FULL_NAME'
    );
  }

  const cleanFullName = resolvedFullName.trim();

  // Resolve phone and avatar
  const resolvedPhone =
    input.phone !== undefined
      ? input.phone
      : decodedToken.phone_number || fbRecord?.phoneNumber || null;

  const resolvedAvatarUrl =
    input.avatarUrl !== undefined
      ? input.avatarUrl
      : (decodedToken.picture as string | undefined) || fbRecord?.photoURL || null;

  const emailVerified =
    decodedToken.email_verified === true || fbRecord?.emailVerified === true;
  const phoneVerified = Boolean(decodedToken.phone_number || fbRecord?.phoneNumber);

  // Check if user already exists by firebaseUid
  const existingUserByUid = await prisma.user.findFirst({
    where: { firebaseUid, deletedAt: null },
    include: {
      userRoles: true,
      customerProfile: true,
      workerProfile: true,
    },
  });

  if (existingUserByUid) {
    // 1. Check if email conflicts with another user
    if (cleanEmail !== existingUserByUid.email) {
      const userWithEmail = await prisma.user.findFirst({
        where: { email: cleanEmail, deletedAt: null },
      });
      if (userWithEmail && userWithEmail.id !== existingUserByUid.id) {
        throw new ConflictError(
          'Email address is already in use by another account',
          'EMAIL_ALREADY_EXISTS'
        );
      }
    }

    // 2. Check if phone conflicts with another user
    if (resolvedPhone && resolvedPhone !== existingUserByUid.phone) {
      const userWithPhone = await prisma.user.findFirst({
        where: { phone: resolvedPhone, deletedAt: null },
      });
      if (userWithPhone && userWithPhone.id !== existingUserByUid.id) {
        throw new ConflictError(
          'Phone number is already associated with another account',
          'PHONE_ALREADY_EXISTS'
        );
      }
    }

    // 3. Atomically update user profile while preserving roles and account status
    const updatedUser = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: existingUserByUid.id },
        data: {
          fullName: cleanFullName,
          avatarUrl: resolvedAvatarUrl ?? existingUserByUid.avatarUrl,
          // Never wipe a saved phone just because this login's token carries none.
          ...(resolvedPhone ? { phone: resolvedPhone } : {}),
          ...(cleanEmail !== existingUserByUid.email ? { email: cleanEmail } : {}),
          emailVerified: emailVerified || existingUserByUid.emailVerified,
          phoneVerified: phoneVerified || existingUserByUid.phoneVerified,
          // CRITICAL: status is NEVER updated here, preserving existing status
        },
      });

      // CRITICAL: Preserve all existing roles (worker, admin, customer).
      // When a new customer self-registers without any role, grant customer role.
      // Do NOT force-add customer role if the account is purely a worker account.
      if (existingUserByUid.userRoles.length === 0) {
        await tx.userRole.create({
          data: {
            userId: existingUserByUid.id,
            role: Role.customer,
          },
        });
      }

      // Ensure customer profile exists
      if (!existingUserByUid.customerProfile) {
        await tx.customerProfile.create({
          data: {
            userId: existingUserByUid.id,
            preferredLanguage: input.preferredLanguage || 'en',
            emergencyContactName: input.emergencyContactName ?? null,
            emergencyContactPhone: input.emergencyContactPhone ?? null,
            specialInstructions: input.specialInstructions ?? null,
          },
        });
      }

      return tx.user.findUniqueOrThrow({
        where: { id: existingUserByUid.id },
        include: {
          userRoles: true,
          customerProfile: true,
          workerProfile: true,
        },
      });
    });

    return formatAuthUser(updatedUser);
  }

  // User does NOT exist by UID: verify email uniqueness
  const existingUserByEmail = await prisma.user.findFirst({
    where: { email: cleanEmail, deletedAt: null },
  });

  if (existingUserByEmail) {
    throw new ConflictError(
      'An account with this email address already exists with a different identity',
      'IDENTITY_CONFLICT'
    );
  }

  // Verify phone uniqueness
  if (resolvedPhone) {
    const existingUserByPhone = await prisma.user.findFirst({
      where: { phone: resolvedPhone, deletedAt: null },
    });

    if (existingUserByPhone) {
      throw new ConflictError(
        'An account with this phone number already exists',
        'PHONE_ALREADY_EXISTS'
      );
    }
  }

  // Atomically create User, CustomerProfile, and UserRole(customer)
  const newUser = await prisma.$transaction(async (tx) => {
    return tx.user.create({
      data: {
        firebaseUid,
        email: cleanEmail,
        fullName: cleanFullName,
        phone: resolvedPhone || null,
        avatarUrl: resolvedAvatarUrl || null,
        status: UserStatus.active, // New self-registered user is active
        emailVerified,
        phoneVerified,
        userRoles: {
          create: {
            role: Role.customer,
          },
        },
        customerProfile: {
          create: {
            preferredLanguage: input.preferredLanguage || 'en',
            emergencyContactName: input.emergencyContactName ?? null,
            emergencyContactPhone: input.emergencyContactPhone ?? null,
            specialInstructions: input.specialInstructions ?? null,
          },
        },
      },
      include: {
        userRoles: true,
        customerProfile: true,
        workerProfile: true,
      },
    });
  });

  return formatAuthUser(newUser);
}
