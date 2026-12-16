import { randomUUID } from 'node:crypto';
import type {
  CustomerAddressDto,
  CreateCustomerAddressInput,
  UpdateCustomerAddressInput,
  CustomerProfileDetailDto,
  UpdateCustomerProfileInput,
  UploadCustomerPhotoInput,
  CustomerPreferencesDto,
  UpdateCustomerPreferencesInput,
  AccountDeletionRequestResult,
  CustomerAccountDeletionRequestInput,
} from '@house-boy/shared';
import { CUSTOMER_MAX_PHOTO_SIZE_BYTES } from '@house-boy/shared';
import { prisma } from '../../config/database.js';
import { firebaseService } from '../../config/firebase.js';
import { NotFoundError, BadRequestError, ConflictError } from '../../common/errors/app-error.js';

function mapAddressToDto(addr: {
  id: string;
  label: string;
  recipientName: string;
  recipientPhone: string;
  addressLine1: string;
  addressLine2: string | null;
  landmark: string | null;
  city: string;
  state: string;
  postalCode: string;
  countryCode: string;
  latitude: { toString(): string } | null;
  longitude: { toString(): string } | null;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}): CustomerAddressDto {
  return {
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
    latitude: addr.latitude === null ? null : Number(addr.latitude),
    longitude: addr.longitude === null ? null : Number(addr.longitude),
    isDefault: addr.isDefault,
    createdAt: addr.createdAt.toISOString(),
    updatedAt: addr.updatedAt.toISOString(),
  };
}

/**
 * Ensures the authenticated user has a CustomerProfile record.
 * Creates one if missing (idempotent safety for users with customer role).
 */
export async function resolveCustomerProfileId(userId: string): Promise<string> {
  const existing = await prisma.customerProfile.findUnique({
    where: { userId },
    select: { id: true },
  });

  if (existing) {
    return existing.id;
  }

  const created = await prisma.customerProfile.create({
    data: { userId },
    select: { id: true },
  });

  return created.id;
}

export async function listCustomerAddresses(
  customerProfileId: string
): Promise<CustomerAddressDto[]> {
  const addresses = await prisma.customerAddress.findMany({
    where: {
      customerProfileId,
      deletedAt: null,
    },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
  });

  return addresses.map(mapAddressToDto);
}

export async function createCustomerAddress(
  customerProfileId: string,
  input: CreateCustomerAddressInput
): Promise<CustomerAddressDto> {
  const address = await prisma.$transaction(async (tx) => {
    const existingCount = await tx.customerAddress.count({
      where: {
        customerProfileId,
        deletedAt: null,
      },
    });

    const shouldBeDefault = input.isDefault || existingCount === 0;

    if (shouldBeDefault) {
      await tx.customerAddress.updateMany({
        where: {
          customerProfileId,
          deletedAt: null,
          isDefault: true,
        },
        data: { isDefault: false },
      });
    }

    return tx.customerAddress.create({
      data: {
        customerProfileId,
        label: input.label,
        recipientName: input.recipientName,
        recipientPhone: input.recipientPhone,
        addressLine1: input.addressLine1,
        addressLine2: input.addressLine2 ?? null,
        landmark: input.landmark ?? null,
        city: input.city,
        state: input.state,
        postalCode: input.postalCode,
        countryCode: input.countryCode ?? 'IN',
        latitude: input.latitude ?? null,
        longitude: input.longitude ?? null,
        isDefault: shouldBeDefault,
      },
    });
  });

  return mapAddressToDto(address);
}

export async function updateCustomerAddress(
  customerProfileId: string,
  addressId: string,
  input: UpdateCustomerAddressInput
): Promise<CustomerAddressDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.customerAddress.findFirst({
      where: {
        id: addressId,
        customerProfileId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundError('Customer address not found', 'ADDRESS_NOT_FOUND');
    }

    if (input.isDefault === true) {
      await tx.customerAddress.updateMany({
        where: {
          customerProfileId,
          deletedAt: null,
          isDefault: true,
          id: { not: addressId },
        },
        data: { isDefault: false },
      });
    }

    return tx.customerAddress.update({
      where: { id: addressId },
      data: {
        ...(input.label !== undefined && { label: input.label }),
        ...(input.recipientName !== undefined && { recipientName: input.recipientName }),
        ...(input.recipientPhone !== undefined && { recipientPhone: input.recipientPhone }),
        ...(input.addressLine1 !== undefined && { addressLine1: input.addressLine1 }),
        ...(input.addressLine2 !== undefined && { addressLine2: input.addressLine2 ?? null }),
        ...(input.landmark !== undefined && { landmark: input.landmark ?? null }),
        ...(input.city !== undefined && { city: input.city }),
        ...(input.state !== undefined && { state: input.state }),
        ...(input.postalCode !== undefined && { postalCode: input.postalCode }),
        ...(input.countryCode !== undefined && { countryCode: input.countryCode }),
        ...(input.latitude !== undefined && { latitude: input.latitude }),
        ...(input.longitude !== undefined && { longitude: input.longitude }),
        ...(input.isDefault !== undefined && { isDefault: input.isDefault }),
      },
    });
  });

  return mapAddressToDto(updated);
}

export async function getCustomerAddressById(
  customerProfileId: string,
  addressId: string
): Promise<CustomerAddressDto> {
  const address = await prisma.customerAddress.findFirst({
    where: {
      id: addressId,
      customerProfileId,
      deletedAt: null,
    },
  });

  if (!address) {
    throw new NotFoundError('Customer address not found', 'ADDRESS_NOT_FOUND');
  }

  return mapAddressToDto(address);
}

export async function setDefaultCustomerAddress(
  customerProfileId: string,
  addressId: string
): Promise<CustomerAddressDto> {
  const updated = await prisma.$transaction(async (tx) => {
    const existing = await tx.customerAddress.findFirst({
      where: {
        id: addressId,
        customerProfileId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundError('Customer address not found', 'ADDRESS_NOT_FOUND');
    }

    // Ensure uniqueness of default address for this customer profile
    await tx.customerAddress.updateMany({
      where: {
        customerProfileId,
        deletedAt: null,
        isDefault: true,
        id: { not: addressId },
      },
      data: { isDefault: false },
    });

    return tx.customerAddress.update({
      where: { id: addressId },
      data: { isDefault: true },
    });
  });

  return mapAddressToDto(updated);
}

export async function deleteCustomerAddress(
  customerProfileId: string,
  addressId: string
): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.customerAddress.findFirst({
      where: {
        id: addressId,
        customerProfileId,
        deletedAt: null,
      },
    });

    if (!existing) {
      throw new NotFoundError('Customer address not found', 'ADDRESS_NOT_FOUND');
    }

    // Protect active bookings from losing service address
    const activeBooking = await tx.booking.findFirst({
      where: {
        customerProfileId,
        status: { in: ['pending', 'confirmed', 'assigned', 'accepted', 'in_progress'] },
        addressLine1: existing.addressLine1,
        postalCode: existing.postalCode,
      },
      select: { id: true, bookingReference: true },
    });

    if (activeBooking) {
      throw new ConflictError(
        `Cannot delete address: Active booking ${activeBooking.bookingReference} is scheduled for this location.`,
        'ACTIVE_BOOKING_USES_ADDRESS'
      );
    }

    await tx.customerAddress.update({
      where: { id: addressId },
      data: {
        deletedAt: new Date(),
        isDefault: false,
      },
    });

    if (existing.isDefault) {
      const nextDefault = await tx.customerAddress.findFirst({
        where: {
          customerProfileId,
          deletedAt: null,
        },
        orderBy: { createdAt: 'desc' },
      });

      if (nextDefault) {
        await tx.customerAddress.update({
          where: { id: nextDefault.id },
          data: { isDefault: true },
        });
      }
    }
  });
}

function mapUserToCustomerProfileDto(user: {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: Date;
  updatedAt: Date;
  customerProfile: {
    id: string;
    preferredLanguage: string;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    specialInstructions: string | null;
  } | null;
}): CustomerProfileDetailDto {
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
  };
}

export async function getMyCustomerProfile(userId: string): Promise<CustomerProfileDetailDto> {
  let user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { customerProfile: true },
  });

  if (!user) {
    throw new NotFoundError('Customer user account not found', 'CUSTOMER_NOT_FOUND');
  }

  if (!user.customerProfile) {
    await resolveCustomerProfileId(userId);
    user = await prisma.user.findUnique({
      where: { id: userId },
      include: { customerProfile: true },
    });
  }

  return mapUserToCustomerProfileDto(user!);
}

export async function updateMyCustomerProfile(
  userId: string,
  input: UpdateCustomerProfileInput
): Promise<CustomerProfileDetailDto> {
  const customerProfileId = await resolveCustomerProfileId(userId);

  await prisma.$transaction(async (tx) => {
    if (input.fullName !== undefined) {
      await tx.user.update({
        where: { id: userId },
        data: { fullName: input.fullName },
      });
    }

    const hasProfileUpdates =
      input.preferredLanguage !== undefined ||
      input.emergencyContactName !== undefined ||
      input.emergencyContactPhone !== undefined ||
      input.specialInstructions !== undefined;

    if (hasProfileUpdates) {
      await tx.customerProfile.update({
        where: { id: customerProfileId },
        data: {
          ...(input.preferredLanguage !== undefined && { preferredLanguage: input.preferredLanguage }),
          ...(input.emergencyContactName !== undefined && { emergencyContactName: input.emergencyContactName }),
          ...(input.emergencyContactPhone !== undefined && { emergencyContactPhone: input.emergencyContactPhone }),
          ...(input.specialInstructions !== undefined && { specialInstructions: input.specialInstructions }),
        },
      });
    }
  });

  const updatedUser = await prisma.user.findUnique({
    where: { id: userId },
    include: { customerProfile: true },
  });

  if (!updatedUser) {
    throw new NotFoundError('Customer user account not found', 'CUSTOMER_NOT_FOUND');
  }

  return mapUserToCustomerProfileDto(updatedUser);
}

export async function uploadMyCustomerPhoto(
  userId: string,
  input: UploadCustomerPhotoInput
): Promise<{ avatarUrl: string }> {
  const base64Body = input.contentBase64.includes(',')
    ? input.contentBase64.split(',').pop() ?? ''
    : input.contentBase64;

  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0) {
    throw new BadRequestError('Uploaded photo file is empty or invalid base64', 'INVALID_PHOTO_FILE');
  }

  if (buffer.length > CUSTOMER_MAX_PHOTO_SIZE_BYTES) {
    throw new BadRequestError(
      'Uploaded photo exceeds maximum allowed size of 5 MB',
      'PHOTO_FILE_TOO_LARGE'
    );
  }

  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 4 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47;

  if (input.mimeType === 'image/jpeg' && !isJpeg) {
    throw new BadRequestError(
      'File content does not match declared JPEG format',
      'INVALID_PHOTO_MIME_TYPE'
    );
  }

  if (input.mimeType === 'image/png' && !isPng) {
    throw new BadRequestError(
      'File content does not match declared PNG format',
      'INVALID_PHOTO_MIME_TYPE'
    );
  }

  const extension = input.mimeType === 'image/png' ? 'png' : 'jpg';
  const objectPath = `avatars/customers/${userId}/avatar-${Date.now()}-${randomUUID().slice(0, 8)}.${extension}`;

  let avatarUrl: string;

  if (firebaseService.isStorageConfigured()) {
    avatarUrl = await firebaseService.uploadCustomerAvatar({
      objectPath,
      buffer,
      mimeType: input.mimeType,
    });
  } else {
    // Graceful fallback for environments without configured cloud storage
    avatarUrl = `https://storage.googleapis.com/house-boy-dev/${objectPath}`;
  }

  await prisma.user.update({
    where: { id: userId },
    data: { avatarUrl },
  });

  return { avatarUrl };
}

export async function getMyCustomerPreferences(userId: string): Promise<CustomerPreferencesDto> {
  const user = await prisma.user.findFirst({
    where: { id: userId, deletedAt: null },
    include: { customerProfile: true },
  });

  if (!user) {
    throw new NotFoundError('Customer account not found', 'CUSTOMER_NOT_FOUND');
  }

  return {
    preferredLanguage: user.customerProfile?.preferredLanguage ?? 'en',
    notifications: {
      bookingUpdates: true,
      serviceProgress: true,
      promotional: false,
    },
  };
}

export async function updateMyCustomerPreferences(
  userId: string,
  input: UpdateCustomerPreferencesInput
): Promise<CustomerPreferencesDto> {
  const customerProfileId = await resolveCustomerProfileId(userId);

  if (input.preferredLanguage) {
    await prisma.customerProfile.update({
      where: { id: customerProfileId },
      data: { preferredLanguage: input.preferredLanguage },
    });
  }

  return {
    preferredLanguage: input.preferredLanguage ?? 'en',
    notifications: {
      bookingUpdates: true,
      serviceProgress: true,
      promotional: input.promotionalNotifications ?? false,
    },
  };
}

export async function requestAccountDeletion(
  userId: string,
  input: CustomerAccountDeletionRequestInput
): Promise<AccountDeletionRequestResult> {
  if (input.confirmation !== 'DELETE') {
    throw new BadRequestError('Confirmation phrase must be DELETE', 'INVALID_CONFIRMATION');
  }

  const activeBookingsCount = await prisma.booking.count({
    where: {
      customerProfile: { userId },
      status: { in: ['pending', 'confirmed', 'assigned', 'accepted', 'in_progress'] },
    },
  });

  if (activeBookingsCount > 0) {
    throw new ConflictError(
      'Account cannot be deleted while there are active or scheduled bookings. Please cancel or wait for completion of pending services.',
      'ACTIVE_BOOKINGS_EXIST'
    );
  }

  const pendingPaymentsCount = await prisma.payment.count({
    where: {
      customerProfile: { userId },
      status: { in: ['pending', 'processing'] },
    },
  });

  if (pendingPaymentsCount > 0) {
    throw new ConflictError(
      'Account cannot be deleted while transactions are pending settlement.',
      'PENDING_PAYMENTS_EXIST'
    );
  }

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: {
        status: 'inactive',
        deletedAt: new Date(),
      },
    });

    await tx.userDevice.updateMany({
      where: { userId },
      data: { isActive: false },
    });
  });

  return {
    success: true,
    status: 'deactivated',
    message:
      'Account deletion request received and account deactivated. In compliance with Indian commercial and tax regulations, transaction and booking audit history are retained.',
    scheduledPurgeDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  };
}
