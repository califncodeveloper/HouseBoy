import { jest } from '@jest/globals';
import request from 'supertest';
import {
  PricingModel,
  Role,
  UserStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Stage 8.4.4: Admin Service & Category Management APIs', () => {
  const app = createApp();

  const ADMIN_UID = 'fb-admin-service-mgmt';
  const CUSTOMER_UID = 'fb-customer-service-mgmt';
  const WORKER_UID = 'fb-worker-service-mgmt';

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
    id: 'user-admin-svc',
    firebaseUid: ADMIN_UID,
    email: 'admin@houseboy.com',
    phone: '+919888800000',
    fullName: 'Master Admin',
    userRoles: [{ id: 'ur-admin', userId: 'user-admin-svc', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  const mockCustomer = {
    ...baseUser,
    id: 'user-cust-svc',
    firebaseUid: CUSTOMER_UID,
    email: 'cust@houseboy.com',
    phone: '+919888800001',
    fullName: 'Regular Customer',
    userRoles: [{ id: 'ur-cust', userId: 'user-cust-svc', role: Role.customer }],
    customerProfile: { id: 'cp-svc', userId: 'user-cust-svc' },
    workerProfile: null,
  };

  const mockWorker = {
    ...baseUser,
    id: 'user-worker-svc',
    firebaseUid: WORKER_UID,
    email: 'worker@houseboy.com',
    phone: '+919888800002',
    fullName: 'Service Pro',
    userRoles: [{ id: 'ur-worker', userId: 'user-worker-svc', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: 'wp-svc', userId: 'user-worker-svc' },
  };

  const mockCategory1 = {
    id: '11111111-1111-4111-8111-111111111111',
    slug: 'cleaning',
    name: 'Home Cleaning',
    description: 'Residential cleaning services',
    iconUrl: 'https://assets.houseboy.in/cat/cleaning.png',
    displayOrder: 1,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    _count: { services: 2 },
  };

  const mockService1 = {
    id: '22222222-2222-4222-8222-222222222222',
    categoryId: '11111111-1111-4111-8111-111111111111',
    slug: 'deep-clean',
    name: 'Deep Clean Express',
    shortDescription: 'Dusting and sanitizing',
    description: 'Complete home sanitization',
    estimatedDurationMinutes: 120,
    minimumDurationMinutes: 60,
    isActive: true,
    deletedAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    category: {
      id: '11111111-1111-4111-8111-111111111111',
      slug: 'cleaning',
      name: 'Home Cleaning',
      iconUrl: 'https://assets.houseboy.in/cat/cleaning.png',
    },
    pricing: [
      {
        id: 'pricing-uuid-1',
        serviceId: '22222222-2222-4222-8222-222222222222',
        pricingModel: PricingModel.fixed,
        basePrice: '1499.00',
        currency: 'INR',
        taxRatePercent: '18.00',
        effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
        effectiveTo: null,
        isActive: true,
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
        updatedAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ],
    _count: {
      workerServices: 3,
      bookings: 12,
    },
  };

  beforeEach(() => {
    const tokenMap: Record<string, any> = {
      'admin-token': mockAdmin,
      'customer-token': mockCustomer,
      'worker-token': mockWorker,
    };

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      const user = tokenMap[token];
      if (!user) throw new Error('Invalid token');
      return { uid: user.firebaseUid, email: user.email } as any;
    });

    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      const found = Object.values(tokenMap).find((u) => u.firebaseUid === uid);
      return (found ?? null) as any;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  // ============================================================================
  // 1. Security & RBAC Controls
  // ============================================================================
  describe('Security & Admin RBAC Safeguards', () => {
    it('rejects unauthenticated requests with 401', async () => {
      const res = await request(app).get('/api/v1/admin/services/categories');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects customer role with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/services/categories')
        .set('Authorization', 'Bearer customer-token');

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('ADMIN_ROLE_REQUIRED');
    });

    it('rejects worker role with 403 Forbidden', async () => {
      const res = await request(app)
        .get('/api/v1/admin/services')
        .set('Authorization', 'Bearer worker-token');

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('ADMIN_ROLE_REQUIRED');
    });

    it('permits authenticated admin to access admin routes', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([mockCategory1] as any);
      jest.spyOn(prisma.service, 'groupBy').mockResolvedValueOnce([{ categoryId: '11111111-1111-4111-8111-111111111111', _count: { id: 2 } }] as any);

      const res = await request(app)
        .get('/api/v1/admin/services/categories')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data[0].slug).toBe('cleaning');
      expect(res.body.data[0].activeServicesCount).toBe(2);
    });
  });

  // ============================================================================
  // 2. Category Management
  // ============================================================================
  describe('Category Management', () => {
    it('creates a category with valid input and auto-slugifies if slug omitted', async () => {
      jest.spyOn(prisma.serviceCategory, 'findUnique').mockResolvedValueOnce(null);
      jest.spyOn(prisma.serviceCategory, 'create').mockResolvedValueOnce({
        ...mockCategory1,
        id: 'cat-new-uuid',
        name: 'Plumbing Works',
        slug: 'plumbing-works',
      } as any);

      const res = await request(app)
        .post('/api/v1/admin/services/categories')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Plumbing Works',
          description: 'Tap and pipe repairs',
          displayOrder: 2,
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.slug).toBe('plumbing-works');
    });

    it('rejects category creation with duplicate slug (409 Conflict)', async () => {
      jest.spyOn(prisma.serviceCategory, 'findUnique').mockResolvedValueOnce(mockCategory1 as any);

      const res = await request(app)
        .post('/api/v1/admin/services/categories')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Home Cleaning',
          slug: 'cleaning',
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('CATEGORY_SLUG_CONFLICT');
    });

    it('updates category details and display order', async () => {
      jest.spyOn(prisma.serviceCategory, 'findFirst').mockResolvedValueOnce(mockCategory1 as any);
      jest.spyOn(prisma.serviceCategory, 'update').mockResolvedValueOnce({
        ...mockCategory1,
        name: 'Updated Cleaning',
        displayOrder: 5,
      } as any);
      jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(2);

      const res = await request(app)
        .patch('/api/v1/admin/services/categories/11111111-1111-4111-8111-111111111111')
        .set('Authorization', 'Bearer admin-token')
        .send({
          name: 'Updated Cleaning',
          displayOrder: 5,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.name).toBe('Updated Cleaning');
      expect(res.body.data.displayOrder).toBe(5);
    });

    it('toggles category active status via /categories/:id/status', async () => {
      jest.spyOn(prisma.serviceCategory, 'findFirst').mockResolvedValueOnce(mockCategory1 as any);
      jest.spyOn(prisma.serviceCategory, 'update').mockResolvedValueOnce({
        ...mockCategory1,
        isActive: false,
      } as any);
      jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(0);

      const res = await request(app)
        .patch('/api/v1/admin/services/categories/11111111-1111-4111-8111-111111111111/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);
    });
  });

  // ============================================================================
  // 3. Service Management
  // ============================================================================
  describe('Service Management', () => {
    it('lists services in searchable paginated table', async () => {
      jest.spyOn(prisma.service, 'count').mockResolvedValueOnce(1);
      jest.spyOn(prisma.service, 'findMany').mockResolvedValueOnce([mockService1] as any);

      const res = await request(app)
        .get('/api/v1/admin/services?page=1&limit=10&search=express')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.pagination.totalItems).toBe(1);
      expect(res.body.data[0].categoryName).toBe('Home Cleaning');
      expect(res.body.data[0].basePrice).toBe(1499);
    });

    it('retrieves full service detail including category, current pricing and pricing history', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockService1 as any);

      const res = await request(app)
        .get('/api/v1/admin/services/22222222-2222-4222-8222-222222222222')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.data.id).toBe('22222222-2222-4222-8222-222222222222');
      expect(res.body.data.currentPricing).toMatchObject({
        basePrice: 1499,
        pricingModel: 'fixed',
      });
      expect(res.body.data.pricingHistory).toHaveLength(1);
      expect(res.body.data.workerCount).toBe(3);
      expect(res.body.data.completedBookingsCount).toBe(12);
    });

    it('creates service with valid category and optional initial pricing', async () => {
      jest.spyOn(prisma.serviceCategory, 'findFirst').mockResolvedValueOnce(mockCategory1 as any);
      jest.spyOn(prisma.service, 'findUnique').mockResolvedValueOnce(null);

      jest.spyOn(prisma, '$transaction').mockImplementationOnce(async (callback: any) => {
        const txMock = {
          service: {
            create: jest.fn().mockResolvedValue({ id: 'svc-uuid-new' }),
          },
          servicePricing: {
            create: jest.fn().mockResolvedValue({ id: 'pricing-uuid-new' }),
          },
        };
        return callback(txMock);
      });

      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce({
        ...mockService1,
        id: 'svc-uuid-new',
        name: 'Sofa Shampooing',
        slug: 'sofa-shampooing',
      } as any);

      const res = await request(app)
        .post('/api/v1/admin/services')
        .set('Authorization', 'Bearer admin-token')
        .send({
          categoryId: '11111111-1111-4111-8111-111111111111',
          name: 'Sofa Shampooing',
          estimatedDurationMinutes: 90,
          minimumDurationMinutes: 60,
          initialPricing: {
            pricingModel: 'fixed',
            basePrice: 899,
            currency: 'INR',
            taxRatePercent: 18,
          },
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data.name).toBe('Sofa Shampooing');
    });

    it('rejects service creation when category does not exist (404)', async () => {
      jest.spyOn(prisma.serviceCategory, 'findFirst').mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/v1/admin/services')
        .set('Authorization', 'Bearer admin-token')
        .send({
          categoryId: '99999999-9999-4999-8999-999999999999',
          name: 'Kitchen Deep Clean',
        });

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('CATEGORY_NOT_FOUND');
    });

    it('rejects service creation when minimum duration > estimated duration', async () => {
      jest.spyOn(prisma.serviceCategory, 'findFirst').mockResolvedValueOnce(mockCategory1 as any);
      jest.spyOn(prisma.service, 'findUnique').mockResolvedValueOnce(null);

      const res = await request(app)
        .post('/api/v1/admin/services')
        .set('Authorization', 'Bearer admin-token')
        .send({
          categoryId: '11111111-1111-4111-8111-111111111111',
          name: 'Invalid Duration Clean',
          estimatedDurationMinutes: 60,
          minimumDurationMinutes: 120, // Min > Estimated!
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_DURATION');
    });

    it('updates service details and deactivates via status endpoint', async () => {
      jest.spyOn(prisma.service, 'findFirst')
        .mockResolvedValueOnce(mockService1 as any) // update check
        .mockResolvedValueOnce({ ...mockService1, isActive: false } as any); // getDetail after update
      jest.spyOn(prisma.service, 'update').mockResolvedValueOnce({ ...mockService1, isActive: false } as any);

      const res = await request(app)
        .patch('/api/v1/admin/services/22222222-2222-4222-8222-222222222222/status')
        .set('Authorization', 'Bearer admin-token')
        .send({ isActive: false });

      expect(res.status).toBe(200);
      expect(res.body.data.isActive).toBe(false);
    });
  });

  // ============================================================================
  // 4. Pricing Management & Overlap Prevention
  // ============================================================================
  describe('Pricing Management & Overlap Prevention', () => {
    it('retrieves all pricing tiers for a service', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockService1 as any);
      jest.spyOn(prisma.servicePricing, 'findMany').mockResolvedValueOnce(mockService1.pricing as any);

      const res = await request(app)
        .get('/api/v1/admin/services/22222222-2222-4222-8222-222222222222/pricing')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].basePrice).toBe(1499);
    });

    it('creates new pricing tier when no overlapping active period exists', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockService1 as any);
      jest.spyOn(prisma.servicePricing, 'findMany').mockResolvedValueOnce([]); // No overlapping active pricing
      jest.spyOn(prisma.servicePricing, 'create').mockResolvedValueOnce({
        id: 'pricing-new',
        serviceId: '22222222-2222-4222-8222-222222222222',
        pricingModel: PricingModel.hourly,
        basePrice: '299.00',
        currency: 'INR',
        taxRatePercent: '18.00',
        effectiveFrom: new Date('2026-03-01T00:00:00.000Z'),
        effectiveTo: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      } as any);

      const res = await request(app)
        .post('/api/v1/admin/services/22222222-2222-4222-8222-222222222222/pricing')
        .set('Authorization', 'Bearer admin-token')
        .send({
          pricingModel: 'hourly',
          basePrice: 299,
          currency: 'INR',
          taxRatePercent: 18,
          effectiveFrom: '2026-03-01T00:00:00.000Z',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.pricingModel).toBe('hourly');
      expect(res.body.data.basePrice).toBe(299);
    });

    it('rejects pricing creation when effectiveTo is before effectiveFrom (400)', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockService1 as any);

      const res = await request(app)
        .post('/api/v1/admin/services/22222222-2222-4222-8222-222222222222/pricing')
        .set('Authorization', 'Bearer admin-token')
        .send({
          pricingModel: 'fixed',
          basePrice: 999,
          effectiveFrom: '2026-05-01T00:00:00.000Z',
          effectiveTo: '2026-04-01T00:00:00.000Z', // Inverted!
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INVALID_DATE_RANGE');
    });

    it('rejects accidental overlapping active pricing periods with 409 Conflict', async () => {
      jest.spyOn(prisma.service, 'findFirst').mockResolvedValueOnce(mockService1 as any);
      // Existing active rate is open-ended from Jan 1 2026
      jest.spyOn(prisma.servicePricing, 'findMany').mockResolvedValueOnce([
        {
          id: 'pricing-existing',
          serviceId: '22222222-2222-4222-8222-222222222222',
          pricingModel: PricingModel.fixed,
          basePrice: '1499.00',
          effectiveFrom: new Date('2026-01-01T00:00:00.000Z'),
          effectiveTo: null, // open-ended
          isActive: true,
        },
      ] as any);

      const res = await request(app)
        .post('/api/v1/admin/services/22222222-2222-4222-8222-222222222222/pricing')
        .set('Authorization', 'Bearer admin-token')
        .send({
          pricingModel: 'fixed',
          basePrice: 1699,
          effectiveFrom: '2026-06-01T00:00:00.000Z',
          effectiveTo: null,
          isActive: true,
        });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe('PRICING_OVERLAP_CONFLICT');
      expect(res.body.message).toContain('overlapping active pricing');
    });

    it('updates pricing tier via /pricing/:pricingId', async () => {
      jest.spyOn(prisma.servicePricing, 'findUnique').mockResolvedValueOnce(mockService1.pricing[0] as any);
      jest.spyOn(prisma.servicePricing, 'findMany').mockResolvedValueOnce([]); // no other active conflict
      jest.spyOn(prisma.servicePricing, 'update').mockResolvedValueOnce({
        ...mockService1.pricing[0],
        basePrice: '1599.00',
      } as any);

      const res = await request(app)
        .patch('/api/v1/admin/services/pricing/pricing-uuid-1')
        .set('Authorization', 'Bearer admin-token')
        .send({
          basePrice: 1599,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.basePrice).toBe(1599);
    });
  });

  // ============================================================================
  // 5. Customer Catalogue Preservation
  // ============================================================================
  describe('Customer Catalogue Compatibility', () => {
    it('public catalogue route /api/v1/services/categories remains public and unshadowed', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([mockCategory1] as any);

      const res = await request(app).get('/api/v1/services/categories');
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('admin route is also accessible via alias /api/v1/services/admin/categories', async () => {
      jest.spyOn(prisma.serviceCategory, 'findMany').mockResolvedValueOnce([mockCategory1] as any);
      jest.spyOn(prisma.service, 'groupBy').mockResolvedValueOnce([]);

      const res = await request(app)
        .get('/api/v1/services/admin/categories')
        .set('Authorization', 'Bearer admin-token');

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });
});
