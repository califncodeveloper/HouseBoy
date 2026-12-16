import { apiClient } from './apiClient';
import type {
  BookingPaymentDetailResult,
  InitiatePaymentResult,
  PaymentConfigResult,
  ProcessDemoPaymentPayload,
  ProcessDemoPaymentResult,
  VerifyRazorpayPaymentPayload,
} from '../types/customer.types';

interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data?: T;
  error?: { code?: string; message?: string } | null;
}

export async function fetchPaymentConfig(): Promise<PaymentConfigResult> {
  const res = await apiClient.get<ApiEnvelope<PaymentConfigResult>>('/payments/config');
  return res.data.data as PaymentConfigResult;
}

export async function initiatePayment(bookingId: string): Promise<InitiatePaymentResult> {
  const res = await apiClient.post<ApiEnvelope<InitiatePaymentResult>>('/payments/initiate', {
    bookingId,
  });
  return res.data.data as InitiatePaymentResult;
}

export async function processDemoPayment(
  payload: ProcessDemoPaymentPayload
): Promise<ProcessDemoPaymentResult> {
  const res = await apiClient.post<ApiEnvelope<ProcessDemoPaymentResult>>(
    '/payments/demo-process',
    payload
  );
  return res.data.data as ProcessDemoPaymentResult;
}

export async function verifyRazorpayPayment(
  payload: VerifyRazorpayPaymentPayload
): Promise<ProcessDemoPaymentResult> {
  const res = await apiClient.post<ApiEnvelope<ProcessDemoPaymentResult>>('/payments/verify', payload);
  return res.data.data as ProcessDemoPaymentResult;
}

export async function fetchBookingPayment(
  bookingId: string
): Promise<BookingPaymentDetailResult> {
  const res = await apiClient.get<ApiEnvelope<BookingPaymentDetailResult>>(
    `/payments/booking/${encodeURIComponent(bookingId)}`
  );
  return res.data.data as BookingPaymentDetailResult;
}
