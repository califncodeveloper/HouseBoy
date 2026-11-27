import { jest } from '@jest/globals';
import request from 'supertest';
import express from 'express';
import { Role, UserStatus, WorkerVerificationStatus } from '@prisma/client';
import {
  requireAuth,
  requireRole,
  requireApprovedWorker,
  requireAdmin,
  requireActiveUser,
} from '../../src/common/middleware/auth.middleware.js';
import { errorHandler } from '../../src/common/middleware/error.middleware.js';
import { firebaseService } from '../../src/config/firebase.js';
import { prisma } from '../../src/config/database.js';
import { sendSuccess } from '../../src/common/utils/response.js';

describe('Role-Based Access Control & Worker Authorization', () => {
  // Setup dedicated Express test app mounting test routes with real middleware
  const testApp = express();
  testApp.use(express.json());

  testApp.get('/test/customer-only', requireAuth, requireRole(Role.customer), (_req, res) => {
    sendSuccess(res, 'Customer authorized');
  });

  testApp.get('/test/worker-only', requireAuth, requireRole(Role.worker), (_req, res) => {
    sendSuccess(res, 'Worker authorized');
  });

  testApp.get('/test/approved-worker-only', requireAuth, requireApprovedWorker, (_req, res) => {
    sendSuccess(res, 'Approved worker authorized');
  });

  testApp.get('/test/admin-only', requireAuth, requireAdmin, (_req, res) => {
    sendSuccess(res, 'Admin authorized');
  });

  testApp.get('/test/active-user-only', requireAuth, requireActiveUser, (_req, res) => {
    sendSuccess(res, 'Active user authorized');
  });

  testApp.use(errorHandler);

  const mockToken = {
    uid: 'fb-user-123',
    email: 'user@example.com',
  };

  const baseUser = {
    id: 'user-1',
    firebaseUid: 'fb-user-123',
    email: 'user@example.com',
    fullName: 'Test User',
    phone: '+919876543210',
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    userRoles: [],
    customerProfile: null,
    workerProfile: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockResolvedValue(mockToken as any);
  });

  describe('9-11. Customer Role Boundaries', () => {
    const customerUser = {
      ...baseUser,
      userRoles: [{ role: Role.customer, userId: 'user-1' }],
      customerProfile: { id: 'cp-1', preferredLanguage: 'en' },
    };

    it('9. should allow customer role access to customer-authorized endpoints', async () => {
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(customerUser as any);

      const response = await request(testApp)
        .get('/test/customer-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Customer authorized');
    });

    it('10. should reject customer access to admin-only endpoints with 403', async () => {
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(customerUser as any);

      const response = await request(testApp)
        .get('/test/admin-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ADMIN_ROLE_REQUIRED');
    });

    it('11. should reject customer access to worker-only endpoints with 403', async () => {
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(customerUser as any);

      const response = await request(testApp)
        .get('/test/worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('FORBIDDEN_ROLE');
    });
  });

  describe('12-14. Worker Profile & Approval Authorization', () => {
    it('12. should reject worker if worker profile does not exist in database (403 WORKER_PROFILE_NOT_FOUND)', async () => {
      const workerWithoutProfile = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: null,
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(workerWithoutProfile as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('WORKER_PROFILE_NOT_FOUND');
    });

    it('13. should reject worker with pending verification status (403 WORKER_VERIFICATION_PENDING)', async () => {
      const pendingWorker = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.pending,
          isVerified: false,
          isAvailable: true,
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(pendingWorker as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('WORKER_VERIFICATION_PENDING');
    });

    it('should reject worker with rejected verification status (403 WORKER_VERIFICATION_REJECTED)', async () => {
      const rejectedWorker = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.rejected,
          isVerified: false,
          isAvailable: false,
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(rejectedWorker as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('WORKER_VERIFICATION_REJECTED');
    });

    it('should reject worker with suspended verification status (403 WORKER_VERIFICATION_SUSPENDED)', async () => {
      const suspendedWorker = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.suspended,
          isVerified: false,
          isAvailable: false,
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(suspendedWorker as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('WORKER_VERIFICATION_SUSPENDED');
    });

    it('should reject worker if approved but isVerified flag is false (403 WORKER_NOT_APPROVED)', async () => {
      const inconsistentWorker = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: false, // Flag mismatch
          isAvailable: true,
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(inconsistentWorker as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('WORKER_NOT_APPROVED');
    });

    it('14. should accept approved worker with isVerified: true on approved-worker endpoints', async () => {
      const approvedWorker = {
        ...baseUser,
        userRoles: [{ role: Role.worker, userId: 'user-1' }],
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          averageRating: 4.8,
          totalReviews: 12,
          totalCompletedJobs: 10,
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(approvedWorker as any);

      const response = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Approved worker authorized');
    });
  });

  describe('15. Admin Role Verification & Safeguards', () => {
    it('15. should accept admin access only when role is present in MySQL database', async () => {
      const adminUser = {
        ...baseUser,
        userRoles: [{ role: Role.admin, userId: 'user-1' }],
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(adminUser as any);

      const response = await request(testApp)
        .get('/test/admin-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Admin authorized');
    });

    it('should reject admin endpoint access when user status is inactive even if role is admin', async () => {
      const inactiveAdmin = {
        ...baseUser,
        status: UserStatus.inactive,
        userRoles: [{ role: Role.admin, userId: 'user-1' }],
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(inactiveAdmin as any);

      const response = await request(testApp)
        .get('/test/admin-only')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
    });
  });

  describe('Multi-Role Support (Dual Role Customer & Worker)', () => {
    it('should allow user with both customer and worker roles to access both domains', async () => {
      const dualRoleUser = {
        ...baseUser,
        userRoles: [
          { role: Role.customer, userId: 'user-1' },
          { role: Role.worker, userId: 'user-1' },
        ],
        customerProfile: { id: 'cp-1', preferredLanguage: 'en' },
        workerProfile: {
          id: 'wp-1',
          userId: 'user-1',
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
        },
      };

      // Customer endpoint access
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(dualRoleUser as any);
      const custRes = await request(testApp)
        .get('/test/customer-only')
        .set('Authorization', 'Bearer valid-token');
      expect(custRes.status).toBe(200);

      // Worker endpoint access
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(dualRoleUser as any);
      const workerRes = await request(testApp)
        .get('/test/approved-worker-only')
        .set('Authorization', 'Bearer valid-token');
      expect(workerRes.status).toBe(200);
    });
  });
});
