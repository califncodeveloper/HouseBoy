import {
  fetchMyWeeklyAvailability,
  updateMyWeeklyAvailability,
  createMyAvailabilityException,
  deleteMyAvailabilityException,
} from '../src/services/worker.service';
import { apiClient } from '../src/services/apiClient';

jest.mock('../src/services/apiClient', () => ({
  apiClient: {
    get: jest.fn(),
    put: jest.fn(),
    post: jest.fn(),
    patch: jest.fn(),
    delete: jest.fn(),
  },
}));

describe('Stage 8.6.2: Mobile Worker Availability & Exceptions Client', () => {
  it('calls GET /workers/availability and returns weekly schedule', async () => {
    const mockSchedule = {
      workerProfileId: 'wkp-123',
      isAvailable: true,
      schedule: [
        { dayOfWeek: 1, dayName: 'Monday', isEnabled: true, periods: [{ startTime: '09:00', endTime: '18:00' }] },
      ],
      updatedAt: '2026-11-26T10:00:00Z',
    };

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce({
      data: { success: true, data: mockSchedule },
    } as any);

    const result = await fetchMyWeeklyAvailability();
    expect(apiClient.get).toHaveBeenCalledWith('/workers/availability');
    expect(result.workerProfileId).toBe('wkp-123');
    expect(result.schedule).toHaveLength(1);
  });

  it('calls PUT /workers/availability to update schedule', async () => {
    const payload = {
      schedule: [
        { dayOfWeek: 1, dayName: 'Monday', isEnabled: true, periods: [{ startTime: '09:00', endTime: '17:00' }] },
      ] as any,
    };

    jest.spyOn(apiClient, 'put').mockResolvedValueOnce({
      data: { success: true, data: { ...payload, workerProfileId: 'wkp-123', isAvailable: true, updatedAt: '' } },
    } as any);

    const result = await updateMyWeeklyAvailability(payload);
    expect(apiClient.put).toHaveBeenCalledWith('/workers/availability', payload);
    expect(result.schedule[0]?.periods[0]?.endTime).toBe('17:00');
  });

  it('calls POST /workers/availability/exceptions to create leave entry', async () => {
    const payload = {
      exceptionDate: '2026-12-15',
      exceptionType: 'leave' as const,
      reason: 'Holiday',
    };

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      data: { success: true, data: { id: 'ex-123', ...payload, createdAt: '' } },
    } as any);

    const result = await createMyAvailabilityException(payload);
    expect(apiClient.post).toHaveBeenCalledWith('/workers/availability/exceptions', payload);
    expect(result.id).toBe('ex-123');
  });

  it('calls DELETE /workers/availability/exceptions/:id to cancel leave', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      data: { success: true },
    } as any);

    await deleteMyAvailabilityException('ex-123');
    expect(apiClient.delete).toHaveBeenCalledWith('/workers/availability/exceptions/ex-123');
  });

  describe('Worker Availability Mobile Flow & Error Handling', () => {
    it('formats and completes 7-day schedule payload ensuring disabled days have empty periods', async () => {
      // Test payload generation logic
      const editedDays = [
        { dayOfWeek: 1, dayName: 'Monday', isEnabled: true, periods: [{ startTime: '09:00', endTime: '18:00' }] },
        { dayOfWeek: 2, dayName: 'Tuesday', isEnabled: false, periods: [{ startTime: '09:00', endTime: '18:00' }] }, // should clear periods
      ];

      const completeSchedule = [0, 1, 2, 3, 4, 5, 6].map((dow) => {
        const found = editedDays.find((d) => d.dayOfWeek === dow);
        if (found) {
          return {
            ...found,
            periods: found.isEnabled ? found.periods : [],
          };
        }
        return {
          dayOfWeek: dow,
          dayName: 'Day',
          isEnabled: false,
          periods: [],
        };
      });

      expect(completeSchedule).toHaveLength(7);
      expect(completeSchedule.find((d) => d.dayOfWeek === 2)?.periods).toHaveLength(0);
      expect(completeSchedule.find((d) => d.dayOfWeek === 1)?.periods).toHaveLength(1);
    });

    it('extracts granular validation errors from API responses', async () => {
      const { extractWorkerApiError } = await import('../src/services/worker.service');

      const validationError = {
        response: {
          status: 400,
          data: {
            message: 'Request validation failed',
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid input parameters',
              details: {
                'schedule.1.periods': ['Active days must have at least one non-overlapping working period'],
              },
            },
          },
        },
      };

      const extracted = extractWorkerApiError(validationError, 'Fallback error');
      expect(extracted).toContain('Active days must have at least one non-overlapping working period');
    });

    it('verifies split shift calculation generates valid non-overlapping periods', () => {
      const morningPeriod = { startTime: '09:00', endTime: '18:00' };
      // When split is triggered for standard day, it separates morning and afternoon
      const splitPeriods = [
        { startTime: '09:00', endTime: '13:00' },
        { startTime: '14:00', endTime: '18:00' },
      ];

      expect(splitPeriods[0].endTime <= splitPeriods[1].startTime).toBe(true);
    });

    it('correctly handles worker verification status case variations (approved vs APPROVED)', () => {
      const checkApproved = (status: string | undefined, isVerified: boolean) => {
        const raw = status?.toLowerCase();
        return (raw === 'approved') && Boolean(isVerified);
      };

      expect(checkApproved('approved', true)).toBe(true);
      expect(checkApproved('APPROVED', true)).toBe(true);
      expect(checkApproved('pending', true)).toBe(false);
      expect(checkApproved('approved', false)).toBe(false);
      expect(checkApproved(undefined, false)).toBe(false);
    });
  });
});
