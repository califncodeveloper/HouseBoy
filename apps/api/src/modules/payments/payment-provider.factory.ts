import { env } from '../../config/env.js';
import { ForbiddenError } from '../../common/errors/app-error.js';
import { IPaymentProvider } from './payment-provider.interface.js';
import { MockPaymentProvider } from './mock-payment.provider.js';
import { RazorpayPaymentProvider } from './razorpay-payment.provider.js';

let activeProviderInstance: IPaymentProvider | null = null;

/**
 * Returns the configured IPaymentProvider based on server environment.
 *
 * Requirements:
 * - If PAYMENT_MODE=mock, returns MockPaymentProvider (rejects in production).
 * - If PAYMENT_MODE=razorpay, returns RazorpayPaymentProvider.
 */
export function getPaymentProvider(): IPaymentProvider {
  const mode = env.PAYMENT_MODE || 'mock';

  if (mode === 'mock') {
    if (env.NODE_ENV === 'production') {
      throw new ForbiddenError(
        'SECURITY EXCEPTION: PAYMENT_MODE=mock cannot be used in production.',
        'MOCK_PAYMENT_PROHIBITED_IN_PROD'
      );
    }
    if (!activeProviderInstance || !activeProviderInstance.isDemo) {
      activeProviderInstance = new MockPaymentProvider();
    }
    return activeProviderInstance;
  }

  if (mode === 'razorpay') {
    if (!activeProviderInstance || activeProviderInstance.isDemo) {
      activeProviderInstance = new RazorpayPaymentProvider({
        keyId: env.RAZORPAY_KEY_ID || '',
        keySecret: env.RAZORPAY_KEY_SECRET || '',
        webhookSecret: env.RAZORPAY_WEBHOOK_SECRET,
      });
    }
    return activeProviderInstance;
  }

  throw new Error(`Unsupported PAYMENT_MODE: ${mode}`);
}
