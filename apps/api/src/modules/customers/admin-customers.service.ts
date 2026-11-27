import { Role, type Prisma } from '@prisma/client';
import type {
  AdminCustomersQueryInput,
  AdminCustomersListResult,
  AdminCustomerSummaryDto,
  AdminCustomerDetailDto,
  CustomerRecentBookingDto,
} from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import { NotFoundError } from '../../common/errors/app-error.js';

export async function listAdminCustomers(
  query: AdminCustomersQueryInput
): Promise<AdminCustomersListResult> {
  const page = Math.max(1, query.page || 1);
  const limit = Math.min(100, Math.max(1, query.limit || 20));
  const skip = (page - 1) * limit;

  const whereClause: Prisma.UserWhereInput = {
    userRoles: {
      some: {
        role: Role.customer,
      },
    },
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search } },
            { email: { contains: query.search } },
            { phone: { contains: query.search } },
          ],
        }
      : {}),
  };

  const [totalItems, users] = await Promise.all([
    prisma.user.count({ where: whereClause }),
    prisma.user.findMany({
      where: whereClause,
      include: {
        customerProfile: {
          include: {
            _count: {
              select: {
                bookings: true,
                addresses: {
                  where: { deletedAt: null },
                },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      skip,
      take: limit,
    }),
  ]);

  const items: AdminCustomerSummaryDto[] = users.map((u) => ({
    id: u.customerProfile?.id ?? u.id,
    userId: u.id,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    avatarUrl: u.avatarUrl,
    status: u.status,
    bookingsCount: u.customerProfile?._count.bookings ?? 0,
    addressesCount: u.customerProfile?._count.addresses ?? 0,
    createdAt: u.createdAt.toISOString(),
  }));

  const totalPages = Math.ceil(totalItems / limit) || 1;

  return {
    items,
    pagination: {
      page,
      limit,
      totalItems,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

export async function getAdminCustomerById(customerId: string): Promise<AdminCustomerDetailDto> {
  // Allow lookup by customerProfile.id or user.id
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ id: customerId }, { customerProfile: { id: customerId } }],
      userRoles: {
        some: {
          role: Role.customer,
        },
      },
    },
    include: {
      customerProfile: {
        include: {
          addresses: {
            where: { deletedAt: null },
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
          },
          bookings: {
            take: 10,
            orderBy: { scheduledDate: 'desc' },
            include: {
              service: {
                select: { name: true },
              },
            },
          },
        },
      },
    },
  });

  if (!user) {
    throw new NotFoundError('Customer not found', 'CUSTOMER_NOT_FOUND');
  }

  const [totalBookings, completedBookings, cancelledBookings] = user.customerProfile
    ? await Promise.all([
        prisma.booking.count({ where: { customerProfileId: user.customerProfile.id } }),
        prisma.booking.count({
          where: { customerProfileId: user.customerProfile.id, status: 'completed' },
        }),
        prisma.booking.count({
          where: { customerProfileId: user.customerProfile.id, status: 'cancelled' },
        }),
      ])
    : [0, 0, 0];

  const recentBookings: CustomerRecentBookingDto[] = (user.customerProfile?.bookings ?? []).map(
    (b) => ({
      id: b.id,
      bookingReference: b.bookingReference,
      serviceName: b.service?.name ?? 'Service',
      status: b.status,
      scheduledDate: b.scheduledDate.toISOString(),
      totalAmount: Number(b.totalAmount),
    })
  );

  const addresses = (user.customerProfile?.addresses ?? []).map((addr) => ({
    id: addr.id,
    label: addr.label,
    recipientName: addr.recipientName,
    recipientPhone: addr.recipientPhone,
    addressLine1: addr.addressLine1,
    addressLine2: addr.addressLine2,
    landmark: addr.landmark,
    city: addr.city,
    state: addr.state,
    postalCode: addr.postalCode,
    countryCode: addr.countryCode,
    isDefault: addr.isDefault,
    createdAt: addr.createdAt.toISOString(),
    updatedAt: addr.updatedAt.toISOString(),
  }));

  return {
    id: user.customerProfile?.id ?? user.id,
    userId: user.id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    status: user.status,
    preferredLanguage: user.customerProfile?.preferredLanguage ?? 'en',
    emergencyContactName: user.customerProfile?.emergencyContactName ?? null,
    emergencyContactPhone: user.customerProfile?.emergencyContactPhone ?? null,
    specialInstructions: user.customerProfile?.specialInstructions ?? null,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    addresses,
    recentBookings,
    stats: {
      totalBookings,
      completedBookings,
      cancelledBookings,
    },
  };
}
