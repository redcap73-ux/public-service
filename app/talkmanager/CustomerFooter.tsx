import Link from "next/link";
import { COMPANY } from "./legal";

/** 모든 톡매니저 고객 페이지 하단. 개인정보 처리방침 링크는 법에 따라 눈에 띄게(굵게) 표시합니다. */
export default function CustomerFooter() {
  return (
    <footer className="tm-foot">
      <nav aria-label="약관과 정책">
        <Link href="/talkmanager/terms">이용약관</Link>
        <Link href="/talkmanager/privacy"><b>개인정보 처리방침</b></Link>
        <Link href="/talkmanager/refund">환불정책</Link>
      </nav>
      <p>
        <span>{COMPANY.name}</span> · <span>대표 {COMPANY.ceo}</span> · <span>사업자등록번호 {COMPANY.bizNo}</span>
        <br />
        <span>{COMPANY.address}</span> · <span>{COMPANY.phone}</span> · <span>{COMPANY.email}</span>
      </p>
    </footer>
  );
}
