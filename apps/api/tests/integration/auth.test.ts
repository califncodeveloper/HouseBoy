import { jest } from '@jest/globals';
import request from 'supertest';
import { Role, UserStatus, WorkerVerificationStatus } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { firebaseService } from '../../src/config/firebase.js';
import { prisma } from '../../src/config/database.js';
import { AppError } from '../../src/common/errors/app-error.js';

describe('Authentication & User Synchronization (Auth API)', () => {
  const app = createApp();

  const mockDecodedToken = {
    uid: 'fb-uid-customer-1',
    email: 'test.customer@example.com',
    name: 'Test Customer',
    email_verified: true,
    auth_time: Math.floor(Date.now() / 1000),
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + 3600,
    iss: 'https://securetoken.google.com/house-boy-test',
    aud: 'house-boy-test',
    sub: 'fb-uid-customer-1',
  };

  const mockDbCustomer = {
    id: 'user-uuid-1',
    firebaseUid: 'fb-uid-customer-1',
    email: 'test.customer@example.com',
    phone: '+919876543210',
    fullName: 'Test Customer',
    avatarUrl: 'https://example.com/avatar.jpg',
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    userRoles: [
      {
        id: 'role-uuid-1',
        userId: 'user-uuid-1',
        role: Role.customer,
        assignedAt: new Date('2026-01-01T00:00:00.000Z'),
        assignedBy: null,
      },
    ],
    customerProfile: {
      id: 'cust-profile-1',
      userId: 'user-uuid-1',
      preferredLanguage: 'en',
      emergencyContactName: 'Emergency Contact',
      emergencyContactPhone: '+919876543219',
      specialInstructions: 'Ring bell',
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    },
    workerProfile: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'getFirebaseAuth').mockReturnValue({
      getUser: jest.fn().mockRejectedValue(new Error('User not found in Firebase')),
    } as any);
  });

  describe('1-4. Token Validation & Middleware Safeguards', () => {
    it('1. should reject request when Bearer token is missing', async () => {
      const response = await request(app).post('/api/v1/auth/sync').send({});

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('MISSING_BEARER_TOKEN');
    });

    it('should reject request when token is empty string in header', async () => {
      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer ')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('EMPTY_TOKEN');
    });

    it('2. should reject request when token is invalid or corrupted', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockRejectedValueOnce(
          new AppError(401, 'Invalid or expired authentication token', 'UNAUTHORIZED')
        );

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer invalid-token-xyz')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('3. should reject request when token has expired', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockRejectedValueOnce(
          new AppError(401, 'Firebase ID token has expired', 'UNAUTHORIZED')
        );

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer expired-token-xyz')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('4. should accept valid token and proceed with authentication', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(mockDbCustomer as any);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-firebase-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.firebaseUid).toBe('fb-uid-customer-1');
    });
  });

  describe('5-7. User Synchronization & Identity Lookup', () => {
    it('5. should map Firebase UID to correct MySQL user record on GET /me', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const findFirstSpy = jest
        .spyOn(prisma.user, 'findFirst')
        .mockResolvedValueOnce(mockDbCustomer as any);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(findFirstSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ firebaseUid: 'fb-uid-customer-1' }),
        })
      );
      expect(response.body.data.id).toBe('user-uuid-1');
      expect(response.body.data.email).toBe('test.customer@example.com');
      expect(response.body.data.roles).toEqual(['customer']);
    });

    it('6. should reject GET /me with 401 USER_NOT_FOUND when user does not exist in MySQL', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce({
          ...mockDecodedToken,
          uid: 'fb-new-unsynced-uid',
        } as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(null);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer unsynced-user-token');

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('USER_NOT_FOUND');
    });

    it('7. should reject suspended user on GET /me with 403 ACCOUNT_SUSPENDED', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce({
        ...mockDbCustomer,
        status: UserStatus.suspended,
      } as any);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ACCOUNT_SUSPENDED');
    });

    it('should reject inactive user on GET /me with 403 ACCOUNT_INACTIVE', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce({
        ...mockDbCustomer,
        status: UserStatus.inactive,
      } as any);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('ACCOUNT_INACTIVE');
    });
  });

  describe('8. Duplicate Identity & Conflict Protection', () => {
    it('should reject POST /sync when email already belongs to a different account (409 IDENTITY_CONFLICT)', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce({
          ...mockDecodedToken,
          uid: 'fb-attacker-uid',
          email: 'existing.victim@example.com',
        } as any);

      // User not found by new UID
      jest.spyOn(prisma.user, 'findFirst')
        .mockResolvedValueOnce(null) // by UID
        .mockResolvedValueOnce({
          id: 'victim-uuid',
          firebaseUid: 'fb-victim-uid',
          email: 'existing.victim@example.com',
        } as any); // by email

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer token-attacker')
        .send({
          fullName: 'Attacker User',
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('IDENTITY_CONFLICT');
    });

    it('should reject POST /sync when phone number is already registered with another account (409 PHONE_ALREADY_EXISTS)', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce({
          ...mockDecodedToken,
          uid: 'fb-new-user-uid',
          email: 'newuser@example.com',
        } as any);

      jest.spyOn(prisma.user, 'findFirst')
        .mockResolvedValueOnce(null) // by UID
        .mockResolvedValueOnce(null) // by email
        .mockResolvedValueOnce({
          id: 'other-user-uuid',
          phone: '+919999988888',
        } as any); // by phone

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer valid-token')
        .send({
          fullName: 'New User',
          phone: '+919999988888',
        });

      expect(response.status).toBe(409);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('PHONE_ALREADY_EXISTS');
    });
  });

  describe('16-17. Role Preservation & Self-Registration Safeguards', () => {
    it('16. should reject client attempts to request or assign admin role (400 validation error)', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer valid-token')
        .send({
          fullName: 'Sneaky User',
          role: 'admin',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('17. should preserve existing roles (worker, admin) when an existing user calls /sync', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce({
          ...mockDecodedToken,
          uid: 'fb-dual-role-uid',
          email: 'dual@example.com',
        } as any);

      const existingDualUser = {
        id: 'dual-uuid',
        firebaseUid: 'fb-dual-role-uid',
        email: 'dual@example.com',
        phone: null,
        fullName: 'Dual Role Person',
        avatarUrl: null,
        status: UserStatus.active,
        emailVerified: true,
        phoneVerified: false,
        deletedAt: null,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
        userRoles: [
          {
            id: 'role-1',
            userId: 'dual-uuid',
            role: Role.customer,
            assignedAt: new Date(),
            assignedBy: null,
          },
          {
            id: 'role-2',
            userId: 'dual-uuid',
            role: Role.worker,
            assignedAt: new Date(),
            assignedBy: null,
          },
          {
            id: 'role-3',
            userId: 'dual-uuid',
            role: Role.admin,
            assignedAt: new Date(),
            assignedBy: null,
          },
        ],
        customerProfile: {
          id: 'cust-1',
          userId: 'dual-uuid',
          preferredLanguage: 'en',
          emergencyContactName: null,
          emergencyContactPhone: null,
          specialInstructions: null,
        },
        workerProfile: {
          id: 'worker-1',
          userId: 'dual-uuid',
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          bio: 'Pro worker',
          experienceYears: 5,
          averageRating: 4.8,
          totalReviews: 20,
          totalCompletedJobs: 15,
        },
      };

      // Existing user found by UID
      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(existingDualUser as any);

      // Prisma transaction mock
      jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
        const txMock = {
          user: {
            update: jest.fn().mockResolvedValue(existingDualUser),
            findUniqueOrThrow: jest.fn().mockResolvedValue(existingDualUser),
          },
          userRole: {
            create: jest.fn(),
          },
          customerProfile: {
            create: jest.fn(),
          },
        };
        return callback(txMock);
      });

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer valid-token')
        .send({
          fullName: 'Dual Role Person Updated',
        });

      expect(response.status).toBe(200);
      expect(response.body.data.roles).toContain(Role.customer);
      expect(response.body.data.roles).toContain(Role.worker);
      expect(response.body.data.roles).toContain(Role.admin);
    });
  });

  describe('18-20. Security Controls & Data Sanitization', () => {
    it('18. should reject client attempts to override Firebase UID (400 validation error)', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer valid-token')
        .send({
          fullName: 'Legitimate Name',
          firebaseUid: 'override-attacker-uid',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('19. should reject client attempts to override account status (400 validation error)', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const response = await request(app)
        .post('/api/v1/auth/sync')
        .set('Authorization', 'Bearer valid-token')
        .send({
          fullName: 'Legitimate Name',
          status: 'active',
        });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('20. should exclude all sensitive credentials, internal fields, and verification document details from API responses', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const userWithSensitiveData = {
        ...mockDbCustomer,
        deletedAt: null,
        workerProfile: {
          id: 'worker-uuid-1',
          userId: 'user-uuid-1',
          verificationStatus: WorkerVerificationStatus.approved,
          isVerified: true,
          isAvailable: true,
          bio: 'Experienced cleaner',
          experienceYears: 4,
          averageRating: 4.95,
          totalReviews: 50,
          totalCompletedJobs: 45,
          verifiedAt: new Date(),
          verifiedBy: 'admin-internal-uuid',
          rejectionReason: null,
          verificationDocuments: [
            {
              id: 'doc-uuid-1',
              documentType: 'aadhaar',
              documentNumber: '1234-5678-9012',
              fileUrl: 'https://storage.googleapis.com/private/aadhaar.pdf',
              status: 'verified',
            },
          ],
        },
      };

      jest.spyOn(prisma.user, 'findFirst').mockResolvedValueOnce(userWithSensitiveData as any);

      const response = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      const data = response.body.data;

      // Verify safe fields exist
      expect(data.id).toBe('user-uuid-1');
      expect(data.fullName).toBe('Test Customer');
      expect(data.email).toBe('test.customer@example.com');
      expect(data.workerProfile).toBeDefined();

      // Verify sensitive fields are strictly excluded
      expect(data).not.toHaveProperty('password');
      expect(data).not.toHaveProperty('token');
      expect(data).not.toHaveProperty('deletedAt');
      expect(data.workerProfile).not.toHaveProperty('verificationDocuments');
      expect(data.workerProfile).not.toHaveProperty('verifiedBy');
      expect(JSON.stringify(response.body)).not.toContain('1234-5678-9012');
      expect(JSON.stringify(response.body)).not.toContain('aadhaar.pdf');
    });
  });

  describe('Logout Endpoint', () => {
    it('should successfully handle logout and notify client to clear tokens', async () => {
      jest
        .spyOn(firebaseService, 'verifyIdToken')
        .mockResolvedValueOnce(mockDecodedToken as any);

      const mockRevoke = jest.fn().mockResolvedValue(undefined as never);
      jest.spyOn(firebaseService, 'getFirebaseAuth').mockReturnValueOnce({
        revokeRefreshTokens: mockRevoke,
      } as any);

      const response = await request(app)
        .post('/api/v1/auth/logout')
        .set('Authorization', 'Bearer valid-token');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.tokensRevoked).toBe(true);
      expect(mockRevoke).toHaveBeenCalledWith('fb-uid-customer-1');
    });
  });
});
