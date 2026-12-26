import type { Metadata } from "next";
import Link from "next/link";
import CustomerNav from "../CustomerNav";
import LegalBody from "../LegalBody";
import { TERMS } from "../legal";

export const metadata: Metadata = {
  title: "이용약관 | 톡매니저",
  description: "톡매니저 소프트웨어 이용약관",
};

export default function TermsPage() {
  return (
    <>
      <CustomerNav />
      <main className="tm-panel tm-doc">
        <h1>{TERMS.title}</h1>
        <p className="tm-note">
          버전 {TERMS.version} · 시행일 {TERMS.effectiveDate} · <Link href="/talkmanager/privacy"><b>개인정보 처리방침</b></Link>
        </p>
        <LegalBody doc={TERMS} />
      </main>
    </>
  );
}
