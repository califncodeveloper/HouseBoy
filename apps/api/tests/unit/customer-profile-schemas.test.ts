import {
  updateCustomerProfileSchema,
  uploadCustomerPhotoSchema,
  updateCustomerPreferencesSchema,
  customerAccountDeletionRequestSchema,
  adminCustomersQuerySchema,
} from '@house-boy/shared';

describe('Customer Profile & Account Schemas (Unit)', () => {
  describe('updateCustomerProfileSchema', () => {
    it('accepts valid profile update payload', () => {
      const valid = {
        fullName: 'Aarav Sharma',
        preferredLanguage: 'hi',
        emergencyContactName: 'Priya Sharma',
        emergencyContactPhone: '+919876543210',
        specialInstructions: 'Please ring bell twice upon arrival',
      };
      const res = updateCustomerProfileSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects fullName shorter than 2 characters', () => {
      const res = updateCustomerProfileSchema.safeParse({ fullName: 'A' });
      expect(res.success).toBe(false);
    });

    it('rejects disallowed fields like email and phone to prevent bypass', () => {
      const res = updateCustomerProfileSchema.safeParse({
        fullName: 'Aarav Sharma',
        email: 'newemail@example.com',
      });
      expect(res.success).toBe(false);
    });

    it('allows null for optional emergency contacts and special instructions', () => {
      const res = updateCustomerProfileSchema.safeParse({
        emergencyContactName: null,
        emergencyContactPhone: null,
        specialInstructions: null,
      });
      expect(res.success).toBe(true);
    });
  });

  describe('uploadCustomerPhotoSchema', () => {
    it('accepts valid JPEG base64 payload', () => {
      const valid = {
        contentBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/jpeg',
        fileName: 'avatar.jpg',
      };
      const res = uploadCustomerPhotoSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('accepts valid PNG base64 payload', () => {
      const valid = {
        contentBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
        mimeType: 'image/png',
      };
      const res = uploadCustomerPhotoSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects unsupported mime types like pdf or gif', () => {
      const invalid = {
        contentBase64: 'somecontent',
        mimeType: 'application/pdf',
      };
      const res = uploadCustomerPhotoSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });

    it('rejects empty contentBase64', () => {
      const invalid = {
        contentBase64: '',
        mimeType: 'image/jpeg',
      };
      const res = uploadCustomerPhotoSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('updateCustomerPreferencesSchema', () => {
    it('accepts valid preference updates', () => {
      const valid = {
        preferredLanguage: 'hi',
        promotionalNotifications: true,
      };
      const res = updateCustomerPreferencesSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects unknown preference fields strictly', () => {
      const invalid = {
        preferredLanguage: 'en',
        unknownSetting: true,
      };
      const res = updateCustomerPreferencesSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('customerAccountDeletionRequestSchema', () => {
    it('accepts confirmation with literal DELETE', () => {
      const valid = {
        confirmation: 'DELETE',
        reason: 'No longer need cleaning services',
      };
      const res = customerAccountDeletionRequestSchema.safeParse(valid);
      expect(res.success).toBe(true);
    });

    it('rejects lowercase or different confirmation phrase', () => {
      const invalid = {
        confirmation: 'delete',
      };
      const res = customerAccountDeletionRequestSchema.safeParse(invalid);
      expect(res.success).toBe(false);
    });
  });

  describe('adminCustomersQuerySchema', () => {
    it('accepts valid admin customer query params with pagination defaults', () => {
      const res = adminCustomersQuerySchema.safeParse({});
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.page).toBe(1);
        expect(res.data.limit).toBe(20);
      }
    });

    it('accepts search query and status filter', () => {
      const res = adminCustomersQuerySchema.safeParse({
        search: 'Aarav',
        status: 'active',
        page: 2,
        limit: 10,
      });
      expect(res.success).toBe(true);
    });

    it('rejects invalid status', () => {
      const res = adminCustomersQuerySchema.safeParse({
        status: 'non_existent_status',
      });
      expect(res.success).toBe(false);
    });
  });
});
