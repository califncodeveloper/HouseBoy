import { isServiceable, type Coverage } from '../src/services/coverage';

const chennai: Coverage = { everywhere: false, pincodes: ['600004', '600028'], notServiceableMessage: 'n/a' };

describe('isServiceable', () => {
  it('allows listed pincodes and blocks others', () => {
    expect(isServiceable(chennai, '600028')).toBe(true);
    expect(isServiceable(chennai, ' 600028 ')).toBe(true);
    expect(isServiceable(chennai, '560001')).toBe(false);
    expect(isServiceable(chennai, '600099')).toBe(true); // any Chennai pincode
  });

  it('allows everything when the server serves everywhere or is unreachable', () => {
    expect(isServiceable({ ...chennai, everywhere: true, pincodes: [] }, '560001')).toBe(true);
    expect(isServiceable(null, '560001')).toBe(true);
  });
});
