import { jest } from '@jest/globals';
import request from 'supertest';
import { Role, UserStatus } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Stage 8.7.1: Customer Profile & Account Management APIs', () => {
  const app = createApp();

  const CUST_1_UID = 'fb-cust-prof-1';
  const CUST_2_UID = 'fb-cust-prof-2';
  const WORKER_UID = 'fb-worker-prof-1';
  const ADMIN_UID = 'fb-admin-prof-1';

  const mockCustomer1 = {
    id: 'user-cust-1',
    firebaseUid: CUST_1_UID,
    email: 'cust1@example.com',
    phone: '+919876543210',
    fullName: 'Customer One',
    avatarUrl: 'https://storage.googleapis.com/test/avatar1.jpg',
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
    userRoles: [{ id: 'ur-1', userId: 'user-cust-1', role: Role.customer }],
    customerProfile: {
      id: 'cp-1',
      userId: 'user-cust-1',
      preferredLanguage: 'en',
      emergencyContactName: 'Aarav',
      emergencyContactPhone: '+919876543211',
      specialInstructions: 'Ring doorbell twice',
      createdAt: new Date('2026-01-01T10:00:00Z'),
      updatedAt: new Date('2026-01-01T10:00:00Z'),
    },
    workerProfile: null,
  };

  const mockCustomer2 = {
    ...mockCustomer1,
    id: 'user-cust-2',
    firebaseUid: CUST_2_UID,
    email: 'cust2@example.com',
    fullName: 'Customer Two',
    userRoles: [{ id: 'ur-2', userId: 'user-cust-2', role: Role.customer }],
    customerProfile: {
      id: 'cp-2',
      userId: 'user-cust-2',
      preferredLanguage: 'hi',
      emergencyContactName: null,
      emergencyContactPhone: null,
      specialInstructions: null,
      createdAt: new Date('2026-01-02T10:00:00Z'),
      updatedAt: new Date('2026-01-02T10:00:00Z'),
    },
  };

  const mockWorker = {
    ...mockCustomer1,
    id: 'user-worker-1',
    firebaseUid: WORKER_UID,
    email: 'worker@example.com',
    userRoles: [{ id: 'ur-w1', userId: 'user-worker-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: 'wp-1', userId: 'user-worker-1' },
  };

  const mockAdmin = {
    ...mockCustomer1,
    id: 'user-admin-1',
    firebaseUid: ADMIN_UID,
    email: 'admin@example.com',
    userRoles: [{ id: 'ur-a1', userId: 'user-admin-1', role: Role.admin }],
    customerProfile: null,
  };

  const mockAddress1 = {
    id: '11111111-2222-4333-8444-555555555555',
    customerProfileId: 'cp-1',
    label: 'Home',
    recipientName: 'Customer One',
    recipientPhone: '+919876543210',
    addressLine1: 'Flat 401, Sapphire Enclave',
    addressLine2: 'Indiranagar',
    landmark: 'BDA Complex',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560038',
    countryCode: 'IN',
    isDefault: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T10:00:00Z'),
    updatedAt: new Date('2026-01-01T10:00:00Z'),
  };

  // Valid 1x1 PNG and JPEG sample base64 strings
  const SAMPLE_PNG_BASE64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const SAMPLE_JPEG_BASE64 = '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

  beforeEach(() => {
    jest.restoreAllMocks();

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'isStorageConfigured').mockReturnValue(false);

    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      if (token === 'cust1-token') return { uid: CUST_1_UID, email: 'cust1@example.com' } as any;
      if (token === 'cust2-token') return { uid: CUST_2_UID, email: 'cust2@example.com' } as any;
      if (token === 'worker-token') return { uid: WORKER_UID, email: 'worker@example.com' } as any;
      if (token === 'admin-token') return { uid: ADMIN_UID, email: 'admin@example.com' } as any;
      throw new Error('Invalid Firebase token');
    });

    jest.spyOn(prisma.customerProfile, 'findUnique').mockImplementation(async (args: any) => {
      const userId = args?.where?.userId;
      if (userId === 'user-cust-1') return mockCustomer1.customerProfile as any;
      if (userId === 'user-cust-2') return mockCustomer2.customerProfile as any;
      return null;
    });

    jest.spyOn(prisma.customerProfile, 'update').mockImplementation(async (args: any) => {
      return {
        ...mockCustomer1.customerProfile,
        ...args?.data,
      } as any;
    });

    jest.spyOn(prisma.user, 'update').mockImplementation(async (args: any) => {
      return {
        ...mockCustomer1,
        ...args?.data,
      } as any;
    });

    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      if (uid === CUST_1_UID) return mockCustomer1 as any;
      if (uid === CUST_2_UID) return mockCustomer2 as any;
      if (uid === WORKER_UID) return mockWorker as any;
      if (uid === ADMIN_UID) return mockAdmin as any;

      const id = args?.where?.id;
      if (id === 'user-cust-1') return mockCustomer1 as any;
      if (id === 'user-cust-2') return mockCustomer2 as any;

      if (args?.where?.OR) {
        return {
          ...mockCustomer1,
          customerProfile: {
            ...mockCustomer1.customerProfile,
            addresses: [mockAddress1],
            bookings: [
              {
                id: 'b-1',
                bookingReference: 'HB-REF-01',
                status: 'completed',
                scheduledDate: new Date('2026-01-01'),
                totalAmount: 499,
                service: { name: 'Deep Cleaning' },
              },
            ],
          },
        } as any;
      }

      return null;
    });

    jest.spyOn(prisma.user, 'findUnique').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const id = args?.where?.id;
      if (uid === CUST_1_UID || id === 'user-cust-1') return mockCustomer1 as any;
      if (uid === CUST_2_UID || id === 'user-cust-2') return mockCustomer2 as any;
      if (uid === WORKER_UID || id === 'user-worker-1') return mockWorker as any;
      if (uid === ADMIN_UID || id === 'user-admin-1') return mockAdmin as any;
      return null;
    });

    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      if (typeof cb === 'function') {
        return cb(prisma);
      }
      return Promise.all(cb);
    });
  });

  describe('1. Customer Profile APIs', () => {
    it('GET /api/v1/customers/profile returns authenticated customer profile', async () => {
      const res = await request(app)
        .get('/api/v1/customers/profile')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.fullName).toBe('Customer One');
      expect(res.body.data.email).toBe('cust1@example.com');
      expect(res.body.data.preferredLanguage).toBe('en');
      expect(res.body.data.emergencyContactName).toBe('Aarav');
    });

    it('rejects unauthenticated profile request with 401', async () => {
      const res = await request(app).get('/api/v1/customers/profile');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects worker role on customer profile endpoint with 403', async () => {
      const res = await request(app)
        .get('/api/v1/customers/profile')
        .set('Authorization', 'Bearer worker-token');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('PATCH /api/v1/customers/profile updates permitted fields', async () => {
      const updateSpy = jest.spyOn(prisma.user, 'update').mockResolvedValueOnce({
        ...mockCustomer1,
        fullName: 'Customer One Updated',
      } as any);

      const profileUpdateSpy = jest.spyOn(prisma.customerProfile, 'update').mockResolvedValueOnce({
        ...mockCustomer1.customerProfile,
        preferredLanguage: 'hi',
        emergencyContactName: 'Priya Sharma',
      } as any);

      jest.spyOn(prisma.user, 'findUnique').mockResolvedValueOnce({
        ...mockCustomer1,
        fullName: 'Customer One Updated',
        customerProfile: {
          ...mockCustomer1.customerProfile,
          preferredLanguage: 'hi',
          emergencyContactName: 'Priya Sharma',
        },
      } as any);

      const res = await request(app)
        .patch('/api/v1/customers/profile')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          fullName: 'Customer One Updated',
          preferredLanguage: 'hi',
          emergencyContactName: 'Priya Sharma',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.fullName).toBe('Customer One Updated');
      expect(res.body.data.preferredLanguage).toBe('hi');
    });

    it('PATCH /api/v1/customers/profile rejects email modification attempt via strict schema', async () => {
      const res = await request(app)
        .patch('/api/v1/customers/profile')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          email: 'hacker@example.com',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. Profile Photo Management', () => {
    it('POST /api/v1/customers/profile/photo accepts valid JPEG upload', async () => {
      jest.spyOn(prisma.user, 'update').mockResolvedValueOnce({
        ...mockCustomer1,
        avatarUrl: 'https://storage.googleapis.com/test-bucket/avatar.jpg',
      } as any);

      const res = await request(app)
        .post('/api/v1/customers/profile/photo')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          contentBase64: SAMPLE_JPEG_BASE64,
          mimeType: 'image/jpeg',
          fileName: 'avatar.jpg',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.avatarUrl).toBeDefined();
    });

    it('POST /api/v1/customers/profile/photo accepts valid PNG upload', async () => {
      jest.spyOn(prisma.user, 'update').mockResolvedValueOnce({
        ...mockCustomer1,
        avatarUrl: 'https://storage.googleapis.com/test-bucket/avatar.png',
      } as any);

      const res = await request(app)
        .post('/api/v1/customers/profile/photo')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          contentBase64: SAMPLE_PNG_BASE64,
          mimeType: 'image/png',
          fileName: 'avatar.png',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.avatarUrl).toBeDefined();
    });

    it('POST /api/v1/customers/profile/photo rejects disallowed MIME types (e.g. PDF/GIF)', async () => {
      const res = await request(app)
        .post('/api/v1/customers/profile/photo')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          contentBase64: SAMPLE_PNG_BASE64,
          mimeType: 'application/pdf',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('POST /api/v1/customers/profile/photo rejects mismatched magic bytes content', async () => {
      const res = await request(app)
        .post('/api/v1/customers/profile/photo')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          contentBase64: Buffer.from('not an image').toString('base64'),
          mimeType: 'image/jpeg',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('JPEG format');
    });
  });

  describe('3. Customer Address & Active Booking Protection', () => {
    it('DELETE /api/v1/customers/addresses/:id blocks deletion if active booking exists', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(mockAddress1 as any);
      jest.spyOn(prisma.booking, 'findFirst').mockResolvedValueOnce({
        id: 'book-active-1',
        bookingReference: 'HB-2026-0001',
      } as any);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${mockAddress1.id}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('Active booking HB-2026-0001');
    });

    it('DELETE /api/v1/customers/addresses/:id succeeds when no active bookings use the address', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress1 as any)
        .mockResolvedValueOnce(null);
      jest.spyOn(prisma.booking, 'findFirst').mockResolvedValueOnce(null);
      jest.spyOn(prisma.customerAddress, 'update').mockResolvedValueOnce({
        ...mockAddress1,
        deletedAt: new Date(),
      } as any);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${mockAddress1.id}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('4. Account Preferences APIs', () => {
    it('GET /api/v1/customers/preferences returns language and notification policies', async () => {
      const res = await request(app)
        .get('/api/v1/customers/preferences')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.preferredLanguage).toBe('en');
      expect(res.body.data.notifications.bookingUpdates).toBe(true);
      expect(res.body.data.notifications.serviceProgress).toBe(true);
    });

    it('PATCH /api/v1/customers/preferences updates preferredLanguage', async () => {
      jest.spyOn(prisma.customerProfile, 'update').mockResolvedValueOnce({
        ...mockCustomer1.customerProfile,
        preferredLanguage: 'hi',
      } as any);

      const res = await request(app)
        .patch('/api/v1/customers/preferences')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          preferredLanguage: 'hi',
          promotionalNotifications: true,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.preferredLanguage).toBe('hi');
      expect(res.body.data.notifications.promotional).toBe(true);
      expect(res.body.data.notifications.bookingUpdates).toBe(true); // essential
    });
  });

  describe('5. Account Deletion Request APIs', () => {
    it('rejects account deletion without exact confirmation string "DELETE"', async () => {
      const res = await request(app)
        .post('/api/v1/customers/account-deletion-request')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          confirmation: 'delete_me_please',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('blocks account deletion when active bookings exist', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValueOnce(2);

      const res = await request(app)
        .post('/api/v1/customers/account-deletion-request')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          confirmation: 'DELETE',
          reason: 'Relocating',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('active or scheduled bookings');
    });

    it('blocks account deletion when pending payments exist', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValueOnce(0);
      jest.spyOn(prisma.payment, 'count').mockResolvedValueOnce(1);

      const res = await request(app)
        .post('/api/v1/customers/account-deletion-request')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          confirmation: 'DELETE',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.message).toContain('pending settlement');
    });

    it('safely soft-deactivates account and unregisters devices on valid deletion request', async () => {
      jest.spyOn(prisma.booking, 'count').mockResolvedValueOnce(0);
      jest.spyOn(prisma.payment, 'count').mockResolvedValueOnce(0);

      const userUpdateSpy = jest.spyOn(prisma.user, 'update').mockResolvedValueOnce({
        ...mockCustomer1,
        status: UserStatus.inactive,
        deletedAt: new Date(),
      } as any);

      const deviceUpdateSpy = jest.spyOn(prisma.userDevice, 'updateMany').mockResolvedValueOnce({
        count: 2,
      });

      const res = await request(app)
        .post('/api/v1/customers/account-deletion-request')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          confirmation: 'DELETE',
          reason: 'No longer needed',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('deactivated');
      expect(res.body.data.scheduledPurgeDate).toBeDefined();
      expect(userUpdateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'user-cust-1' },
          data: expect.objectContaining({ status: 'inactive' }),
        })
      );
      expect(deviceUpdateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { userId: 'user-cust-1' },
          data: { isActive: false },
        })
      );
    });
  });

  describe('6. Admin Customer Visibility APIs', () => {
    it('GET /api/v1/admin/customers returns paginated customer list for admin', async () => {
      jest.spyOn(prisma.user, 'count').mockResolvedValueOnce(2);
      jest.spyOn(prisma.user, 'findMany').mockResolvedValueOnce([
        {
          ...mockCustomer1,
          customerProfile: {
            ...mockCustomer1.customerProfile,
            _count: { bookings: 5, addresses: 2 },
          },
        },
        {
          ...mockCustomer2,
          customerProfile: {
            ...mockCustomer2.customerProfile,
            _count: { bookings: 1, addresses: 1 },
          },
        },
      ] as any);

      const res = await request(app)
        .get('/api/v1/admin/customers')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.pagination).toBeDefined();
      expect(res.body.data[0].bookingsCount).toBe(5);
      expect(res.body.data[0].addressesCount).toBe(2);
    });

    it('GET /api/v1/admin/customers rejects customer role with 403', async () => {
      const res = await request(app)
        .get('/api/v1/admin/customers')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(403);
    });

    it('GET /api/v1/admin/customers/:id returns customer profile with stats and addresses', async () => {
      jest.spyOn(prisma.booking, 'count')
        .mockResolvedValueOnce(1) // total
        .mockResolvedValueOnce(1) // completed
        .mockResolvedValueOnce(0); // cancelled

      const res = await request(app)
        .get(`/api/v1/admin/customers/${mockCustomer1.id}`)
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.fullName).toBe('Customer One');
      expect(res.body.data.addresses).toHaveLength(1);
      expect(res.body.data.recentBookings).toHaveLength(1);
      expect(res.body.data.stats.totalBookings).toBe(1);
      expect(res.body.data.stats.completedBookings).toBe(1);
      // Ensure no credentials/passwords leaked
      expect(res.body.data.password).toBeUndefined();
      expect(res.body.data.firebaseToken).toBeUndefined();
    });
  });
});
