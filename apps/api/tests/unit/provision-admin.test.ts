import { jest } from '@jest/globals';
import { PrismaClient, Role, UserStatus } from '@prisma/client';
import admin from 'firebase-admin';
import {
  provisionAdminUser,
  ProvisionAdminOptions,
} from '../../src/scripts/provision-admin.js';

describe('Admin Provisioning Script (provisionAdminUser)', () => {
  let mockPrisma: any;
  let mockAuth: any;

  beforeEach(() => {
    jest.clearAllMocks();

    mockPrisma = {
      user: {
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
      userRole: {
        create: jest.fn(),
      },
      $disconnect: jest.fn(),
    } as unknown as PrismaClient;

    mockAuth = {
      getUser: jest.fn(),
    } as unknown as admin.auth.Auth;
  });

  describe('Preflight & Security Safeguards', () => {
    it('should refuse provisioning when confirm is false', async () => {
      await expect(
        provisionAdminUser({
          uid: 'fb-uid-123',
          confirm: false,
          prisma: mockPrisma,
          auth: mockAuth,
        })
      ).rejects.toThrow(/--confirm flag is required/i);

      expect(mockPrisma.user.findFirst).not.toHaveBeenCalled();
      expect(mockPrisma.userRole.create).not.toHaveBeenCalled();
    });

    it('should refuse provisioning when uid is empty', async () => {
      await expect(
        provisionAdminUser({
          uid: '',
          confirm: true,
          prisma: mockPrisma,
          auth: mockAuth,
        })
      ).rejects.toThrow(/Firebase UID .* is required/i);
    });

    it('should fail when Firebase user is not found in Firebase Auth', async () => {
      mockAuth.getUser.mockRejectedValueOnce(
        new Error('There is no user record corresponding to the provided identifier.')
      );

      await expect(
        provisionAdminUser({
          uid: 'nonexistent-uid',
          confirm: true,
          prisma: mockPrisma,
          auth: mockAuth,
        })
      ).rejects.toThrow(/Firebase user verification failed/i);
    });

    it('should fail if neither Firebase Auth record nor options contain an email', async () => {
      mockAuth.getUser.mockResolvedValueOnce({
        uid: 'fb-no-email',
        email: undefined,
      });

      await expect(
        provisionAdminUser({
          uid: 'fb-no-email',
          confirm: true,
          prisma: mockPrisma,
          auth: mockAuth,
        })
      ).rejects.toThrow(/No email address associated/i);
    });
  });

  describe('New Admin User Creation', () => {
    it('should create new User and assign admin role when user does not exist in DB', async () => {
      mockAuth.getUser.mockResolvedValueOnce({
        uid: 'fb-admin-1',
        email: 'admin@houseboy.com',
        displayName: 'Platform Admin',
        emailVerified: true,
        phoneNumber: '+919876543210',
      });

      mockPrisma.user.findFirst.mockResolvedValueOnce(null);
      mockPrisma.user.create.mockResolvedValueOnce({
        id: 'user-uuid-1',
        firebaseUid: 'fb-admin-1',
        email: 'admin@houseboy.com',
        fullName: 'Platform Admin',
        status: UserStatus.active,
        userRoles: [],
      });
      mockPrisma.userRole.create.mockResolvedValueOnce({
        id: 'role-uuid-1',
        userId: 'user-uuid-1',
        role: Role.admin,
      });

      const result = await provisionAdminUser({
        uid: 'fb-admin-1',
        confirm: true,
        prisma: mockPrisma,
        auth: mockAuth,
      });

      expect(result.success).toBe(true);
      expect(result.userId).toBe('user-uuid-1');
      expect(result.roleAssigned).toBe(true);
      expect(result.alreadyAdmin).toBe(false);

      expect(mockPrisma.user.create).toHaveBeenCalledWith({
        data: {
          firebaseUid: 'fb-admin-1',
          email: 'admin@houseboy.com',
          fullName: 'Platform Admin',
          phone: '+919876543210',
          status: UserStatus.active,
          emailVerified: true,
        },
        include: {
          userRoles: true,
        },
      });

      expect(mockPrisma.userRole.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-uuid-1',
          role: Role.admin,
        },
      });
    });
  });

  describe('Existing User Role Assignment & Idempotency', () => {
    it('should assign admin role to existing user who only has customer role', async () => {
      mockAuth.getUser.mockResolvedValueOnce({
        uid: 'fb-existing-user',
        email: 'existing@houseboy.com',
        displayName: 'Existing User',
        emailVerified: true,
      });

      mockPrisma.user.findFirst.mockResolvedValueOnce({
        id: 'user-uuid-2',
        firebaseUid: 'fb-existing-user',
        email: 'existing@houseboy.com',
        status: UserStatus.pending,
        userRoles: [{ id: 'role-1', role: Role.customer, userId: 'user-uuid-2' }],
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-uuid-2',
        firebaseUid: 'fb-existing-user',
        email: 'existing@houseboy.com',
        status: UserStatus.active,
        userRoles: [{ id: 'role-1', role: Role.customer, userId: 'user-uuid-2' }],
      });
      mockPrisma.userRole.create.mockResolvedValueOnce({
        id: 'role-2',
        userId: 'user-uuid-2',
        role: Role.admin,
      });

      const result = await provisionAdminUser({
        uid: 'fb-existing-user',
        confirm: true,
        prisma: mockPrisma,
        auth: mockAuth,
      });

      expect(result.success).toBe(true);
      expect(result.roleAssigned).toBe(true);
      expect(result.alreadyAdmin).toBe(false);
      // Preserves existing customer role and adds admin
      expect(mockPrisma.userRole.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-uuid-2',
          role: Role.admin,
        },
      });
    });

    it('should be idempotent and not re-create role if user is already an admin', async () => {
      mockAuth.getUser.mockResolvedValueOnce({
        uid: 'fb-already-admin',
        email: 'admin@houseboy.com',
      });

      mockPrisma.user.findFirst.mockResolvedValueOnce({
        id: 'user-uuid-3',
        firebaseUid: 'fb-already-admin',
        email: 'admin@houseboy.com',
        status: UserStatus.active,
        userRoles: [{ id: 'role-admin', role: Role.admin, userId: 'user-uuid-3' }],
      });
      mockPrisma.user.update.mockResolvedValueOnce({
        id: 'user-uuid-3',
        firebaseUid: 'fb-already-admin',
        email: 'admin@houseboy.com',
        status: UserStatus.active,
        userRoles: [{ id: 'role-admin', role: Role.admin, userId: 'user-uuid-3' }],
      });

      const result = await provisionAdminUser({
        uid: 'fb-already-admin',
        confirm: true,
        prisma: mockPrisma,
        auth: mockAuth,
      });

      expect(result.success).toBe(true);
      expect(result.roleAssigned).toBe(false);
      expect(result.alreadyAdmin).toBe(true);
      expect(mockPrisma.userRole.create).not.toHaveBeenCalled();
    });
  });
});
