import { jest } from '@jest/globals';
import request from 'supertest';
import { Role, UserStatus } from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Customer Address Management APIs (Stage 8.5.1)', () => {
  const app = createApp();

  const CUST_1_UID = 'fb-cust-1';
  const CUST_2_UID = 'fb-cust-2';
  const WORKER_UID = 'fb-worker-1';

  const ADDR_1_UUID = 'aaaaaaaa-1111-4111-8111-111111111111';
  const ADDR_2_UUID = 'bbbbbbbb-2222-4222-8222-222222222222';
  const CUST_2_ADDR_UUID = 'cccccccc-3333-4333-8333-333333333333';

  const mockCustomer1 = {
    id: 'user-cust-1',
    firebaseUid: CUST_1_UID,
    email: 'cust1@example.com',
    phone: '+919999999901',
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
    email: 'worker@example.com',
    fullName: 'Worker One',
    userRoles: [{ id: 'ur-3', userId: 'user-worker-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: 'wp-1', userId: 'user-worker-1' },
  };

  const mockAddress1 = {
    id: ADDR_1_UUID,
    customerProfileId: 'cp-1',
    label: 'Home',
    recipientName: 'Customer One',
    recipientPhone: '+919999999901',
    addressLine1: 'Flat 101, Sunshine Heights',
    addressLine2: 'Indiranagar 100ft Road',
    landmark: 'Near Metro Station',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560038',
    countryCode: 'IN',
    latitude: null,
    longitude: null,
    isDefault: true,
    deletedAt: null,
    createdAt: new Date('2026-01-10T10:00:00.000Z'),
    updatedAt: new Date('2026-01-10T10:00:00.000Z'),
  };

  const mockAddress2 = {
    id: ADDR_2_UUID,
    customerProfileId: 'cp-1',
    label: 'Work',
    recipientName: 'Customer One Work',
    recipientPhone: '+919999999901',
    addressLine1: 'Tech Park Tower 3, 5th Floor',
    addressLine2: 'Outer Ring Road, Bellandur',
    landmark: 'Opposite Central Mall',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560103',
    countryCode: 'IN',
    latitude: null,
    longitude: null,
    isDefault: false,
    deletedAt: null,
    createdAt: new Date('2026-01-12T10:00:00.000Z'),
    updatedAt: new Date('2026-01-12T10:00:00.000Z'),
  };

  const mockCustomer2Address = {
    id: CUST_2_ADDR_UUID,
    customerProfileId: 'cp-2',
    label: 'Home',
    recipientName: 'Customer Two',
    recipientPhone: '+919999999902',
    addressLine1: 'Villa 5, Palm Meadows',
    addressLine2: 'Whitefield',
    landmark: 'Near Forum Mall',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560066',
    countryCode: 'IN',
    latitude: null,
    longitude: null,
    isDefault: true,
    deletedAt: null,
    createdAt: new Date('2026-01-11T10:00:00.000Z'),
    updatedAt: new Date('2026-01-11T10:00:00.000Z'),
  };

  const tokenMap: Record<string, typeof mockCustomer1> = {
    'cust1-token': mockCustomer1,
    'cust2-token': mockCustomer2,
    'worker-token': mockWorker,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      const user = tokenMap[token];
      if (!user) throw new Error('Invalid Firebase token');
      return { uid: user.firebaseUid, email: user.email } as any;
    });

    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const found = Object.values(tokenMap).find((u) => u.firebaseUid === uid);
      return (found ?? null) as any;
    });

    jest.spyOn(prisma.user, 'findUnique').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const found = Object.values(tokenMap).find((u) => u.firebaseUid === uid);
      return (found ?? null) as any;
    });

    jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
      return callback(prisma);
    });
  });

  describe('1. Authentication & Role Validation', () => {
    it('rejects unauthenticated address requests with 401', async () => {
      const res = await request(app).get('/api/v1/customers/addresses');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-customer users from accessing customer addresses with 403', async () => {
      const res = await request(app)
        .get('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });
  });

  describe('2. GET /api/v1/customers/addresses (List Addresses)', () => {
    it('returns 200 and list of active addresses for the authenticated customer', async () => {
      const spyFindMany = jest
        .spyOn(prisma.customerAddress, 'findMany')
        .mockResolvedValueOnce([mockAddress1, mockAddress2] as any);

      const res = await request(app)
        .get('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toHaveLength(2);
      expect(res.body.data[0].id).toBe(ADDR_1_UUID);
      expect(res.body.data[0].label).toBe('Home');
      expect(res.body.data[0].isDefault).toBe(true);
      expect(res.body.data[1].id).toBe(ADDR_2_UUID);
      spyFindMany.mockRestore();
    });

    it('filters out soft-deleted addresses', async () => {
      const spyFindMany = jest
        .spyOn(prisma.customerAddress, 'findMany')
        .mockResolvedValueOnce([] as any);

      const res = await request(app)
        .get('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(spyFindMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            customerProfileId: 'cp-1',
            deletedAt: null,
          },
        })
      );
      spyFindMany.mockRestore();
    });
  });

  describe('3. POST /api/v1/customers/addresses (Create Address)', () => {
    it('creates a new address and derives customer profile from session', async () => {
      const spyCount = jest
        .spyOn(prisma.customerAddress, 'count')
        .mockResolvedValueOnce(1);
      const spyCreate = jest
        .spyOn(prisma.customerAddress, 'create')
        .mockResolvedValueOnce({
          ...mockAddress2,
          id: 'new-addr-uuid',
          label: 'Office',
          isDefault: false,
        } as any);

      const payload = {
        label: 'Office',
        recipientName: 'Customer One',
        recipientPhone: '+919999999901',
        addressLine1: 'Tower B, Silicon Valley',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560037',
        isDefault: false,
      };

      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send(payload);

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(spyCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            customerProfileId: 'cp-1',
            postalCode: '560037',
          }),
        })
      );
      spyCount.mockRestore();
      spyCreate.mockRestore();
    });

    it('ensures default uniqueness when new address is marked default', async () => {
      const spyCount = jest
        .spyOn(prisma.customerAddress, 'count')
        .mockResolvedValueOnce(1);
      const spyUpdateMany = jest
        .spyOn(prisma.customerAddress, 'updateMany')
        .mockResolvedValueOnce({ count: 1 } as any);
      const spyCreate = jest
        .spyOn(prisma.customerAddress, 'create')
        .mockResolvedValueOnce({
          ...mockAddress1,
          id: 'new-default-addr',
          isDefault: true,
        } as any);

      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          label: 'Home 2',
          recipientName: 'Customer One',
          recipientPhone: '+919999999901',
          addressLine1: 'Flat 505, Green Glen',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560103',
          isDefault: true,
        });

      expect(res.status).toBe(201);
      expect(spyUpdateMany).toHaveBeenCalledWith({
        where: {
          customerProfileId: 'cp-1',
          deletedAt: null,
          isDefault: true,
        },
        data: { isDefault: false },
      });
      spyCount.mockRestore();
      spyUpdateMany.mockRestore();
      spyCreate.mockRestore();
    });

    it('rejects invalid Indian PIN codes with 400 validation error', async () => {
      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          label: 'Home',
          recipientName: 'Customer One',
          recipientPhone: '+919999999901',
          addressLine1: 'Flat 101, Sunshine Heights',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '012345', // Starts with 0 - invalid Indian PIN
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('rejects non-6-digit PIN codes with 400', async () => {
      const res = await request(app)
        .post('/api/v1/customers/addresses')
        .set('Authorization', 'Bearer cust1-token')
        .send({
          label: 'Home',
          recipientName: 'Customer One',
          recipientPhone: '+919999999901',
          addressLine1: 'Flat 101, Sunshine Heights',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '5600', // Only 4 digits
        });

      expect(res.status).toBe(400);
    });
  });

  describe('4. GET /api/v1/customers/addresses/:id (Get Single Address)', () => {
    it('returns address details for an owned address', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress1 as any);

      const res = await request(app)
        .get(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(ADDR_1_UUID);
      expect(res.body.data.label).toBe('Home');
      expect(res.body.data.postalCode).toBe('560038');
      spyFindFirst.mockRestore();
    });

    it('rejects cross-customer address lookup with 404 ADDRESS_NOT_FOUND', async () => {
      // Customer 1 tries to access Customer 2's address
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(null);

      const res = await request(app)
        .get(`/api/v1/customers/addresses/${CUST_2_ADDR_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
      spyFindFirst.mockRestore();
    });

    it('rejects invalid non-UUID address id with 400', async () => {
      const res = await request(app)
        .get('/api/v1/customers/addresses/not-a-valid-uuid')
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(400);
    });
  });

  describe('5. PATCH /api/v1/customers/addresses/:id (Update Address)', () => {
    it('updates allowed address fields transactionally', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress1 as any);
      const spyUpdate = jest
        .spyOn(prisma.customerAddress, 'update')
        .mockResolvedValueOnce({
          ...mockAddress1,
          addressLine1: 'Updated House 102',
        } as any);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust1-token')
        .send({
          addressLine1: 'Updated House 102',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.addressLine1).toBe('Updated House 102');
      spyFindFirst.mockRestore();
      spyUpdate.mockRestore();
    });

    it('rejects updating another customers address with 404', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(null);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${CUST_2_ADDR_UUID}`)
        .set('Authorization', 'Bearer cust1-token')
        .send({
          label: 'Hacked Work',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
      spyFindFirst.mockRestore();
    });
  });

  describe('6. PATCH /api/v1/customers/addresses/:id/default (Set Default Address)', () => {
    it('sets address as default and safely clears other defaults transactionally', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress2 as any);
      const spyUpdateMany = jest
        .spyOn(prisma.customerAddress, 'updateMany')
        .mockResolvedValueOnce({ count: 1 } as any);
      const spyUpdate = jest
        .spyOn(prisma.customerAddress, 'update')
        .mockResolvedValueOnce({
          ...mockAddress2,
          isDefault: true,
        } as any);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${ADDR_2_UUID}/default`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isDefault).toBe(true);

      // Verified transactional unsetting of previous defaults
      expect(spyUpdateMany).toHaveBeenCalledWith({
        where: {
          customerProfileId: 'cp-1',
          deletedAt: null,
          isDefault: true,
          id: { not: ADDR_2_UUID },
        },
        data: { isDefault: false },
      });

      // Verified setting new default
      expect(spyUpdate).toHaveBeenCalledWith({
        where: { id: ADDR_2_UUID },
        data: { isDefault: true },
      });
      spyFindFirst.mockRestore();
      spyUpdateMany.mockRestore();
      spyUpdate.mockRestore();
    });

    it('rejects setting default on another customers address with 404', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(null);

      const res = await request(app)
        .patch(`/api/v1/customers/addresses/${CUST_2_ADDR_UUID}/default`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
      spyFindFirst.mockRestore();
    });
  });

  describe('7. DELETE /api/v1/customers/addresses/:id (Delete Address)', () => {
    it('soft-deletes address and sets deletedAt timestamp', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress2 as any) // Existing address
        .mockResolvedValueOnce(null); // Next default lookup
      const spyUpdate = jest
        .spyOn(prisma.customerAddress, 'update')
        .mockResolvedValueOnce({
          ...mockAddress2,
          deletedAt: new Date(),
          isDefault: false,
        } as any);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${ADDR_2_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(spyUpdate).toHaveBeenCalledWith({
        where: { id: ADDR_2_UUID },
        data: expect.objectContaining({
          isDefault: false,
          deletedAt: expect.any(Date),
        }),
      });
      spyFindFirst.mockRestore();
      spyUpdate.mockRestore();
    });

    it('reassigns default to remaining address when deleting default address', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(mockAddress1 as any) // Deleted address was default
        .mockResolvedValueOnce(mockAddress2 as any); // Next remaining address found
      const spyUpdate = jest
        .spyOn(prisma.customerAddress, 'update')
        .mockResolvedValue({
          ...mockAddress1,
          deletedAt: new Date(),
        } as any);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${ADDR_1_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(200);
      expect(spyUpdate).toHaveBeenCalledWith({
        where: { id: ADDR_2_UUID },
        data: { isDefault: true },
      });
      spyFindFirst.mockRestore();
      spyUpdate.mockRestore();
    });

    it('rejects deleting another customers address with 404', async () => {
      const spyFindFirst = jest
        .spyOn(prisma.customerAddress, 'findFirst')
        .mockResolvedValueOnce(null);

      const res = await request(app)
        .delete(`/api/v1/customers/addresses/${CUST_2_ADDR_UUID}`)
        .set('Authorization', 'Bearer cust1-token');

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
      spyFindFirst.mockRestore();
    });
  });
});
