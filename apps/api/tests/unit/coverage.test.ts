import { describe, it, expect, afterEach } from '@jest/globals';
import { env } from '../../src/config/env.js';
import { assertServiceablePincode, isServiceablePincode } from '../../src/config/coverage.js';

describe('serviceable area', () => {
  const saved = env.SERVICEABLE_PINCODES;
  afterEach(() => {
    env.SERVICEABLE_PINCODES = saved;
  });

  it('blocks a pincode outside the list with AREA_NOT_SERVICEABLE', () => {
    env.SERVICEABLE_PINCODES = ['600028', '600004'];
    expect(isServiceablePincode('600028')).toBe(true);
    expect(isServiceablePincode('560001')).toBe(false);
    expect(isServiceablePincode('600099')).toBe(true); // any Chennai pincode
    expect(() => assertServiceablePincode('560001')).toThrow(expect.objectContaining({ code: 'AREA_NOT_SERVICEABLE' }));
  });

  it('serves everywhere with *', () => {
    env.SERVICEABLE_PINCODES = ['*'];
    expect(isServiceablePincode('560001')).toBe(true);
  });
});
