import { jobAnnouncement } from '../src/services/jobAlarm';

describe('jobAnnouncement', () => {
  it('reads service, price, time and place', () => {
    const text = jobAnnouncement({
      serviceName: 'Tap & Mixer Replacement',
      totalAmount: '299.00',
      scheduledStartTime: '2026-12-16T15:30:00.000Z',
      addressSummary: 'Home • 12 Test Street, Chennai',
    });
    expect(text).toContain('Tap and Mixer Replacement');
    expect(text).toContain('299.00 rupees');
    expect(text).toContain('9:00');
    expect(text).toContain('12 Test Street, Chennai');
  });

  it('still reads when the time is invalid', () => {
    expect(jobAnnouncement({ serviceName: 'X', totalAmount: 1, scheduledStartTime: 'nope' })).toBe(
      'New job request. X. 1 rupees. Tap accept to take this job.'
    );
  });
});
