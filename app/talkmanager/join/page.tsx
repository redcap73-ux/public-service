"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { continueEnrollment, routeAfterAuth } from "../continue-enroll";
import { captureEnrollCode } from "../enroll-session";
import { TalkManagerApiError, tmPost } from "../api";

export default function JoinPage() {
  const router = useRouter();
  const [step, setStep] = useState<"form" | "otp" | "done">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [otp, setOtp] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [resendAfter, setResendAfter] = useState(0);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState("등록과 이메일 인증이 완료되었습니다.");
  const [busy, setBusy] = useState(false);
  const [enrollCode, setEnrollCode] = useState("");

  useEffect(() => {
    setEnrollCode(captureEnrollCode());
  }, []);

  useEffect(() => {
    if (resendAfter <= 0) return;
    const timer = window.setTimeout(() => setResendAfter((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendAfter]);

  async function requestOtp() {
    setBusy(true);
    setError("");
    try {
      const data = await tmPost<{ sessionId: string; expiresAt: string; resendAfterSeconds: number }>(
        "/api/talkmanager/auth/otp/request",
        {
          purpose: "signup",
          name,
          email,
          phone,
          companyName,
          termsAgreed: terms,
          privacyAgreed: privacy,
        },
      );
      setSessionId(data.sessionId);
      setExpiresAt(data.expiresAt);
      setResendAfter(data.resendAfterSeconds);
      setStep("otp");
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "인증번호를 요청하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyAndRegister() {
    setBusy(true);
    setError("");
    try {
      await tmPost("/api/talkmanager/auth/otp/verify", {
        purpose: "signup",
        email,
        sessionId,
        otp,
      });
      const registered = await tmPost<{ existingUser?: boolean }>("/api/talkmanager/register", {
        name,
        email,
        phone,
        companyName,
        termsAgreed: terms,
        privacyAgreed: privacy,
        enrollCode: enrollCode || undefined,
      });
      const result = enrollCode
        ? await continueEnrollment("")
        : registered.existingUser
          ? await routeAfterAuth()
          : { next: "/talkmanager/plans" as const, message: "등록이 완료되었습니다. 이용권을 선택해 주세요." };
      setDoneMessage(
        registered.existingUser
          ? `기존 사용자로 확인되었습니다. ${result.message}`
          : enrollCode
            ? result.message
            : "등록이 완료되었습니다. 이용권을 선택해 주세요.",
      );
      setStep("done");
      router.push(result.next);
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "등록을 완료하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  const stepIndex = step === "form" ? 0 : step === "otp" ? 1 : 2;

  return (
    <CustomerSplit
      title="이메일 하나로 등록합니다"
      lead="비밀번호는 만들지 않습니다. 이메일 인증번호로 본인을 확인합니다."
      step={stepIndex}
      points={[
        "명단과 메시지는 사용자 PC에서 처리합니다",
        "이용권 하나로 PC 1대에서 사용합니다",
        "카드 등록 없이 무료 체험을 확인할 수 있습니다",
      ]}
    >
      <h2>{step === "otp" ? "이메일 인증" : "사용자 등록"}</h2>
      <p className="tm-sub">
        {step === "otp" ? `인증번호를 보낸 이메일: ${email}` : "이름, 이메일, 휴대전화로 등록합니다. 로그인 비밀번호는 만들지 않습니다."}
      </p>
      {error ? <p className="tm-err" role="alert">{error}</p> : null}
      {step === "form" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void requestOtp();
          }}
        >
          <label className="tm-f"><span>이름</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></label>
          <label className="tm-f"><span>이메일</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
          <label className="tm-f"><span>휴대전화</span><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" required /></label>
          <label className="tm-f"><span>소속회사명 (선택)</span><input value={companyName} onChange={(e) => setCompanyName(e.target.value)} autoComplete="organization" /></label>
          <div className="tm-terms">
            <label className="tm-ck">
              <input
                type="checkbox"
                checked={terms && privacy}
                onChange={(e) => {
                  setTerms(e.target.checked);
                  setPrivacy(e.target.checked);
                }}
              />
              <span><b>전체 동의</b></span>
            </label>
            <label className="tm-ck"><input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} /><span>이용약관에 동의합니다. (필수) 약관 전문은 확정 전이며, 현재 서버가 인정하는 동의 버전으로 기록됩니다.</span></label>
            <label className="tm-ck"><input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} /><span>개인정보 수집 및 이용에 동의합니다. (필수) 처리방침 전문은 확정 전입니다.</span></label>
          </div>
          <button className="go tm-wide" disabled={busy || !terms || !privacy} type="submit">이메일 인증번호 받기</button>
          <p><Link href="/talkmanager/login">이미 등록했다면 이메일로 인증</Link></p>
        </form>
      ) : null}
      {step === "otp" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void verifyAndRegister();
          }}
        >
          <label className="tm-f"><span>6자리 인증번호</span><input className="tm-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required /></label>
          <p className="tm-note">인증번호 유효시간은 10분입니다. 만료 시각: {expiresAt || "확인 중"}</p>
          <button className="go tm-wide" disabled={busy || otp.length !== 6} type="submit">인증하고 등록하기</button>
          <button className="link" type="button" disabled={busy || resendAfter > 0} onClick={() => void requestOtp()}>
            {resendAfter > 0 ? `인증번호 다시 받기 (${resendAfter}초)` : "인증번호 다시 받기"}
          </button>
        </form>
      ) : null}
      {step === "done" ? (
        <div className="tm-card">
          <p className="tm-ok">{doneMessage}</p>
          <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
        </div>
      ) : null}
    </CustomerSplit>
  );
}
