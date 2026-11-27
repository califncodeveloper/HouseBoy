import { jest } from '@jest/globals';
import request from 'supertest';
import { Role, UserStatus } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Customer Address Management APIs (Stage 8.5.1)', () => {
  const app = createApp();

  const CUST_1_UID = 'fb-cust-addr-1';
  const CUST_2_UID = 'fb-cust-addr-2';
  const WORKER_UID = 'fb-worker-addr-1';

  const ADDR_1_UUID = '11111111-2222-4333-8444-555555555555';
  const ADDR_2_UUID = '22222222-3333-4444-8555-666666666666';

  const mockCustomer1 = {
    id: 'user-cust-1',
    firebaseUid: CUST_1_UID,
    email: 'cust1@example.com',
    phone: '+919876543210',
    fullName: 'Customer One',
    avatarUrl: null,
    status: UserStatus.active,
    emailVerified: true,
    phoneVerified: true,
    deletedAt: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    userRoles: [{ id: 'ur-1', userId: 'user-cust-1', role: Role.customer }],
    customerProfile: { id: 'cp-1', userId: 'user-cust-1' },
    workerProfile: null,
  };

  const mockCustomer2 = {
    ...mockCustomer1,
    id: 'user-cust-2',
    firebaseUid: CUST_2_UID,
    email: 'cust2@example.com',
    fullName: 'Customer Two',
    userRoles: [{ id: 'ur-2', userId: 'user-cust-2', role: Role.customer }],
    customerProfile: { id: 'cp-2', userId: 'user-cust-2' },
  };

  const mockWorker = {
    ...mockCustomer1,
    id: 'user-worker-1',
    firebaseUid: WORKER_UID,
    userRoles: [{ id: 'ur-w1', userId: 'user-worker-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: 'wp-1', userId: 'user-worker-1' },
  };

  const mockAddress1 = {
    id: ADDR_1_UUID,
    customerProfileId: 'cp-1',
    label: 'Home',
    recipientName: 'Customer One',
    recipientPhone: '+919876543210',
    addressLine1: 'Flat 401, Sapphire Enclave',
    addressLine2: 'Indiranagar 100ft Road',
    landmark: 'Near BDA Complex',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560038',
    countryCode: 'IN',
    latitude: null,
    longitude: null,
    isDefault: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T10:00:00.000Z'),
    updatedAt: new Date('2026-01-01T10:00:00.000Z'),
  };

  const mockAddress2 = {
    id: ADDR_2_UUID,
    customerProfileId: 'cp-1',
    label: 'Work',
    recipientName: 'Customer One Office',
    recipientPhone: '+919876543210',
    addressLine1: 'Tower B, Tech Park',
    addressLine2: 'Outer Ring Road',
    landmark: 'Opposite Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
    countryCode: 'IN',
    latitude: null,
    longitude: null,
    isDefault: false,
    deletedAt: null,
    createdAt: new Date('2026-01-02T10:00:00.000Z'),
    updatedAt: new Date('2026-01-02T10:00:00.000Z'),
  };

  beforeEach(() => {
    jest.restoreAllMocks();

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);

    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      if (token === 'cust1-token') return { uid: CUST_1_UID, email: 'cust1@example.com' } as any;
      if (token === 'cust2-token') return { uid: CUST_2_UID, email: 'cust2@example.com' } as any;
      if (token === 'worker-token') return { uid: WORKER_UID, email: 'worker@example.com' } as any;
      throw new Error('Invalid Firebase token');
    });

    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      if (uid === CUST_1_UID) return mockCustomer1 as any;
      if (uid === CUST_2_UID) return mockCustomer2 as any;
      if (uid === WORKER_UID) return mockWorker as any;
      return null;
    });

    jest.spyOn(prisma.user, 'findUnique').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      if (uid === CUST_1_UID) return mockCustomer1 as any;
      if (uid === CUST_2_UID) return mockCustomer2 as any;
      if (uid === WORKER_UID) return mockWorker as any;
      return null;
    });

    // Mock interactive transactions to execute callback immediately with transaction-bound prisma
    jest.spyOn(prisma, '$transaction').mockImplementation(async (cb: any) => {
      if (typeof cb === 'function') {
        return cb(prisma);
      }
      return Promise.all(cb);
    });
  });

  describe('Authentication & Role Validation', () => {
    it('rejects unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/v1/customers/addresses');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects worker accessing customer address endpoints with 403', async () => {
      const res = await request(app)
        .get('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer worker-token');
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('GET /api/v1/customers/addresses — Listing', () => {
    it('returns customer addresses sorted by default first, then createdAt desc', async () => {
      jest.spyOn(prisma.customerAddress, 'findMany').mockResolvedValueOnce([mockAddress1, mockAddress2] as any);

      const res = await request(app)
        .get('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].id).toBe(ADDR_1_UUID);
      expect(res.body.data[0].isDefault).toBe(true);
      expect(res.body.data[1].id).toBe(ADDR_2_UUID);
      expect(res.body.data[1].isDefault).toBe(false);

      expect(prisma.customerAddress.findMany).toHaveBeenCalledWith({
        where: { customerProfileId: 'cp-1', deletedAt: null },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      });
    });
  });

  describe('GET /api/v1/customers/addresses/:id — Single Address Detail', () => {
    it('retrieves an existing address belonging to the customer', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(mockAddress1 as any);

      const res = await request(app)
        .get(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(ADDR_1_UUID);
      expect(res.body.data.recipientName).toBe('Customer One');
      expect(res.body.data.postalCode).toBe('560038');

      expect(prisma.customerAddress.findFirst).toHaveBeenCalledWith({
        where: { id: ADDR_1_UUID, customerProfileId: 'cp-1', deletedAt: null },
      });
    });

    it('rejects access when address belongs to another customer with 404 (isolation)', async () => {
      // Address belongs to Customer 1; Customer 2 attempts access
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust2-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    });

    it('rejects invalid non-UUID address ID with 400', async () => {
      const res = await request(app)
        .get('/api/v1/customers/addresses/not-a-uuid')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/customers/addresses — Creation & PIN Code Validation', () => {
    const validPayload = {
      label: 'Home',
      recipientName: 'Shubham Sharma',
      recipientPhone: '+919876543210',
      addressLine1: 'Flat 101, Green Meadows',
      addressLine2: 'Koramangala 4th Block',
      landmark: 'Near Sony World Junction',
      city: 'Bengaluru',
      state: 'Karnataka',
      postalCode: '560034',
      isDefault: false,
    };

    it('creates a new address and persists all fields accurately', async () => {
      jest.spyOn(prisma.customerAddress, 'count').mockResolvedValueOnce(1); // existing count > 0
      jest.spyOn(prisma.customerAddress, 'create').mockResolvedValueOnce({
        ...mockAddress1,
        id: 'new-addr-uuid',
        ...validPayload,
        isDefault: false,
      } as any);

      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send(validPayload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.city).toBe('Bengaluru');
      expect(res.body.data.postalCode).toBe('560034');
      expect(res.body.data.countryCode).toBe('IN');
    });

    it('automatically marks the first address as default', async () => {
      jest.spyOn(prisma.customerAddress, 'count').mockResolvedValueOnce(0); // 0 existing addresses
      const updateManySpy = jest.spyOn(prisma.customerAddress, 'updateMany').mockResolvedValueOnce({ count: 0 });
      jest.spyOn(prisma.customerAddress, 'create').mockResolvedValueOnce({
        ...mockAddress1,
        ...validPayload,
        isDefault: true,
      } as any);

      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({ ...validPayload, isDefault: false });

      expect(res.status).toBe(201);
      expect(res.body.data.isDefault).toBe(true);
      expect(updateManySpy).toHaveBeenCalled();
    });

    it('enforces Indian 6-digit PIN code format and rejects invalid formats with 400', async () => {
      // 5 digits
      let res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({ ...validPayload, postalCode: '56003' });
      expect(res.status).toBe(400);

      // Starting with 0 (invalid in India)
      res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({ ...validPayload, postalCode: '060034' });
      expect(res.status).toBe(400);

      // Letters / special characters
      res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({ ...validPayload, postalCode: '56003A' });
      expect(res.status).toBe(400);
    });

    it('rejects missing required addressLine1 or city with 400', async () => {
      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({ ...validPayload, addressLine1: '' });

      expect(res.status).toBe(400);
    });
  });

  describe('PATCH /api/v1/customers/addresses/:id/default — Default Address Management', () => {
    it('sets specified address as default and resets other addresses transactionally', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(mockAddress2 as any);
      const updateManySpy = jest.spyOn(prisma.customerAddress, 'updateMany').mockResolvedValueOnce({ count: 1 });
      const updateSpy = jest.spyOn(prisma.customerAddress, 'update').mockResolvedValueOnce({
        ...mockAddress2,
        isDefault: true,
      } as any);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_2_UUID}/default`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isDefault).toBe(true);

      // Verify other addresses set to isDefault: false
      expect(updateManySpy).toHaveBeenCalledWith({
        where: {
          customerProfileId: 'cp-1',
          deletedAt: null,
          isDefault: true,
          id: { not: ADDR_2_UUID },
        },
        data: { isDefault: false },
      });

      // Verify targeted address set to isDefault: true
      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: ADDR_2_UUID },
        data: { isDefault: true },
      });
    });

    it('rejects setting default on an address belonging to another customer with 404', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_2_UUID}/default`)
        .set('Authorization', 'Bearer cust2-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    });
  });

  describe('PATCH /api/v1/customers/addresses/:id — Updating Address', () => {
    it('updates address fields and maintains default uniqueness if isDefault: true', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(mockAddress2 as any);
      const updateManySpy = jest.spyOn(prisma.customerAddress, 'updateMany').mockResolvedValueOnce({ count: 1 });
      jest.spyOn(prisma.customerAddress, 'update').mockResolvedValueOnce({
        ...mockAddress2,
        label: 'Corporate Office',
        isDefault: true,
      } as any);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_2_UUID}`)
        .set('Authorization', 'Bearer cust1-token')
        .send({ label: 'Corporate Office', isDefault: true });

      expect(res.status).toBe(200);
      expect(res.body.data.label).toBe('Corporate Office');
      expect(updateManySpy).toHaveBeenCalled();
    });

    it('rejects cross-customer update with 404', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust2-token')
        .send({ label: 'Hacked Label' });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    });
  });

  describe('DELETE /api/v1/customers/addresses/:id — Deletion & Default Fallback', () => {
    it('soft-deletes address and assigns default to next remaining address if deleted was default', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress1 as any) // Address found (was default)
        .mockResolvedValueOnce(mockAddress2 as any); // Next remaining address found
      const updateSpy = jest.spyOn(prisma.customerAddress, 'update').mockResolvedValue({} as any);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(ADDR_1_UUID);

      // Verify soft deletion
      expect(updateSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: ADDR_1_UUID },
          data: expect.objectContaining({ isDefault: false }),
        })
      );

      // Verify next address was promoted to default
      expect(updateSpy).toHaveBeenCalledWith({
        where: { id: ADDR_2_UUID },
        data: { isDefault: true },
      });
    });

    it('rejects cross-customer deletion with 404', async () => {
      jest.spyOn(prisma.customerAddress, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust2-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    });
  });
});
