import { PaymentStatus } from '@prisma/client';

export const FINAL_PAYMENT_STATUSES: readonly PaymentStatus[] = [
  PaymentStatus.PAID,
  PaymentStatus.FAILED,
  PaymentStatus.CANCELED,
  PaymentStatus.EXPIRED,
] as const;

export function isFinalPaymentStatus(status: PaymentStatus): boolean {
  return (FINAL_PAYMENT_STATUSES as readonly PaymentStatus[]).includes(status);
}

export function canCancelPayment(status: PaymentStatus): boolean {
  return !isFinalPaymentStatus(status);
}
