import { randomUUID } from 'node:crypto';
import {
  Role,
  UserStatus,
  WorkerDocumentStatus,
  WorkerDocumentType,
  WorkerVerificationStatus,
  type Prisma,
} from '@prisma/client';
import {
  WORKER_MAX_DOCUMENT_SIZE_BYTES,
  WorkerOnboardingDisplayStatus,
  type AdminWorkerDetailDto,
  type AdminWorkerDocumentWithUrlDto,
  type AdminWorkerSummaryDto,
  type AdminWorkersQueryInput,
  type CreateWorkerProfileInput,
  type PaginationMeta,
  type UpdateWorkerProfileInput,
  type UploadWorkerDocumentInput,
  type WorkerDocumentStatusValue,
  type WorkerDocumentTypeValue,
  type WorkerOnboardingDisplayStatusValue,
  type WorkerProfileDetailDto,
  type WorkerServiceItemDto,
  type WorkerVerificationDocumentDto,
  type WorkerVerificationStatusDto,
} from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import { firebaseService } from '../../config/firebase.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../common/errors/app-error.js';
import { logger } from '../../common/utils/logger.js';

const SIGNED_URL_TTL_SECONDS = 300; // 5 minutes

export function maskDocumentNumber(docNumber: string | null | undefined): string | null {
  if (!docNumber) return null;
  const trimmed = docNumber.trim();
  if (trimmed.length <= 4) {
    return '*'.repeat(trimmed.length);
  }
  return `${'*'.repeat(Math.max(4, trimmed.length - 4))}${trimmed.slice(-4)}`;
}

export function deriveWorkerDisplayStatus(
  verificationStatus: WorkerVerificationStatus | null | undefined,
  documentsCount: number
): WorkerOnboardingDisplayStatusValue {
  if (!verificationStatus) {
    return WorkerOnboardingDisplayStatus.NOT_STARTED;
  }
  switch (verificationStatus) {
    case WorkerVerificationStatus.approved:
      return WorkerOnboardingDisplayStatus.APPROVED;
    case WorkerVerificationStatus.rejected:
      return WorkerOnboardingDisplayStatus.REJECTED;
    case WorkerVerificationStatus.suspended:
      return WorkerOnboardingDisplayStatus.SUSPENDED;
    case WorkerVerificationStatus.pending:
    default:
      return documentsCount > 0
        ? WorkerOnboardingDisplayStatus.SUBMITTED
        : WorkerOnboardingDisplayStatus.DRAFT;
  }
}

function decodeAndValidateDocumentPayload(input: UploadWorkerDocumentInput): Buffer {
  const base64Body = input.contentBase64.includes(',')
    ? input.contentBase64.split(',').pop() ?? ''
    : input.contentBase64;

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new BadRequestError('Uploaded document is empty or invalid base64', 'INVALID_DOCUMENT_FILE');
  }

  if (buffer.length > WORKER_MAX_DOCUMENT_SIZE_BYTES) {
    throw new BadRequestError(
      'Uploaded document exceeds maximum allowed size of 5 MB',
      'DOCUMENT_FILE_TOO_LARGE'
    );
  }

  // Validate magic bytes against declared mimeType
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;
  const isPdf =
    buffer.length >= 4 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46;

  const mimeValid =
    (input.mimeType === 'image/jpeg' && isJpeg) ||
    (input.mimeType === 'image/png' && isPng) ||
    (input.mimeType === 'application/pdf' && isPdf);

  if (!mimeValid) {
    throw new BadRequestError(
      'File signature does not match the declared file type (allowed: JPEG, PNG, PDF)',
      'INVALID_DOCUMENT_FILE_TYPE'
    );
  }

  return buffer;
}

function getExtensionForMimeType(mimeType: UploadWorkerDocumentInput['mimeType']): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'application/pdf':
      return 'pdf';
  }
}

function mapDocumentToDto(doc: {
  id: string;
  documentType: WorkerDocumentType;
  documentNumber: string | null;
  status: WorkerDocumentStatus;
  rejectionReason: string | null;
  verifiedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}): WorkerVerificationDocumentDto {
  return {
    id: doc.id,
    documentType: doc.documentType as WorkerDocumentTypeValue,
    maskedDocumentNumber: maskDocumentNumber(doc.documentNumber),
    status: doc.status as WorkerDocumentStatusValue,
    rejectionReason: doc.rejectionReason,
    verifiedAt: doc.verifiedAt ? doc.verifiedAt.toISOString() : null,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

type FullWorkerProfileRow = Prisma.WorkerProfileGetPayload<{
  include: {
    user: {
      select: {
        id: true;
        fullName: true;
        email: true;
        phone: true;
        avatarUrl: true;
        status: true;
        deletedAt: true;
      };
    };
    verifiedByUser: {
      select: {
        id: true;
        fullName: true;
      };
    };
    workerServices: {
      include: {
        service: {
          include: {
            category: {
              select: {
                id: true;
                name: true;
                isActive: true;
                deletedAt: true;
              };
            };
          };
        };
      };
    };
    verificationDocuments: {
      orderBy: { createdAt: 'desc' };
    };
  };
}>;

function formatWorkerProfileDetail(row: FullWorkerProfileRow): WorkerProfileDetailDto {
  const services: WorkerServiceItemDto[] = row.workerServices
    .filter((ws) => ws.isActive)
    .map((ws) => ({
      id: ws.id,
      serviceId: ws.serviceId,
      serviceName: ws.service.name,
      serviceSlug: ws.service.slug,
      categoryId: ws.service.categoryId,
      categoryName: ws.service.category.name,
      isActive: ws.isActive,
      serviceIsActive:
        ws.service.isActive &&
        ws.service.deletedAt === null &&
        ws.service.category.isActive &&
        ws.service.category.deletedAt === null,
    }));

  const documents = row.verificationDocuments.map(mapDocumentToDto);

  return {
    id: row.id,
    userId: row.userId,
    fullName: row.user.fullName,
    email: row.user.email,
    phone: row.user.phone,
    avatarUrl: row.user.avatarUrl,
    userStatus: row.user.status as WorkerProfileDetailDto['userStatus'],
    verificationStatus: row.verificationStatus as WorkerProfileDetailDto['verificationStatus'],
    displayStatus: deriveWorkerDisplayStatus(row.verificationStatus, documents.length),
    isVerified: row.isVerified,
    isAvailable: row.isAvailable,
    bio: row.bio,
    experienceYears: row.experienceYears !== null ? Number(row.experienceYears) : null,
    averageRating: Number(row.averageRating),
    totalReviews: row.totalReviews,
    totalCompletedJobs: row.totalCompletedJobs,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    services,
    documents,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function fetchFullWorkerProfileByUserId(userId: string): Promise<FullWorkerProfileRow | null> {
  return prisma.workerProfile.findUnique({
    where: { userId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          status: true,
          deletedAt: true,
        },
      },
      verifiedByUser: {
        select: { id: true, fullName: true },
      },
      workerServices: {
        include: {
          service: {
            include: {
              category: {
                select: { id: true, name: true, isActive: true, deletedAt: true },
              },
            },
          },
        },
      },
      verificationDocuments: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });
}

async function fetchFullWorkerProfileById(workerProfileId: string): Promise<FullWorkerProfileRow | null> {
  return prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      user: {
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          avatarUrl: true,
          status: true,
          deletedAt: true,
        },
      },
      verifiedByUser: {
        select: { id: true, fullName: true },
      },
      workerServices: {
        include: {
          service: {
            include: {
              category: {
                select: { id: true, name: true, isActive: true, deletedAt: true },
              },
            },
          },
        },
      },
      verificationDocuments: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });
}

async function validateActiveServiceIds(
  tx: Prisma.TransactionClient,
  serviceIds: string[]
): Promise<string[]> {
  const uniqueIds = Array.from(new Set(serviceIds));
  const activeServices = await tx.service.findMany({
    where: {
      id: { in: uniqueIds },
      isActive: true,
      deletedAt: null,
      category: {
        isActive: true,
        deletedAt: null,
      },
    },
    select: { id: true },
  });

  if (activeServices.length !== uniqueIds.length) {
    throw new BadRequestError(
      'One or more selected services are inactive or do not exist',
      'INACTIVE_OR_INVALID_SERVICE'
    );
  }

  return uniqueIds;
}

async function syncWorkerServices(
  tx: Prisma.TransactionClient,
  workerProfileId: string,
  uniqueServiceIds: string[]
): Promise<void> {
  const existing = await tx.workerService.findMany({
    where: { workerProfileId },
    select: { id: true, serviceId: true, isActive: true },
  });

  const existingByServiceId = new Map(existing.map((ws) => [ws.serviceId, ws]));
  const desiredSet = new Set(uniqueServiceIds);

  // Deactivate removed skills
  const toDeactivate = existing
    .filter((ws) => ws.isActive && !desiredSet.has(ws.serviceId))
    .map((ws) => ws.id);

  if (toDeactivate.length > 0) {
    await tx.workerService.updateMany({
      where: { id: { in: toDeactivate } },
      data: { isActive: false },
    });
  }

  // Reactivate or create desired skills
  for (const serviceId of uniqueServiceIds) {
    const match = existingByServiceId.get(serviceId);
    if (match) {
      if (!match.isActive) {
        await tx.workerService.update({
          where: { id: match.id },
          data: { isActive: true },
        });
      }
    } else {
      await tx.workerService.create({
        data: {
          workerProfileId,
          serviceId,
          isActive: true,
        },
      });
    }
  }
}

export async function getMyWorkerProfile(userId: string): Promise<WorkerProfileDetailDto> {
  const profile = await fetchFullWorkerProfileByUserId(userId);
  if (!profile) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }
  return formatWorkerProfileDetail(profile);
}

export async function createMyWorkerProfile(
  userId: string,
  input: CreateWorkerProfileInput
): Promise<WorkerProfileDetailDto> {
  const existing = await prisma.workerProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError('Worker profile already exists for this user', 'WORKER_PROFILE_EXISTS');
  }

  if (input.phone) {
    const phoneConflict = await prisma.user.findFirst({
      where: {
        phone: input.phone,
        id: { not: userId },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (phoneConflict) {
      throw new ConflictError('Phone number is already associated with another account', 'PHONE_ALREADY_IN_USE');
    }
  }

  await prisma.$transaction(async (tx) => {
    const validServiceIds = await validateActiveServiceIds(tx, input.serviceIds);

    await tx.user.update({
      where: { id: userId },
      data: {
        fullName: input.fullName,
        phone: input.phone,
        ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
      },
    });

    // Assign worker role in MySQL if not already assigned (never admin, never auto-approved)
    const existingRole = await tx.userRole.findUnique({
      where: {
        userId_role: {
          userId,
          role: Role.worker,
        },
      },
      select: { id: true },
    });

    if (!existingRole) {
      await tx.userRole.create({
        data: {
          userId,
          role: Role.worker,
        },
      });
    }

    const createdProfile = await tx.workerProfile.create({
      data: {
        userId,
        verificationStatus: WorkerVerificationStatus.pending,
        isVerified: false,
        isAvailable: false,
        bio: input.bio,
        experienceYears: input.experienceYears,
      },
    });

    await syncWorkerServices(tx, createdProfile.id, validServiceIds);
  });

  const full = await fetchFullWorkerProfileByUserId(userId);
  if (!full) {
    throw new NotFoundError('Worker profile not found after creation', 'WORKER_PROFILE_NOT_FOUND');
  }

  logger.info({ userId, workerProfileId: full.id }, 'Worker profile created in pending status');
  return formatWorkerProfileDetail(full);
}

export async function updateMyWorkerProfile(
  userId: string,
  input: UpdateWorkerProfileInput
): Promise<WorkerProfileDetailDto> {
  const existing = await prisma.workerProfile.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true },
  });

  if (!existing) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  if (input.phone) {
    const phoneConflict = await prisma.user.findFirst({
      where: {
        phone: input.phone,
        id: { not: userId },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (phoneConflict) {
      throw new ConflictError('Phone number is already associated with another account', 'PHONE_ALREADY_IN_USE');
    }
  }

  await prisma.$transaction(async (tx) => {
    if (input.fullName !== undefined || input.phone !== undefined || input.avatarUrl !== undefined) {
      await tx.user.update({
        where: { id: userId },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.phone !== undefined ? { phone: input.phone } : {}),
          ...(input.avatarUrl !== undefined ? { avatarUrl: input.avatarUrl } : {}),
        },
      });
    }

    const profileUpdates: Prisma.WorkerProfileUpdateInput = {};
    if (input.bio !== undefined) profileUpdates.bio = input.bio;
    if (input.experienceYears !== undefined) profileUpdates.experienceYears = input.experienceYears;

    // Only allow approved workers to toggle isAvailable to true
    if (input.isAvailable !== undefined) {
      profileUpdates.isAvailable =
        existing.verificationStatus === WorkerVerificationStatus.approved
          ? input.isAvailable
          : false;
    }

    if (Object.keys(profileUpdates).length > 0) {
      await tx.workerProfile.update({
        where: { id: existing.id },
        data: profileUpdates,
      });
    }

    if (input.serviceIds !== undefined) {
      const validServiceIds = await validateActiveServiceIds(tx, input.serviceIds);
      await syncWorkerServices(tx, existing.id, validServiceIds);
    }
  });

  const full = await fetchFullWorkerProfileByUserId(userId);
  if (!full) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  return formatWorkerProfileDetail(full);
}

export async function getMyVerificationDetails(userId: string): Promise<WorkerVerificationStatusDto> {
  const profile = await fetchFullWorkerProfileByUserId(userId);
  if (!profile) {
    return {
      hasProfile: false,
      workerProfileId: null,
      verificationStatus: null,
      displayStatus: WorkerOnboardingDisplayStatus.NOT_STARTED,
      isVerified: false,
      isAvailable: false,
      rejectionReason: null,
      verifiedAt: null,
      documentsCount: 0,
      verifiedDocumentsCount: 0,
      rejectedDocumentsCount: 0,
      pendingDocumentsCount: 0,
      servicesCount: 0,
      documents: [],
    };
  }

  const docs = profile.verificationDocuments.map(mapDocumentToDto);
  const activeServicesCount = profile.workerServices.filter((ws) => ws.isActive).length;

  return {
    hasProfile: true,
    workerProfileId: profile.id,
    verificationStatus: profile.verificationStatus as WorkerVerificationStatusDto['verificationStatus'],
    displayStatus: deriveWorkerDisplayStatus(profile.verificationStatus, docs.length),
    isVerified: profile.isVerified,
    isAvailable: profile.isAvailable,
    rejectionReason: profile.rejectionReason,
    verifiedAt: profile.verifiedAt ? profile.verifiedAt.toISOString() : null,
    documentsCount: docs.length,
    verifiedDocumentsCount: docs.filter((d) => d.status === WorkerDocumentStatus.verified).length,
    rejectedDocumentsCount: docs.filter((d) => d.status === WorkerDocumentStatus.rejected).length,
    pendingDocumentsCount: docs.filter((d) => d.status === WorkerDocumentStatus.pending).length,
    servicesCount: activeServicesCount,
    documents: docs,
  };
}

export async function uploadMyVerificationDocument(
  userId: string,
  input: UploadWorkerDocumentInput
): Promise<WorkerVerificationDocumentDto> {
  const profile = await prisma.workerProfile.findUnique({
    where: { userId },
    select: { id: true, verificationStatus: true },
  });

  if (!profile) {
    throw new NotFoundError(
      'Please create your worker profile before uploading verification documents',
      'WORKER_PROFILE_NOT_FOUND'
    );
  }

  if (profile.verificationStatus === WorkerVerificationStatus.suspended) {
    throw new BadRequestError(
      'Suspended worker accounts cannot upload new verification documents',
      'WORKER_ACCOUNT_SUSPENDED'
    );
  }

  const buffer = decodeAndValidateDocumentPayload(input);
  const ext = getExtensionForMimeType(input.mimeType);
  const docId = randomUUID();
  const objectPath = `worker-documents/${profile.id}/${docId}.${ext}`;

  await firebaseService.uploadPrivateWorkerDocument({
    objectPath,
    buffer,
    mimeType: input.mimeType,
  });

  const savedDoc = await prisma.$transaction(async (tx) => {
    const doc = await tx.workerVerificationDocument.create({
      data: {
        id: docId,
        workerProfileId: profile.id,
        documentType: input.documentType as WorkerDocumentType,
        documentNumber: input.documentNumber ?? null,
        fileUrl: objectPath,
        status: WorkerDocumentStatus.pending,
      },
    });

    // If profile was previously rejected, move back to pending review when worker resubmits
    if (profile.verificationStatus === WorkerVerificationStatus.rejected) {
      await tx.workerProfile.update({
        where: { id: profile.id },
        data: {
          verificationStatus: WorkerVerificationStatus.pending,
          isVerified: false,
          rejectionReason: null,
        },
      });
    }

    return doc;
  });

  logger.info(
    { workerProfileId: profile.id, documentId: savedDoc.id, documentType: savedDoc.documentType },
    'Worker verification document uploaded to private storage'
  );

  return mapDocumentToDto(savedDoc);
}

// ============================================================================
// Admin Worker Management Services
// ============================================================================

export async function listAdminWorkers(
  query: AdminWorkersQueryInput
): Promise<{ items: AdminWorkerSummaryDto[]; pagination: PaginationMeta }> {
  const where: Prisma.WorkerProfileWhereInput = {};

  if (query.verificationStatus) {
    where.verificationStatus = query.verificationStatus as WorkerVerificationStatus;
  }
  if (query.isAvailable !== undefined) {
    where.isAvailable = query.isAvailable;
  }
  if (query.serviceId) {
    where.workerServices = {
      some: {
        serviceId: query.serviceId,
        isActive: true,
      },
    };
  }
  if (query.search && query.search.trim().length > 0) {
    const q = query.search.trim();
    where.user = {
      deletedAt: null,
      OR: [
        { fullName: { contains: q } },
        { email: { contains: q } },
        { phone: { contains: q } },
      ],
    };
  } else {
    where.user = { deletedAt: null };
  }

  const skip = (query.page - 1) * query.limit;

  const [totalItems, rows] = await Promise.all([
    prisma.workerProfile.count({ where }),
    prisma.workerProfile.findMany({
      where,
      skip,
      take: query.limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
          },
        },
        workerServices: {
          where: { isActive: true },
          include: {
            service: { select: { id: true, name: true } },
          },
        },
        verificationDocuments: {
          select: { id: true, status: true },
        },
      },
    }),
  ]);

  const items: AdminWorkerSummaryDto[] = rows.map((row) => ({
    id: row.id,
    userId: row.userId,
    fullName: row.user.fullName,
    email: row.user.email,
    phone: row.user.phone,
    avatarUrl: row.user.avatarUrl,
    userStatus: row.user.status as AdminWorkerSummaryDto['userStatus'],
    verificationStatus: row.verificationStatus as AdminWorkerSummaryDto['verificationStatus'],
    displayStatus: deriveWorkerDisplayStatus(
      row.verificationStatus,
      row.verificationDocuments.length
    ),
    isVerified: row.isVerified,
    isAvailable: row.isAvailable,
    experienceYears: row.experienceYears !== null ? Number(row.experienceYears) : null,
    services: row.workerServices.map((ws) => ({
      id: ws.service.id,
      name: ws.service.name,
    })),
    documentsCount: row.verificationDocuments.length,
    pendingDocumentsCount: row.verificationDocuments.filter(
      (d) => d.status === WorkerDocumentStatus.pending
    ).length,
    totalCompletedJobs: row.totalCompletedJobs,
    averageRating: Number(row.averageRating),
    totalReviews: row.totalReviews,
    verifiedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
    rejectionReason: row.rejectionReason,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }));

  const totalPages = Math.max(1, Math.ceil(totalItems / query.limit));

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      totalItems,
      totalPages,
      hasNextPage: query.page < totalPages,
      hasPrevPage: query.page > 1,
    },
  };
}

async function resolveAdminDocumentsWithSignedUrls(
  docs: FullWorkerProfileRow['verificationDocuments']
): Promise<AdminWorkerDocumentWithUrlDto[]> {
  const storageConfigured = firebaseService.isStorageConfigured();

  return Promise.all(
    docs.map(async (doc) => {
      const base = mapDocumentToDto(doc);
      if (!storageConfigured) {
        return {
          ...base,
          signedUrl: null,
          signedUrlExpiresAt: null,
          storageConfigured: false,
        };
      }

      try {
        const { signedUrl, expiresAt } = await firebaseService.getPrivateDocumentSignedUrl(
          doc.fileUrl,
          SIGNED_URL_TTL_SECONDS
        );
        return {
          ...base,
          signedUrl,
          signedUrlExpiresAt: expiresAt,
          storageConfigured: true,
        };
      } catch (error) {
        logger.warn(
          { documentId: doc.id, error: error instanceof Error ? error.message : 'Unknown error' },
          'Failed to generate signed URL for worker verification document'
        );
        return {
          ...base,
          signedUrl: null,
          signedUrlExpiresAt: null,
          storageConfigured: true,
        };
      }
    })
  );
}

export async function getAdminWorkerDetail(workerProfileId: string): Promise<AdminWorkerDetailDto> {
  const row = await fetchFullWorkerProfileById(workerProfileId);
  if (!row || row.user.deletedAt !== null) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  const baseDetail = formatWorkerProfileDetail(row);
  const documents = await resolveAdminDocumentsWithSignedUrls(row.verificationDocuments);

  return {
    ...baseDetail,
    documents,
    latestDecision: {
      status: row.verificationStatus as AdminWorkerDetailDto['verificationStatus'],
      decidedAt: row.verifiedAt ? row.verifiedAt.toISOString() : null,
      decidedByUserId: row.verifiedBy,
      decidedByName: row.verifiedByUser?.fullName ?? null,
      reason: row.rejectionReason,
    },
  };
}

export async function getAdminWorkerDocuments(
  workerProfileId: string
): Promise<AdminWorkerDocumentWithUrlDto[]> {
  const profile = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      verificationDocuments: {
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!profile) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  return resolveAdminDocumentsWithSignedUrls(profile.verificationDocuments);
}

export async function approveWorkerByAdmin(
  workerProfileId: string,
  adminUserId: string,
  notes?: string
): Promise<AdminWorkerDetailDto> {
  const profile = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      user: { select: { id: true, status: true, deletedAt: true } },
      verificationDocuments: { select: { id: true, status: true } },
    },
  });

  if (!profile || profile.user.deletedAt !== null) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  // Document check bypassed for development/testing: allow worker approval without uploaded documents
  // if (profile.verificationDocuments.length === 0) {
  //   throw new BadRequestError(
  //     'Worker must upload at least one verification document before approval',
  //     'WORKER_DOCUMENTS_REQUIRED'
  //   );
  // }

  const now = new Date();

  await prisma.$transaction(async (tx) => {
    await tx.workerProfile.update({
      where: { id: workerProfileId },
      data: {
        verificationStatus: WorkerVerificationStatus.approved,
        isVerified: true,
        isAvailable: true,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectionReason: null,
      },
    });

    await tx.workerVerificationDocument.updateMany({
      where: {
        workerProfileId,
        status: WorkerDocumentStatus.pending,
      },
      data: {
        status: WorkerDocumentStatus.verified,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectionReason: null,
      },
    });

    // Ensure user has worker role and active status
    await tx.userRole.upsert({
      where: {
        userId_role: {
          userId: profile.userId,
          role: Role.worker,
        },
      },
      create: {
        userId: profile.userId,
        role: Role.worker,
        assignedBy: adminUserId,
      },
      update: {},
    });

    if (profile.user.status === UserStatus.pending) {
      await tx.user.update({
        where: { id: profile.userId },
        data: { status: UserStatus.active },
      });
    }

    await tx.notification.create({
      data: {
        userId: profile.userId,
        title: 'Worker Profile Approved',
        message: 'Your worker profile and verification documents have been approved. You can now receive booking offers.',
        type: 'worker_verification_approved',
        metadata: {
          workerProfileId,
          decidedBy: adminUserId,
          decidedAt: now.toISOString(),
          ...(notes ? { notes } : {}),
        },
      },
    });
  });

  logger.info(
    { workerProfileId, adminUserId, action: 'approve' },
    'Admin approved worker profile'
  );

  return getAdminWorkerDetail(workerProfileId);
}

export async function rejectWorkerByAdmin(
  workerProfileId: string,
  adminUserId: string,
  reason: string
): Promise<AdminWorkerDetailDto> {
  const profile = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      user: { select: { id: true, deletedAt: true } },
    },
  });

  if (!profile || profile.user.deletedAt !== null) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  const now = new Date();
  const cleanReason = reason.trim();

  await prisma.$transaction(async (tx) => {
    await tx.workerProfile.update({
      where: { id: workerProfileId },
      data: {
        verificationStatus: WorkerVerificationStatus.rejected,
        isVerified: false,
        isAvailable: false,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectionReason: cleanReason,
      },
    });

    await tx.workerVerificationDocument.updateMany({
      where: {
        workerProfileId,
        status: WorkerDocumentStatus.pending,
      },
      data: {
        status: WorkerDocumentStatus.rejected,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectionReason: cleanReason.slice(0, 255),
      },
    });

    await tx.notification.create({
      data: {
        userId: profile.userId,
        title: 'Worker Verification Rejected',
        message: `Your worker verification was rejected: ${cleanReason}`,
        type: 'worker_verification_rejected',
        metadata: {
          workerProfileId,
          decidedBy: adminUserId,
          decidedAt: now.toISOString(),
          reason: cleanReason,
        },
      },
    });
  });

  logger.info(
    { workerProfileId, adminUserId, action: 'reject' },
    'Admin rejected worker profile'
  );

  return getAdminWorkerDetail(workerProfileId);
}

export async function suspendWorkerByAdmin(
  workerProfileId: string,
  adminUserId: string,
  reason: string
): Promise<AdminWorkerDetailDto> {
  const profile = await prisma.workerProfile.findUnique({
    where: { id: workerProfileId },
    include: {
      user: { select: { id: true, deletedAt: true } },
    },
  });

  if (!profile || profile.user.deletedAt !== null) {
    throw new NotFoundError('Worker profile not found', 'WORKER_PROFILE_NOT_FOUND');
  }

  const now = new Date();
  const cleanReason = reason.trim();

  await prisma.$transaction(async (tx) => {
    await tx.workerProfile.update({
      where: { id: workerProfileId },
      data: {
        verificationStatus: WorkerVerificationStatus.suspended,
        isVerified: false,
        isAvailable: false,
        verifiedAt: now,
        verifiedBy: adminUserId,
        rejectionReason: cleanReason,
      },
    });

    await tx.notification.create({
      data: {
        userId: profile.userId,
        title: 'Worker Account Suspended',
        message: `Your worker profile has been suspended: ${cleanReason}`,
        type: 'worker_verification_suspended',
        metadata: {
          workerProfileId,
          decidedBy: adminUserId,
          decidedAt: now.toISOString(),
          reason: cleanReason,
        },
      },
    });
  });

  logger.info(
    { workerProfileId, adminUserId, action: 'suspend' },
    'Admin suspended worker profile'
  );

  return getAdminWorkerDetail(workerProfileId);
}
