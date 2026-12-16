import { describe, it, expect } from '@jest/globals';
import { createCustomerAddressSchema, updateCustomerAddressSchema } from '@house-boy/shared';

const base = {
  recipientName: 'Test User',
  recipientPhone: '9876543210',
  addressLine1: 'Flat 12, Test Apartments',
  city: 'Chennai',
  state: 'Tamil Nadu',
  postalCode: '600040',
};

describe('address map pin', () => {
  it('accepts a pin, and an address without one', () => {
    expect(createCustomerAddressSchema.safeParse({ ...base, latitude: 13.085, longitude: 80.21 }).success).toBe(true);
    expect(createCustomerAddressSchema.safeParse(base).success).toBe(true);
  });

  it('rejects coordinates outside the globe', () => {
    expect(createCustomerAddressSchema.safeParse({ ...base, latitude: 91, longitude: 80 }).success).toBe(false);
    expect(createCustomerAddressSchema.safeParse({ ...base, latitude: 13, longitude: 181 }).success).toBe(false);
  });

  it('lets an update clear the pin with null', () => {
    const r = updateCustomerAddressSchema.safeParse({ latitude: null, longitude: null });
    expect(r.success).toBe(true);
  });
});
