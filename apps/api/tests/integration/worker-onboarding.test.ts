import { jest } from '@jest/globals';
import request from 'supertest';
import {
  Role,
  UserStatus,
  WorkerDocumentStatus,
  WorkerDocumentType,
  WorkerVerificationStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Stage 8.6.1: Worker Registration, Profile & Verification APIs', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-861';
  const WORKER_UID = 'fb-worker-861';
  const NEW_USER_UID = 'fb-new-861';
  const SUSPENDED_WORKER_UID = 'fb-suspended-861';

  const SVC_ACTIVE_UUID = '11111111-1111-4111-8111-111111111111';
  const SVC_INACTIVE_UUID = '22222222-2222-4222-8222-222222222222';
  const WORKER_PROFILE_UUID = '44444444-4444-4444-8444-444444444444';
  const SUSPENDED_PROFILE_UUID = '55555555-5555-4555-8555-555555555555';
  const BOOKING_UUID = '33333333-3333-4333-8333-333333333333';

  const baseUser = {
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockAdmin = {
    ...baseUser,
    id: 'user-admin-861',
    firebaseUid: ADMIN_UID,
    email: 'admin861@houseboy.com',
    phone: '+919999990001',
    fullName: 'Admin Reviewer',
    userRoles: [{ id: 'ur-admin', userId: 'user-admin-861', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockNewUser = {
    ...baseUser,
    id: 'user-new-861',
    firebaseUid: NEW_USER_UID,
    email: 'new861@houseboy.com',
    phone: '+919999990002',
    fullName: 'New Applicant',
    userRoles: [{ id: 'ur-cust-new', userId: 'user-new-861', role: Role.customer }],
    customerProfile: { id: 'cp-new-861', userId: 'user-new-861' },
    workerProfile: null,
  };

  const mockPendingWorker = {
    ...baseUser,
    id: 'user-worker-861',
    firebaseUid: WORKER_UID,
    email: 'worker861@houseboy.com',
    phone: '+919999990003',
    fullName: 'Pending Worker',
    userRoles: [{ id: 'ur-worker-861', userId: 'user-worker-861', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: WORKER_PROFILE_UUID,
      userId: 'user-worker-861',
      verificationStatus: WorkerVerificationStatus.pending,
      isVerified: false,
      isAvailable: false,
    },
  };

  const mockSuspendedWorker = {
    ...baseUser,
    id: 'user-suspended-861',
    firebaseUid: SUSPENDED_WORKER_UID,
    email: 'suspended861@houseboy.com',
    phone: '+919999990004',
    fullName: 'Suspended Worker',
    userRoles: [{ id: 'ur-susp-861', userId: 'user-suspended-861', role: Role.worker }],
    customerProfile: null,
    workerProfile: {
      id: SUSPENDED_PROFILE_UUID,
      userId: 'user-suspended-861',
      verificationStatus: WorkerVerificationStatus.suspended,
      isVerified: false,
      isAvailable: false,
    },
  };

  function setupAuth() {
    const tokenMap: Record<string, any> = {
      'admin-token': mockAdmin,
      'new-user-token': mockNewUser,
      'worker-token': mockPendingWorker,
      'suspended-worker-token': mockSuspendedWorker,
    };

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'isStorageConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      const user = tokenMap[token];
      if (!user) throw new Error('Invalid token');
      return { uid: user.firebaseUid, email: user.email } as any;
    });
    jest.spyOn(firebaseService, 'uploadPrivateWorkerDocument').mockResolvedValue(
      `worker-documents/${WORKER_PROFILE_UUID}/doc-1.png`
    );
    jest.spyOn(firebaseService, 'getPrivateDocumentSignedUrl').mockResolvedValue({
      signedUrl: 'https://storage.googleapis.com/signed-short-lived-url',
      expiresAt: new Date(Date.now() + 300_000).toISOString(),
    });
    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      if (args?.where?.firebaseUid) {
        const found = Object.values(tokenMap).find((u) => u.firebaseUid === args.where.firebaseUid);
        return (found ?? null) as any;
      }
      return null;
    });
  }

  function makeFullWorkerProfileRow(overrides: Record<string, unknown> = {}) {
    return {
      id: WORKER_PROFILE_UUID,
      userId: 'user-worker-861',
      verificationStatus: WorkerVerificationStatus.pending,
      bio: 'Experienced home cleaner and electrician.',
      experienceYears: 4,
      isAvailable: false,
      isVerified: false,
      averageRating: 0,
      totalReviews: 0,
      totalCompletedJobs: 0,
      verifiedAt: null,
      verifiedBy: null,
      rejectionReason: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      user: {
        id: 'user-worker-861',
        fullName: 'Pending Worker',
        email: 'worker861@houseboy.com',
        phone: '+919999990003',
        avatarUrl: null,
        status: UserStatus.active,
        deletedAt: null,
      },
      verifiedByUser: null,
      workerServices: [
        {
          id: 'ws-1',
          workerProfileId: WORKER_PROFILE_UUID,
          serviceId: SVC_ACTIVE_UUID,
          isActive: true,
          createdAt: new Date(),
          service: {
            id: SVC_ACTIVE_UUID,
            categoryId: 'cat-1',
            name: 'Deep Home Cleaning',
            slug: 'deep-home-cleaning',
            isActive: true,
            deletedAt: null,
            category: {
              id: 'cat-1',
              name: 'Cleaning',
              isActive: true,
              deletedAt: null,
            },
          },
        },
      ],
      verificationDocuments: [
        {
          id: 'doc-1',
          workerProfileId: WORKER_PROFILE_UUID,
          documentType: WorkerDocumentType.aadhaar,
          documentNumber: '123456789012',
          fileUrl: `worker-documents/${WORKER_PROFILE_UUID}/doc-1.png`,
          status: WorkerDocumentStatus.pending,
          rejectionReason: null,
          verifiedAt: null,
          verifiedBy: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ],
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.restoreAllMocks();
    setupAuth();
  });

  it('creates worker profile in pending status with active services and rejects inactive services', async () => {
    jest.spyOn(prisma.workerProfile, 'findUnique')
      .mockResolvedValueOnce(null as any)
      .mockResolvedValueOnce(makeFullWorkerProfileRow({ userId: 'user-new-861' }) as any);

    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        service: {
          findMany: jest.fn<any>().mockResolvedValue([{ id: SVC_ACTIVE_UUID }]),
        },
        user: { update: jest.fn<any>().mockResolvedValue({}) },
        userRole: {
          findUnique: jest.fn<any>().mockResolvedValue(null),
          create: jest.fn<any>().mockResolvedValue({}),
        },
        workerProfile: {
          create: jest.fn<any>().mockResolvedValue({ id: WORKER_PROFILE_UUID }),
        },
        workerService: {
          findMany: jest.fn<any>().mockResolvedValue([]),
          create: jest.fn<any>().mockResolvedValue({}),
        },
      };
      return cb(tx);
    });

    const createRes = await request(app)
      .post('/api/v1/workers/profile')
      .set('Authorization', 'Bearer new-user-token')
      .send({
        fullName: 'New Applicant',
        phone: '+919999990002',
        bio: 'Experienced deep cleaning specialist in Chennai.',
        experienceYears: 3,
        serviceIds: [SVC_ACTIVE_UUID],
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.verificationStatus).toBe('pending');
    expect(createRes.body.data.isVerified).toBe(false);

    // Reject inactive service
    jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValueOnce(null as any);
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        service: {
          findMany: jest.fn<any>().mockResolvedValue([]),
        },
      };
      return cb(tx);
    });

    const inactiveRes = await request(app)
      .post('/api/v1/workers/profile')
      .set('Authorization', 'Bearer new-user-token')
      .send({
        fullName: 'New Applicant',
        phone: '+919999990002',
        bio: 'Experienced deep cleaning specialist in Chennai.',
        experienceYears: 3,
        serviceIds: [SVC_INACTIVE_UUID],
      });

    expect(inactiveRes.status).toBe(400);
    expect(inactiveRes.body.error.code).toBe('INACTIVE_OR_INVALID_SERVICE');
  });

  it('enforces profile update ownership and never lets pending worker set isAvailable=true', async () => {
    const findUniqueSpy = jest
      .spyOn(prisma.workerProfile, 'findUnique')
      .mockResolvedValueOnce({
        id: WORKER_PROFILE_UUID,
        verificationStatus: WorkerVerificationStatus.pending,
      } as any)
      .mockResolvedValueOnce(makeFullWorkerProfileRow({ isAvailable: false }) as any);

    const profileUpdateMock = jest.fn<any>().mockResolvedValue({});
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        user: { update: jest.fn<any>().mockResolvedValue({}) },
        workerProfile: { update: profileUpdateMock },
      };
      return cb(tx);
    });

    const res = await request(app)
      .patch('/api/v1/workers/profile')
      .set('Authorization', 'Bearer worker-token')
      .send({
        bio: 'Updated bio with more experience details.',
        isAvailable: true,
      });

    expect(res.status).toBe(200);
    expect(findUniqueSpy).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'user-worker-861' } })
    );
    expect(profileUpdateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ isAvailable: false }),
      })
    );
  });

  it('validates document upload type/magic bytes and masks document number', async () => {
    // Reject spoofed PNG magic bytes
    jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValue({
      id: WORKER_PROFILE_UUID,
      verificationStatus: WorkerVerificationStatus.pending,
    } as any);

    const badSigRes = await request(app)
      .post('/api/v1/workers/verification/documents')
      .set('Authorization', 'Bearer worker-token')
      .send({
        documentType: 'aadhaar',
        documentNumber: '123456789012',
        fileName: 'id.png',
        mimeType: 'image/png',
        fileSizeBytes: 12,
        contentBase64: Buffer.from('not-a-png-file').toString('base64'),
      });

    expect(badSigRes.status).toBe(400);
    expect(badSigRes.body.error.code).toBe('INVALID_DOCUMENT_FILE_TYPE');

    // Accept valid PNG magic bytes
    const validPng = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        workerVerificationDocument: {
          create: jest.fn<any>().mockResolvedValue({
            id: 'doc-1',
            documentType: WorkerDocumentType.aadhaar,
            documentNumber: '123456789012',
            status: WorkerDocumentStatus.pending,
            rejectionReason: null,
            verifiedAt: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          }),
        },
        workerProfile: { update: jest.fn<any>().mockResolvedValue({}) },
      };
      return cb(tx);
    });

    const okRes = await request(app)
      .post('/api/v1/workers/verification/documents')
      .set('Authorization', 'Bearer worker-token')
      .send({
        documentType: 'aadhaar',
        documentNumber: '123456789012',
        fileName: 'aadhaar.png',
        mimeType: 'image/png',
        fileSizeBytes: validPng.length,
        contentBase64: validPng.toString('base64'),
      });

    expect(okRes.status).toBe(201);
    expect(okRes.body.data.maskedDocumentNumber).toBe('********9012');
    expect(okRes.body.data.fileUrl).toBeUndefined();
  });

  it('returns worker verification status and rejects unauthorized admin endpoints', async () => {
    jest
      .spyOn(prisma.workerProfile, 'findUnique')
      .mockResolvedValue(makeFullWorkerProfileRow() as any);

    const statusRes = await request(app)
      .get('/api/v1/workers/verification/status')
      .set('Authorization', 'Bearer worker-token');

    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.displayStatus).toBe('submitted');
    expect(statusRes.body.data.documentsCount).toBe(1);

    // Worker cannot access admin documents endpoint
    const unauthDocsRes = await request(app)
      .get(`/api/v1/admin/workers/${WORKER_PROFILE_UUID}/documents`)
      .set('Authorization', 'Bearer worker-token');
    expect(unauthDocsRes.status).toBe(403);

    // Customer cannot approve worker
    const unauthApproveRes = await request(app)
      .post(`/api/v1/admin/workers/${WORKER_PROFILE_UUID}/approve`)
      .set('Authorization', 'Bearer new-user-token')
      .send({});
    expect(unauthApproveRes.status).toBe(403);
  });

  it('allows admin to approve, reject with mandatory reason, and suspend a worker', async () => {
    // Reject without reason fails 400
    const badReject = await request(app)
      .post(`/api/v1/admin/workers/${WORKER_PROFILE_UUID}/reject`)
      .set('Authorization', 'Bearer admin-token')
      .send({ reason: 'no' });
    expect(badReject.status).toBe(400);

    // Approve
    jest
      .spyOn(prisma.workerProfile, 'findUnique')
      .mockResolvedValueOnce({
        id: WORKER_PROFILE_UUID,
        userId: 'user-worker-861',
        user: { id: 'user-worker-861', status: UserStatus.active, deletedAt: null },
        verificationDocuments: [{ id: 'doc-1', status: WorkerDocumentStatus.pending }],
      } as any)
      .mockResolvedValueOnce(
        makeFullWorkerProfileRow({
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          verifiedAt: new Date(),
          verifiedBy: 'user-admin-861',
        }) as any
      );

    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      const tx = {
        workerProfile: { update: jest.fn<any>().mockResolvedValue({}) },
        workerVerificationDocument: { updateMany: jest.fn<any>().mockResolvedValue({}) },
        userRole: { upsert: jest.fn<any>().mockResolvedValue({}) },
        user: { update: jest.fn<any>().mockResolvedValue({}) },
        notification: { create: jest.fn<any>().mockResolvedValue({}) },
      };
      return cb(tx);
    });

    const approveRes = await request(app)
      .post(`/api/v1/admin/workers/${WORKER_PROFILE_UUID}/approve`)
      .set('Authorization', 'Bearer admin-token')
      .send({ notes: 'Verified Aadhaar' });

    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.verificationStatus).toBe('approved');
    expect(approveRes.body.data.documents[0].signedUrl).toBe(
      'https://storage.googleapis.com/signed-short-lived-url'
    );

    // Suspend with reason
    jest
      .spyOn(prisma.workerProfile, 'findUnique')
      .mockResolvedValueOnce({
        id: WORKER_PROFILE_UUID,
        userId: 'user-worker-861',
        user: { id: 'user-worker-861', deletedAt: null },
      } as any)
      .mockResolvedValueOnce(
        makeFullWorkerProfileRow({
          verificationStatus: WorkerVerificationStatus.suspended,
          isVerified: false,
          isAvailable: false,
          rejectionReason: 'Policy violation during audit',
        }) as any
      );

    const suspendRes = await request(app)
      .post(`/api/v1/admin/workers/${WORKER_PROFILE_UUID}/suspend`)
      .set('Authorization', 'Bearer admin-token')
      .send({ reason: 'Policy violation during audit' });

    expect(suspendRes.status).toBe(200);
    expect(suspendRes.body.data.verificationStatus).toBe('suspended');
    expect(suspendRes.body.data.isVerified).toBe(false);
  });

  it('rejects unapproved and suspended workers from accepting, starting, or completing bookings', async () => {
    const unapprovedAccept = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-accept`)
      .set('Authorization', 'Bearer worker-token');
    expect(unapprovedAccept.status).toBe(403);
    expect(unapprovedAccept.body.error.code).toBe('WORKER_VERIFICATION_PENDING');

    const suspendedStart = await request(app)
      .post(`/api/v1/bookings/${BOOKING_UUID}/worker-start`)
      .set('Authorization', 'Bearer suspended-worker-token');
    expect(suspendedStart.status).toBe(403);
    expect(suspendedStart.body.error.code).toBe('WORKER_VERIFICATION_SUSPENDED');
  });
});
