import Link from "next/link";
import { CONSENT_ACCOUNT, CONSENT_ERROR, CONSENT_REFUND, type PurchaseConsent } from "./purchase-consent";

type Props = { value: PurchaseConsent; error: boolean; onChange: (next: PurchaseConsent) => void };

/** 결제 버튼 바로 위의 필수 확인 칸 두 개 */
export default function PurchaseConsentBox({ value, error, onChange }: Props) {
  return (
    <>
      <label className="tm-agree">
        <input type="checkbox" checked={value.account} onChange={(event) => onChange({ ...value, account: event.target.checked })} />
        <span>
          <b>(필수)</b> {CONSENT_ACCOUNT}
        </span>
      </label>
      <label className="tm-agree">
        <input type="checkbox" checked={value.refund} onChange={(event) => onChange({ ...value, refund: event.target.checked })} />
        <span>
          <b>(필수)</b> {CONSENT_REFUND}{" "}
          <Link href="/talkmanager/refund" target="_blank">환불정책 보기</Link>
        </span>
      </label>
      {error ? <p className="tm-err" role="alert">{CONSENT_ERROR}</p> : null}
    </>
  );
}
