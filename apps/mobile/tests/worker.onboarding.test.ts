import {
  createMyWorkerProfile,
  fetchMyWorkerProfile,
  fetchMyWorkerVerificationStatus,
  updateMyWorkerProfile,
  uploadMyWorkerDocument,
  validateWorkerDocumentClientSide,
} from '../src/services/worker.service';
import { apiClient } from '../src/services/apiClient';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
  },
}));

const mockedApi = apiClient as jest.Mocked<typeof apiClient>;

describe('Stage 8.6.1: Mobile Worker Onboarding & Profile Service', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('validates document MIME type and size on client side', () => {
    expect(
      validateWorkerDocumentClientSide({
        mimeType: 'image/jpeg',
        fileSizeBytes: 1024 * 500,
      }).valid
    ).toBe(true);

    expect(
      validateWorkerDocumentClientSide({
        mimeType: 'application/x-msdownload',
        fileSizeBytes: 1024,
      }).valid
    ).toBe(false);

    expect(
      validateWorkerDocumentClientSide({
        mimeType: 'application/pdf',
        fileSizeBytes: 6 * 1024 * 1024,
      }).valid
    ).toBe(false);
  });

  it('creates, fetches, and updates worker profile via /workers/profile', async () => {
    const profilePayload = {
      id: 'wp-1',
      verificationStatus: 'pending',
      displayStatus: 'draft',
    };
    mockedApi.post.mockResolvedValueOnce({ data: { success: true, data: profilePayload } });
    mockedApi.get.mockResolvedValueOnce({ data: { success: true, data: profilePayload } });
    mockedApi.patch.mockResolvedValueOnce({
      data: { success: true, data: { ...profilePayload, bio: 'Updated' } },
    });

    const created = await createMyWorkerProfile({
      fullName: 'Ravi Kumar',
      phone: '+919876543210',
      bio: 'Experienced home cleaning specialist.',
      experienceYears: 4,
      serviceIds: ['11111111-1111-4111-8111-111111111111'],
    });
    expect(created.id).toBe('wp-1');
    expect(mockedApi.post).toHaveBeenCalledWith('/workers/profile', expect.any(Object));

    const fetched = await fetchMyWorkerProfile();
    expect(fetched.id).toBe('wp-1');
    expect(mockedApi.get).toHaveBeenCalledWith('/workers/profile');

    const updated = await updateMyWorkerProfile({ bio: 'Updated' });
    expect(updated.bio).toBe('Updated');
    expect(mockedApi.patch).toHaveBeenCalledWith('/workers/profile', { bio: 'Updated' });
  });

  it('uploads verification document and checks verification status', async () => {
    mockedApi.post.mockResolvedValueOnce({
      data: {
        success: true,
        data: { id: 'doc-1', documentType: 'aadhaar', status: 'pending' },
      },
    });
    mockedApi.get.mockResolvedValueOnce({
      data: {
        success: true,
        data: { hasProfile: true, displayStatus: 'submitted', documentsCount: 1 },
      },
    });

    const doc = await uploadMyWorkerDocument({
      documentType: 'aadhaar',
      documentNumber: '123456789012',
      fileName: 'aadhaar.png',
      mimeType: 'image/png',
      fileSizeBytes: 2048,
      contentBase64: 'iVBORw0KGgo=',
    });
    expect(doc.id).toBe('doc-1');

    const status = await fetchMyWorkerVerificationStatus();
    expect(status.displayStatus).toBe('submitted');
    expect(mockedApi.get).toHaveBeenCalledWith('/workers/verification/status');
  });
});
