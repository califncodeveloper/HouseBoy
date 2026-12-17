import { apiClient } from './apiClient';

export interface Coverage {
  everywhere: boolean;
  pincodes: string[];
  notServiceableMessage: string;
}

export const FALLBACK_NOT_SERVICEABLE =
  'House Boy is not available at this location yet. We are expanding to your area soon.';

let cached: Promise<Coverage | null> | null = null;

/** Fetched once per app session; null if the server is unreachable (the server still enforces at booking). */
export function getCoverage(): Promise<Coverage | null> {
  cached ??= (async () => {
    try {
      const res = await apiClient.get<{ data?: Coverage }>('/coverage');
      return res.data.data ?? null;
    } catch {
      cached = null;
      return null;
    }
  })();
  return cached;
}

export const isServiceable = (coverage: Coverage | null, pincode: string): boolean =>
  !coverage || coverage.everywhere || /^600\d{3}$/.test(pincode.trim()) || coverage.pincodes.includes(pincode.trim());
