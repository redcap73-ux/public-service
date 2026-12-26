import type { Metadata } from "next";
import Link from "next/link";
import CustomerNav from "../CustomerNav";
import LegalBody from "../LegalBody";
import { PRIVACY } from "../legal";

export const metadata: Metadata = {
  title: "개인정보 처리방침 | 톡매니저",
  description: "톡매니저 개인정보 처리방침",
};

export default function PrivacyPage() {
  return (
    <>
      <CustomerNav />
      <main className="tm-panel tm-doc">
        <h1>{PRIVACY.title}</h1>
        <p className="tm-note">
          버전 {PRIVACY.version} · 시행일 {PRIVACY.effectiveDate} · <Link href="/talkmanager/terms">이용약관 보기</Link>
        </p>
        <LegalBody doc={PRIVACY} />
      </main>
    </>
  );
}
