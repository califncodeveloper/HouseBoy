import { env } from './env.js';
import { BadRequestError } from '../common/errors/app-error.js';

export const NOT_SERVICEABLE_MESSAGE =
  'House Boy is not available at this location yet. We are expanding to your area soon.';

export const servesEverywhere = () => env.SERVICEABLE_PINCODES.includes('*');

export const isServiceablePincode = (pincode: string) =>
  servesEverywhere() || env.SERVICEABLE_PINCODES.includes(pincode.trim());

export function assertServiceablePincode(pincode: string): void {
  if (!isServiceablePincode(pincode)) {
    throw new BadRequestError(NOT_SERVICEABLE_MESSAGE, 'AREA_NOT_SERVICEABLE');
  }
}
