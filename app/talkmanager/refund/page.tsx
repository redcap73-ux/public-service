import type { Metadata } from "next";
import Link from "next/link";
import CustomerNav from "../CustomerNav";
import LegalBody from "../LegalBody";
import { REFUND } from "../legal";

export const metadata: Metadata = {
  title: "환불정책 | 톡비서",
  description: "톡비서 이용권 청약철회, 해지 및 환불 기준",
};

export default function RefundPage() {
  return (
    <>
      <CustomerNav />
      <main className="tm-panel tm-doc">
        <h1>{REFUND.title}</h1>
        <p className="tm-note">
          버전 {REFUND.version} · 시행일 {REFUND.effectiveDate} · <Link href="/talkmanager/terms">이용약관 보기</Link>
        </p>
        <LegalBody doc={REFUND} />
      </main>
    </>
  );
}
