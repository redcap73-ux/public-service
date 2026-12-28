"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { continueEnrollment, routeAfterAuth } from "../continue-enroll";
import { captureEnrollCode } from "../enroll-session";
import { TalkManagerApiError, tmPost } from "../api";
import LegalBody from "../LegalBody";
import { COMPANY, PRIVACY_CONSENT_ROWS, TERMS } from "../legal";
import { EXISTING_CUSTOMER_KEY, LOGIN_EMAIL_KEY } from "../login-email";
import { formatOtpExpiry } from "../otp-expiry";

const EMAIL_PATTERN = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
function normalizeEmail(value: string) {
  return value.trim().toLowerCase();
}

export default function JoinPage() {
  const router = useRouter();
  const [step, setStep] = useState<"form" | "otp" | "done">("form");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [terms, setTerms] = useState(false);
  const [privacy, setPrivacy] = useState(false);
  const [openBox, setOpenBox] = useState<"terms" | "privacy" | null>(null);
  const toggleBox = (box: "terms" | "privacy") => setOpenBox((current) => (current === box ? null : box));
  const [otp, setOtp] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");
  const [resendAfter, setResendAfter] = useState(0);
  const [error, setError] = useState("");
  const [doneMessage, setDoneMessage] = useState("등록과 이메일 인증이 완료되었습니다.");
  const [busy, setBusy] = useState(false);
  const [enrollCode, setEnrollCode] = useState("");
  const [existingEmail, setExistingEmail] = useState("");
  const currentEmail = useRef("");
  const emailCheck = useRef<{ email: string; promise: Promise<boolean | null> } | null>(null);
  const isExisting = Boolean(existingEmail) && existingEmail === normalizeEmail(email);

  useEffect(() => {
    setEnrollCode(captureEnrollCode());
  }, []);

  useEffect(() => {
    if (resendAfter <= 0) return;
    const timer = window.setTimeout(() => setResendAfter((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [resendAfter]);

  // 인증 화면에서 이메일을 다시 입력하지 않게, 이 탭 안에서만 잠시 넘겨 줍니다 (주소창에는 남기지 않음).
  function rememberLoginEmail() {
    try {
      if (email.trim()) window.sessionStorage.setItem(LOGIN_EMAIL_KEY, email.trim());
      if (isExisting) window.sessionStorage.setItem(EXISTING_CUSTOMER_KEY, normalizeEmail(email));
      else window.sessionStorage.removeItem(EXISTING_CUSTOMER_KEY);
    } catch {
      /* 저장소를 쓸 수 없으면 그냥 이동 */
    }
  }

  function checkEmail(value: string): Promise<boolean | null> {
    const normalized = normalizeEmail(value);
    if (!EMAIL_PATTERN.test(normalized) || normalized.length > 320) return Promise.resolve(null);
    if (emailCheck.current?.email === normalized) return emailCheck.current.promise;
    const promise = tmPost<{ exists?: boolean }>("/api/talkmanager/register/check-email", { email: normalized })
      .then((data) => {
        const exists = data.exists === true;
        if (currentEmail.current === normalized) setExistingEmail(exists ? normalized : "");
        return exists;
      })
      .catch(() => {
        // 확인하지 못해도 기존 등록 절차는 계속할 수 있습니다.
        if (emailCheck.current?.promise === promise) emailCheck.current = null;
        return null;
      });
    emailCheck.current = { email: normalized, promise };
    return promise;
  }

  async function requestOtp() {
    setBusy(true);
    setError("");
    try {
      if (step === "form" && (await checkEmail(email))) {
        setExistingEmail(normalizeEmail(email));
        return;
      }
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
          ? `이미 등록된 이메일이라 기존 정보로 인증했어요. ${result.message}`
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
          <label className="tm-f tm-f-email">
            <span>이메일</span>
            <input
              value={email}
              onChange={(e) => {
                const value = e.target.value;
                setEmail(value);
                currentEmail.current = normalizeEmail(value);
                if (existingEmail && existingEmail !== currentEmail.current) setExistingEmail("");
                if (emailCheck.current && emailCheck.current.email !== currentEmail.current) {
                  // 다른 이메일로 바꾼 뒤 돌아오면 다시 확인합니다.
                  emailCheck.current = null;
                }
              }}
              onBlur={(e) => void checkEmail(e.currentTarget.value)}
              type="email"
              autoComplete="email"
              aria-describedby="tm-email-hint"
              required
            />
          </label>
          <div aria-live="polite">
            {isExisting ? (
              <div className="tm-already tm-existing-email" id="tm-email-hint" role="status">
                <div className="tm-already-text">
                  <strong>이미 등록된 기존 고객입니다.</strong>
                  <span>새로 등록하지 않아도 이메일 인증으로 기존 계정과 이용권을 이어서 사용할 수 있습니다.</span>
                </div>
                <Link className="tm-already-go" href="/talkmanager/login" onClick={rememberLoginEmail}>
                  이메일로 인증하기 <span aria-hidden="true">→</span>
                </Link>
              </div>
            ) : (
              <p className="tm-email-hint" id="tm-email-hint">
                이미 등록한 이메일이라면 새로 등록하지 않아도 돼요.{" "}
                <Link href="/talkmanager/login" onClick={rememberLoginEmail}>이메일로 인증하기 →</Link>
              </p>
            )}
          </div>
          <label className="tm-f"><span>이름</span><input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" required /></label>
          <label className="tm-f"><span>휴대전화</span><input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" autoComplete="tel" placeholder="010-0000-0000" required /></label>
          <label className="tm-f"><span>소속회사명 (선택)</span><input value={companyName} onChange={(e) => setCompanyName(e.target.value)} autoComplete="organization" /></label>
          <div className="tm-terms">
            <label className="tm-ck tm-ck-all">
              <input
                type="checkbox"
                checked={terms && privacy}
                onChange={(e) => {
                  setTerms(e.target.checked);
                  setPrivacy(e.target.checked);
                }}
              />
              <span>
                <b>전체 동의</b>
                <small>아래 필수 항목에 모두 동의합니다. 각 항목의 &lsquo;보기&rsquo;에서 내용을 확인할 수 있습니다.</small>
              </span>
            </label>
            <div className="tm-ck-row">
              <label className="tm-ck">
                <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
                <span><em className="tm-req">[필수]</em> 톡비서 소프트웨어 이용약관 동의</span>
              </label>
              <button className="link tm-view" type="button" aria-expanded={openBox === "terms"} aria-controls="tm-box-terms" onClick={() => toggleBox("terms")}>
                {openBox === "terms" ? "닫기" : "보기"}
              </button>
            </div>
            {openBox === "terms" ? (
              <div className="tm-box tm-box-scroll" id="tm-box-terms" role="region" aria-label="이용약관 전문">
                <p className="tm-box-title">{TERMS.title}</p>
                <p className="tm-note">버전 {TERMS.version} · 시행일 {TERMS.effectiveDate} · {COMPANY.name} · <Link href="/talkmanager/terms" target="_blank">새 창에서 보기</Link></p>
                <LegalBody doc={TERMS} headingLevel={3} />
              </div>
            ) : null}
            <div className="tm-ck-row">
              <label className="tm-ck">
                <input type="checkbox" checked={privacy} onChange={(e) => setPrivacy(e.target.checked)} />
                <span><em className="tm-req">[필수]</em> 개인정보 수집·이용 동의</span>
              </label>
              <button className="link tm-view" type="button" aria-expanded={openBox === "privacy"} aria-controls="tm-box-privacy" onClick={() => toggleBox("privacy")}>
                {openBox === "privacy" ? "닫기" : "보기"}
              </button>
            </div>
            {openBox === "privacy" ? (
              <div className="tm-box" id="tm-box-privacy" role="region" aria-label="개인정보 수집·이용 안내">
                <p className="tm-box-title">개인정보 수집·이용 안내</p>
                <div className="tm-legal-table">
                  <table>
                    <tbody>
                      {PRIVACY_CONSENT_ROWS.map(([head, body]) => (
                        <tr key={head}><th scope="row">{head}</th><td>{body}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="tm-note">
                  발송 대상자 명단, 메시지 내용, 첨부파일은 이용자 PC에서만 처리되며 회사 서버로 수집하지 않습니다. 메일 발송을 위한 국외 이전(Google LLC, 미국)과 처리 위탁 등 자세한 내용은{" "}
                  <Link href="/talkmanager/privacy" target="_blank"><b>개인정보 처리방침</b></Link>을 확인해 주세요.
                </p>
              </div>
            ) : null}
            <p className="tm-note tm-terms-foot">동의한 약관 버전과 동의 시각은 서버에 기록됩니다.</p>
          </div>
          {isExisting ? (
            <Link className="go tm-wide tm-existing-submit" href="/talkmanager/login" onClick={rememberLoginEmail}>
              기존 고객 이메일 인증으로 계속하기
            </Link>
          ) : (
            <button className="go tm-wide" disabled={busy || !terms || !privacy} type="submit">이메일 인증번호 받기</button>
          )}
        </form>
      ) : null}
      {step === "form" ? (
        <>
          <div className="tm-already tm-already-foot">
            <div className="tm-already-text">
              <strong>이미 등록하셨나요?</strong>
              <span>등록한 이메일로 인증번호를 받아 바로 이어서 쓸 수 있어요.</span>
            </div>
            <Link className="tm-already-go" href="/talkmanager/login" onClick={rememberLoginEmail}>이메일로 인증하기 <span aria-hidden="true">→</span></Link>
          </div>
        </>
      ) : null}
      {step === "otp" ? (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            void verifyAndRegister();
          }}
        >
          <label className="tm-f"><span>6자리 인증번호</span><input className="tm-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" required /></label>
          <p className="tm-note">인증번호 유효시간은 10분입니다. 만료 시각: {formatOtpExpiry(expiresAt)}</p>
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
