/**
 * 이용권 화면에서 쓰는 결제 상태.
 * - ready: 사이트에서 결제를 받을 수 있음(지금은 테스트 결제가 켜진 환경만)
 * - test: 그중 테스트 결제 환경(실제 금액 청구 없음)
 * 확인하지 못하면 결제할 수 없는 것으로 보고 준비 중 안내를 보여 준다.
 */
export type PaymentState = { ready: boolean; test: boolean };

export const PAYMENT_NOT_READY: PaymentState = { ready: false, test: false };

export function parsePaymentState(data: unknown): PaymentState {
  if (!data || typeof data !== "object") return PAYMENT_NOT_READY;
  const row = data as Record<string, unknown>;
  const ready = row.checkoutAvailable === true;
  return { ready, test: ready && row.mockEnabled === true };
}
