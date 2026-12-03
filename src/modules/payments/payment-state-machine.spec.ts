import { PaymentStatus } from '@prisma/client';
import {
  canCancelPayment,
  FINAL_PAYMENT_STATUSES,
  isFinalPaymentStatus,
} from './payment-state-machine';

describe('payment-state-machine', () => {
  it('marks PAID, FAILED, CANCELED and EXPIRED as final', () => {
    expect(FINAL_PAYMENT_STATUSES).toEqual([
      PaymentStatus.PAID,
      PaymentStatus.FAILED,
      PaymentStatus.CANCELED,
      PaymentStatus.EXPIRED,
    ]);

    for (const status of FINAL_PAYMENT_STATUSES) {
      expect(isFinalPaymentStatus(status)).toBe(true);
      expect(canCancelPayment(status)).toBe(false);
    }
  });

  it('allows cancellation for non-final statuses', () => {
    expect(isFinalPaymentStatus(PaymentStatus.PENDING)).toBe(false);
    expect(isFinalPaymentStatus(PaymentStatus.PROCESSING)).toBe(false);
    expect(canCancelPayment(PaymentStatus.PENDING)).toBe(true);
    expect(canCancelPayment(PaymentStatus.PROCESSING)).toBe(true);
  });
});
