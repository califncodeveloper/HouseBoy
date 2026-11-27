import { PrismaClient, Role, UserStatus } from '@prisma/client';
import admin from 'firebase-admin';
import { getFirebaseAuth, isFirebaseConfigured } from '../config/firebase.js';

export interface ProvisionAdminOptions {
  uid: string;
  confirm: boolean;
  email?: string;
  name?: string;
  phone?: string;
  prisma?: PrismaClient;
  auth?: admin.auth.Auth;
}

export interface ProvisionAdminResult {
  success: boolean;
  userId: string;
  firebaseUid: string;
  email: string;
  roleAssigned: boolean;
  alreadyAdmin: boolean;
  message: string;
}

/**
 * Provision an Admin User safely.
 *
 * Requirements:
 * 1. Explicit `confirm: true` parameter (prevents accidental elevation).
 * 2. Validates Firebase UID against Firebase Admin SDK Auth.
 * 3. Idempotently creates or updates the database User and assigns the admin UserRole.
 * 4. Preserves any existing roles (e.g. customer, worker) without destructive overwrites.
 * 5. Never invents passwords or circumvents authentication.
 */
export async function provisionAdminUser(
  options: ProvisionAdminOptions
): Promise<ProvisionAdminResult> {
  const { uid, confirm, email: overrideEmail, name: overrideName, phone: overridePhone } = options;

  if (!confirm) {
    throw new Error(
      'Admin provisioning refused: The explicit --confirm flag is required to prevent accidental privilege escalation.'
    );
  }

  if (!uid || typeof uid !== 'string' || uid.trim() === '') {
    throw new Error('Admin provisioning refused: A valid Firebase UID (--uid) is required.');
  }

  const cleanUid = uid.trim();
  const prisma = options.prisma ?? new PrismaClient();
  const ownsPrisma = !options.prisma;

  try {
    // 1. Verify existence of the user in Firebase Auth
    let fbUser: admin.auth.UserRecord | null = null;
    let auth: admin.auth.Auth | null = null;

    if (options.auth) {
      auth = options.auth;
    } else if (isFirebaseConfigured()) {
      auth = getFirebaseAuth();
    }

    if (auth) {
      try {
        fbUser = await auth.getUser(cleanUid);
      } catch (err: unknown) {
        const error = err as Error;
        throw new Error(
          `Firebase user verification failed for UID '${cleanUid}': ${error.message}`
        );
      }
    } else {
      // Firebase not configured in local environment
      if (process.env.NODE_ENV === 'production') {
        throw new Error(
          'Cannot provision admin in production when Firebase Admin SDK is not configured.'
        );
      }
      console.warn(
        `[Warning] Firebase Admin SDK is unconfigured. Proceeding in development mode with UID: ${cleanUid}`
      );
    }

    const email = overrideEmail ?? fbUser?.email;
    if (!email) {
      throw new Error(
        `Cannot provision admin: No email address associated with Firebase UID '${cleanUid}'. Provide an email via --email.`
      );
    }

    const fullName = overrideName ?? fbUser?.displayName ?? 'System Administrator';
    const phone = overridePhone ?? fbUser?.phoneNumber ?? null;

    // 2. Locate or create the database User
    let dbUser = await prisma.user.findFirst({
      where: {
        OR: [{ firebaseUid: cleanUid }, { email }],
      },
      include: {
        userRoles: true,
      },
    });

    if (dbUser) {
      // Update firebaseUid if matched by email, and ensure active status
      dbUser = await prisma.user.update({
        where: { id: dbUser.id },
        data: {
          firebaseUid: cleanUid,
          status: UserStatus.active,
          emailVerified: fbUser ? fbUser.emailVerified : true,
          ...(phone && !dbUser.phone ? { phone } : {}),
        },
        include: {
          userRoles: true,
        },
      });
    } else {
      // Create user record
      dbUser = await prisma.user.create({
        data: {
          firebaseUid: cleanUid,
          email,
          fullName,
          phone,
          status: UserStatus.active,
          emailVerified: fbUser ? fbUser.emailVerified : true,
        },
        include: {
          userRoles: true,
        },
      });
    }

    // 3. Check for existing admin role assignment
    const existingAdminRole = dbUser.userRoles.find((r) => r.role === Role.admin);

    if (existingAdminRole) {
      return {
        success: true,
        userId: dbUser.id,
        firebaseUid: cleanUid,
        email: dbUser.email,
        roleAssigned: false,
        alreadyAdmin: true,
        message: `User '${dbUser.email}' (ID: ${dbUser.id}) is already assigned the 'admin' role.`,
      };
    }

    // 4. Assign admin role
    await prisma.userRole.create({
      data: {
        userId: dbUser.id,
        role: Role.admin,
      },
    });

    return {
      success: true,
      userId: dbUser.id,
      firebaseUid: cleanUid,
      email: dbUser.email,
      roleAssigned: true,
      alreadyAdmin: false,
      message: `Successfully provisioned 'admin' role for user '${dbUser.email}' (ID: ${dbUser.id}).`,
    };
  } finally {
    if (ownsPrisma) {
      await prisma.$disconnect();
    }
  }
}

/**
 * CLI Argument Parser and Runner
 */
async function runCli(): Promise<void> {
  const args = process.argv.slice(2);

  function getArg(flag: string): string | undefined {
    const idx = args.indexOf(flag);
    if (idx !== -1 && idx + 1 < args.length) {
      return args[idx + 1];
    }
    return undefined;
  }

  const hasFlag = (flag: string): boolean => args.includes(flag);

  const uid = getArg('--uid');
  const confirm = hasFlag('--confirm');
  const email = getArg('--email');
  const name = getArg('--name');
  const phone = getArg('--phone');

  console.log('================================================================');
  console.log('          HOUSE BOY - ADMIN PROVISIONING UTILITY                ');
  console.log('================================================================');

  if (!uid) {
    console.error('ERROR: Missing required argument: --uid <firebase_uid>');
    console.log('\nUsage:');
    console.log(
      '  pnpm --filter @house-boy/api run admin:provision -- --uid <firebase_uid> --confirm [--email <email>] [--name <name>]\n'
    );
    console.log('Flags:');
    console.log('  --uid <uid>       Firebase Authentication UID (Required)');
    console.log('  --confirm         Explicit confirmation required for privilege escalation');
    console.log('  --email <email>   Optional email override if not in Firebase Auth');
    console.log('  --name <name>     Optional admin display name override\n');
    process.exit(1);
  }

  if (!confirm) {
    console.error('ERROR: Privilege escalation refused.');
    console.error('The --confirm flag must be explicitly passed to assign admin privileges.\n');
    process.exit(1);
  }

  try {
    const result = await provisionAdminUser({
      uid,
      confirm,
      email,
      name,
      phone,
    });

    console.log('\nResult:');
    console.log(`  Status       : SUCCESS`);
    console.log(`  User ID      : ${result.userId}`);
    console.log(`  Firebase UID : ${result.firebaseUid}`);
    console.log(`  Email        : ${result.email}`);
    console.log(`  Admin Role   : ${result.alreadyAdmin ? 'Already Existed' : 'Newly Assigned'}`);
    console.log(`  Message      : ${result.message}\n`);
    console.log('================================================================');
    process.exit(0);
  } catch (error) {
    console.error('\nERROR: Admin provisioning failed:');
    console.error(error instanceof Error ? error.message : error);
    console.log('================================================================\n');
    process.exit(1);
  }
}

// Check if running as script
if (
  import.meta.url === `file://${process.argv[1]}` ||
  process.argv[1]?.endsWith('provision-admin.ts')
) {
  runCli();
}
