/** 결제 직전에 꼭 확인받는 항목. 두 결제 화면(이용권 선택, 결제 신청)이 같은 문구를 씁니다. */
export type PurchaseConsent = { account: boolean; refund: boolean };

export const NO_CONSENT: PurchaseConsent = { account: false, refund: false };

export const CONSENT_ACCOUNT =
  "톡비서는 카카오 공식 서비스가 아니며, 카카오의 정책에 따라 카카오톡 계정 이용이 제한될 수 있음을 확인했습니다.";

export const CONSENT_REFUND = "이용 기간, 결제 금액과 환불정책을 확인했습니다.";

export const CONSENT_ERROR = "필수 확인 항목에 체크해 주세요.";

export function consentDone(consent: PurchaseConsent): boolean {
  return consent.account && consent.refund;
}
