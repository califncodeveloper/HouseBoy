import React, { useCallback, useRef, useState } from 'react';
import { CheckoutEvent, CheckoutParams, RazorpayCheckout } from '../components/RazorpayCheckout';
import { extractApiErrorMessage } from '../services/booking.service';
import { initiatePayment } from '../services/payment.service';
import { useVerifyRazorpayPaymentMutation } from './useCustomerQueries';
import type { ProcessDemoPaymentResult } from '../types/customer.types';

export type OnlinePaymentOutcome =
  | { status: 'paid'; result: ProcessDemoPaymentResult }
  | { status: 'cancelled' }
  | { status: 'failed'; message: string };

type Proof = Extract<CheckoutEvent, { type: 'success' }>;

/**
 * Real payment for a booking: create the order on the server, open Razorpay checkout,
 * then have the server verify the result. Render `checkoutElement` once in the screen.
 */
export function useOnlinePayment(prefill?: CheckoutParams['prefill']) {
  const [checkout, setCheckout] = useState<CheckoutParams | null>(null);
  const resolver = useRef<((e: CheckoutEvent) => void) | null>(null);
  // Money already taken but not yet confirmed by the server (e.g. network dropped): retry verify, never pay twice.
  const unverified = useRef<Map<string, Proof>>(new Map());
  const verify = useVerifyRazorpayPaymentMutation();

  const confirm = useCallback(
    async (bookingId: string, proof: Proof): Promise<OnlinePaymentOutcome> => {
      try {
        const result = await verify.mutateAsync({
          bookingId,
          razorpayOrderId: proof.razorpayOrderId,
          razorpayPaymentId: proof.razorpayPaymentId,
          razorpaySignature: proof.razorpaySignature,
        });
        unverified.current.delete(bookingId);
        return result.success
          ? { status: 'paid', result }
          : { status: 'failed', message: result.errorDescription || 'Payment could not be verified.' };
      } catch (err) {
        // Only a lost connection or a server fault is worth retrying; a 4xx is a definite "no".
        const status = (err as { response?: { status?: number } }).response?.status;
        if (!status || status >= 500) unverified.current.set(bookingId, proof);
        return {
          status: 'failed',
          message: extractApiErrorMessage(
            err,
            'Your payment went through but we could not confirm it yet. Tap pay again to retry the confirmation - you will not be charged twice.'
          ),
        };
      }
    },
    [verify]
  );

  const pay = useCallback(
    async (bookingId: string, description = 'Home service booking'): Promise<OnlinePaymentOutcome> => {
      const earlier = unverified.current.get(bookingId);
      if (earlier) return confirm(bookingId, earlier);

      let order;
      try {
        order = await initiatePayment(bookingId);
      } catch (err) {
        return { status: 'failed', message: extractApiErrorMessage(err, 'Could not start the payment. Please try again.') };
      }
      if (!order.keyId) return { status: 'failed', message: 'Online payment is not available right now.' };

      const event = await new Promise<CheckoutEvent>((resolve) => {
        resolver.current = resolve;
        setCheckout({ keyId: order.keyId as string, orderId: order.providerOrderId, description, prefill });
      });
      resolver.current = null;
      setCheckout(null);

      if (event.type === 'dismissed') return { status: 'cancelled' };
      if (event.type === 'failed') return { status: 'failed', message: event.description };
      return confirm(bookingId, event);
    },
    [confirm, prefill]
  );

  const checkoutElement = checkout ? (
    <RazorpayCheckout params={checkout} onEvent={(e) => resolver.current?.(e)} />
  ) : null;

  return { pay, checkoutElement, isVerifying: verify.isPending };
}
