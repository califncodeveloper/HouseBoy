import { formatIstTime } from '../src/utils/time';

describe('formatIstTime', () => {
  it('shows India time for a UTC instant', () => {
    expect(formatIstTime('2026-12-19T04:30:00.000Z')).toBe('10:00');
    expect(formatIstTime('2026-12-19T18:45:00.000Z')).toBe('00:15');
  });
  it('returns the input when it is not a date', () => {
    expect(formatIstTime('nope')).toBe('nope');
  });
});
