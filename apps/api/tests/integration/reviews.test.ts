import { jest, describe, it, expect, beforeEach, afterEach } from '@jest/globals';
import request from 'supertest';
import {
  BookingStatus,
  Role,
  UserStatus,
} from '@prisma/client';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/config/database.js';
import { firebaseService } from '../../src/config/firebase.js';

describe('Customer Reviews & Ratings Integration Tests (Stage 9.2)', () => {
  const app = createApp();

  const CUST_UID = 'fb-rev-cust-1';
  const OTHER_CUST_UID = 'fb-rev-cust-2';
  const WORKER_UID = 'fb-rev-worker-1';
  const ADMIN_UID = 'fb-rev-admin-1';

  const BOOKING_ID = '99999999-9999-4999-8999-999999999992';
  const WORKER_PROFILE_ID = '88888888-8888-4888-8888-888888888882';
  const CUSTOMER_PROFILE_ID = '77777777-7777-4777-8777-777777777772';
  const OTHER_CUSTOMER_PROFILE_ID = '66666666-6666-4666-8666-666666666662';

  const mockCustomer = {
    id: 'user-rev-cust-1',
    firebaseUid: CUST_UID,
    email: 'rev-cust@example.com',
    fullName: 'Ananya Sharma',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-c1', userId: 'user-rev-cust-1', role: Role.customer }],
    customerProfile: { id: CUSTOMER_PROFILE_ID, userId: 'user-rev-cust-1' },
    workerProfile: null,
  };

  const mockOtherCustomer = {
    id: 'user-rev-cust-2',
    firebaseUid: OTHER_CUST_UID,
    email: 'other-rev-cust@example.com',
    fullName: 'Rohan Mehra',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-c2', userId: 'user-rev-cust-2', role: Role.customer }],
    customerProfile: { id: OTHER_CUSTOMER_PROFILE_ID, userId: 'user-rev-cust-2' },
    workerProfile: null,
  };

  const mockWorkerUser = {
    id: 'user-rev-worker-1',
    firebaseUid: WORKER_UID,
    email: 'worker@example.com',
    fullName: 'Sunil Kumar',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-w1', userId: 'user-rev-worker-1', role: Role.worker }],
    customerProfile: null,
    workerProfile: { id: WORKER_PROFILE_ID, userId: 'user-rev-worker-1' },
  };

  const mockAdmin = {
    id: 'user-rev-admin-1',
    firebaseUid: ADMIN_UID,
    email: 'admin@example.com',
    fullName: 'Super Admin',
    status: UserStatus.active,
    deletedAt: null,
    userRoles: [{ id: 'ur-a1', userId: 'user-rev-admin-1', role: Role.admin }],
    customerProfile: null,
    workerProfile: null,
  };

  beforeEach(() => {
    jest.clearAllMocks();

    jest.spyOn(firebaseService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(firebaseService, 'verifyIdToken').mockImplementation(async (token: string) => {
      if (token === 'cust-token') {
        return { uid: CUST_UID, email: mockCustomer.email } as any;
      }
      if (token === 'other-cust-token') {
        return { uid: OTHER_CUST_UID, email: mockOtherCustomer.email } as any;
      }
      if (token === 'worker-token') {
        return { uid: WORKER_UID, email: mockWorkerUser.email } as any;
      }
      if (token === 'admin-token') {
        return { uid: ADMIN_UID, email: mockAdmin.email } as any;
      }
      throw new Error('Invalid token');
    });

    jest.spyOn(prisma.user, 'findFirst').mockImplementation(async (args: any) => {
      const uid = args?.where?.firebaseUid;
      if (uid === CUST_UID) return mockCustomer as any;
      if (uid === OTHER_CUST_UID) return mockOtherCustomer as any;
      if (uid === WORKER_UID) return mockWorkerUser as any;
      if (uid === ADMIN_UID) return mockAdmin as any;
      return null;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects unauthenticated request with 401', async () => {
    const res = await request(app)
      .post('/api/v1/reviews')
      .send({
        bookingId: BOOKING_ID,
        rating: 5,
        comment: 'Great work!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
  });

  it('rejects worker trying to submit customer review with 403', async () => {
    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', 'Bearer worker-token')
      .send({
        bookingId: BOOKING_ID,
        rating: 5,
        comment: 'Great work!',
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('allows eligible customer to submit review, persists to MySQL, and updates worker rating', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'locked' }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          customerProfileId: CUSTOMER_PROFILE_ID,
          status: BookingStatus.completed,
          assignments: [{ workerProfileId: WORKER_PROFILE_ID }],
          review: null,
        }),
      },
      review: {
        create: jest.fn<any>().mockResolvedValue({
          id: 'rev-uuid-1',
          bookingId: BOOKING_ID,
          customerProfileId: CUSTOMER_PROFILE_ID,
          workerProfileId: WORKER_PROFILE_ID,
          rating: 5,
          comment: 'Fantastic bathroom cleaning!',
          isPublished: true,
          createdAt: new Date('2026-11-27T12:00:00Z'),
          updatedAt: new Date('2026-11-27T12:00:00Z'),
          booking: { bookingReference: 'HB-2026-9999' },
        }),
        aggregate: jest.fn<any>().mockResolvedValue({
          _avg: { rating: 5.0 },
          _count: { rating: 1 },
        }),
      },
      workerProfile: {
        update: jest.fn<any>().mockResolvedValue({}),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
      return await callback(mockTx);
    });

    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', 'Bearer cust-token')
      .send({
        bookingId: BOOKING_ID,
        rating: 5,
        comment: 'Fantastic bathroom cleaning!',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.id).toBe('rev-uuid-1');
    expect(res.body.data.rating).toBe(5);
    expect(res.body.data.comment).toBe('Fantastic bathroom cleaning!');
    expect(res.body.data.workerProfileId).toBe(WORKER_PROFILE_ID);
    expect(mockTx.workerProfile.update).toHaveBeenCalled();
  });

  it('rejects another customer from submitting a review for the booking with 403', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'locked' }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          customerProfileId: CUSTOMER_PROFILE_ID, // belongs to mockCustomer, not mockOtherCustomer
          status: BookingStatus.completed,
          assignments: [{ workerProfileId: WORKER_PROFILE_ID }],
          review: null,
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
      return await callback(mockTx);
    });

    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', 'Bearer other-cust-token')
      .send({
        bookingId: BOOKING_ID,
        rating: 4,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('rejects duplicate review with 409 conflict', async () => {
    const mockTx = {
      $queryRaw: jest.fn<any>().mockResolvedValue([{ id: 'locked' }]),
      booking: {
        findUnique: jest.fn<any>().mockResolvedValue({
          id: BOOKING_ID,
          customerProfileId: CUSTOMER_PROFILE_ID,
          status: BookingStatus.completed,
          assignments: [{ workerProfileId: WORKER_PROFILE_ID }],
          review: { id: 'rev-already-exists' },
        }),
      },
    };

    jest.spyOn(prisma, '$transaction').mockImplementation(async (callback: any) => {
      return await callback(mockTx);
    });

    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', 'Bearer cust-token')
      .send({
        bookingId: BOOKING_ID,
        rating: 5,
      });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('already been submitted');
  });

  it('validates rating is between 1 and 5 and rejects invalid values with 400', async () => {
    const res = await request(app)
      .post('/api/v1/reviews')
      .set('Authorization', 'Bearer cust-token')
      .send({
        bookingId: BOOKING_ID,
        rating: 6,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
  });

  it('provides review eligibility information for a booking', async () => {
    jest.spyOn(prisma.booking, 'findUnique').mockResolvedValueOnce({
      id: BOOKING_ID,
      customerProfileId: CUSTOMER_PROFILE_ID,
      status: BookingStatus.completed,
      assignments: [
        {
          workerProfile: {
            id: WORKER_PROFILE_ID,
            user: { fullName: 'Sunil Kumar' },
          },
        },
      ],
      review: null,
    } as any);

    const res = await request(app)
      .get(`/api/v1/reviews/booking/${BOOKING_ID}`)
      .set('Authorization', 'Bearer cust-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.isCompleted).toBe(true);
    expect(res.body.data.hasAssignedWorker).toBe(true);
    expect(res.body.data.canReview).toBe(true);
    expect(res.body.data.hasReview).toBe(false);
    expect(res.body.data.assignedWorker.fullName).toBe('Sunil Kumar');
  });

  it('allows worker reviews to be retrieved with sanitized customer names', async () => {
    jest.spyOn(prisma.workerProfile, 'findUnique').mockResolvedValueOnce({
      id: WORKER_PROFILE_ID,
      averageRating: 4.9,
      totalReviews: 1,
    } as any);

    jest.spyOn(prisma.review, 'count').mockResolvedValueOnce(1);
    jest.spyOn(prisma.review, 'findMany').mockResolvedValueOnce([
      {
        id: 'rev-1',
        rating: 5,
        comment: 'Punctual and professional.',
        createdAt: new Date('2026-11-26T15:00:00Z'),
        customerProfile: {
          user: { fullName: 'Pooja Verma' },
        },
        booking: {
          service: { name: 'Full Home Clean' },
        },
      },
    ] as any);

    jest.spyOn(prisma.review, 'groupBy').mockResolvedValueOnce([
      { rating: 5, _count: { rating: 1 } },
    ] as any);

    const res = await request(app)
      .get(`/api/v1/reviews/worker/${WORKER_PROFILE_ID}`)
      .set('Authorization', 'Bearer cust-token');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.averageRating).toBe(4.9);
    expect(res.body.data.reviews[0].customerDisplayName).toBe('Pooja V.');
    expect(res.body.data.reviews[0].customerProfile).toBeUndefined(); // private data not exposed
  });

  it('protects admin reviews endpoint: customer is rejected with 403, admin allowed with 200', async () => {
    // Non-admin request
    const customerRes = await request(app)
      .get('/api/v1/admin/reviews')
      .set('Authorization', 'Bearer cust-token');

    expect(customerRes.status).toBe(403);

    // Admin request
    jest.spyOn(prisma.review, 'count').mockResolvedValueOnce(1);
    jest.spyOn(prisma.review, 'findMany').mockResolvedValueOnce([
      {
        id: 'rev-admin-1',
        bookingId: BOOKING_ID,
        rating: 5,
        comment: 'Outstanding job!',
        isPublished: true,
        createdAt: new Date('2026-11-27T12:00:00Z'),
        booking: {
          id: BOOKING_ID,
          bookingReference: 'HB-2026-9999',
          service: { id: 'svc-1', name: 'Kitchen Deep Clean' },
        },
        workerProfile: {
          id: WORKER_PROFILE_ID,
          user: { fullName: 'Sunil Kumar' },
        },
        customerProfile: {
          id: CUSTOMER_PROFILE_ID,
          user: {
            fullName: 'Ananya Sharma',
            email: 'rev-cust@example.com',
            phone: '+919876543210',
          },
        },
      },
    ] as any);

    const adminRes = await request(app)
      .get('/api/v1/admin/reviews')
      .set('Authorization', 'Bearer admin-token');

    expect(adminRes.status).toBe(200);
    expect(adminRes.body.success).toBe(true);
    expect(adminRes.body.data.length).toBe(1);
    expect(adminRes.body.data[0].bookingReference).toBe('HB-2026-9999');
    expect(adminRes.body.data[0].worker.fullName).toBe('Sunil Kumar');
    expect(adminRes.body.data[0].customer.fullName).toBe('Ananya Sharma');
  });
});
