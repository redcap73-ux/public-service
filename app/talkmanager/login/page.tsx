"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { continueEnrollment, routeAfterAuth } from "../continue-enroll";
import { captureEnrollCode } from "../enroll-session";
import { EXISTING_CUSTOMER_KEY, LOGIN_EMAIL_KEY, RENEW_LOGIN_KEY, RETURN_TO_PLANS_KEY } from "../login-email";
import { formatOtpExpiry } from "../otp-expiry";
import { TalkManagerApiError, tmPost } from "../api";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [purpose, setPurpose] = useState<"login" | "restore">("login");
  const [expiresAt, setExpiresAt] = useState("");
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [doneMessage, setDoneMessage] = useState("인증되었습니다.");
  const [busy, setBusy] = useState(false);
  const [enrollCode, setEnrollCode] = useState("");
  const [existingEmail, setExistingEmail] = useState("");
  const isExisting = Boolean(existingEmail) && existingEmail === email.trim().toLowerCase();
  // 이용권 화면에서 왔으면 인증 뒤 이용권 화면으로 돌려보냅니다(PC 연결 중인 경우는 제외).
  const [returnToPlans, setReturnToPlans] = useState(false);
  // 톡비서 [이용권 연장하기]로 왔으면 연장 안내를 보여 줍니다.
  const [renew, setRenew] = useState(false);

  useEffect(() => {
    const code = captureEnrollCode();
    setEnrollCode(code);
    if (code) setPurpose("restore");
    try {
      const saved = window.sessionStorage.getItem(LOGIN_EMAIL_KEY);
      const existing = window.sessionStorage.getItem(EXISTING_CUSTOMER_KEY);
      if (saved) {
        setEmail(saved);
        window.sessionStorage.removeItem(LOGIN_EMAIL_KEY);
        if (existing && existing === saved.trim().toLowerCase()) setExistingEmail(existing);
      }
      window.sessionStorage.removeItem(EXISTING_CUSTOMER_KEY);
      if (window.sessionStorage.getItem(RETURN_TO_PLANS_KEY)) {
        setReturnToPlans(true);
        window.sessionStorage.removeItem(RETURN_TO_PLANS_KEY);
      }
      if (!code && window.sessionStorage.getItem(RENEW_LOGIN_KEY)) {
        setRenew(true);
        setReturnToPlans(true);
      }
      window.sessionStorage.removeItem(RENEW_LOGIN_KEY);
    } catch {
      /* 저장소를 쓸 수 없으면 빈 칸으로 시작 */
    }
  }, []);

  async function requestOtp() {
    setBusy(true);
    setError("");
    try {
      const data = await tmPost<{ sessionId: string; expiresAt: string }>("/api/talkmanager/auth/otp/request", {
        purpose,
        email,
      });
      setSessionId(data.sessionId);
      setExpiresAt(data.expiresAt);
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "인증번호를 요청하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    setBusy(true);
    setError("");
    try {
      await tmPost("/api/talkmanager/auth/otp/verify", { purpose, email, sessionId, otp });
      if (enrollCode) {
        const result = await continueEnrollment(enrollCode);
        setDoneMessage(result.message);
        setDone(true);
        router.push(result.next);
        return;
      }
      if (returnToPlans) {
        setDoneMessage(renew ? "인증되었습니다. 이용권 화면으로 돌아가 연장 결제를 이어서 해요." : "인증되었습니다. 이용권 화면으로 돌아갑니다.");
        setDone(true);
        router.push("/talkmanager/plans");
        return;
      }
      if (isExisting) {
        const result = await routeAfterAuth();
        setDoneMessage(`기존 고객으로 인증되었습니다. ${result.message}`);
        setDone(true);
        router.push(result.next);
        return;
      }
      setDone(true);
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "인증에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CustomerSplit
      title={renew ? "이용권 연장 인증" : "이메일로 인증합니다"}
      lead={
        renew
          ? "톡비서에 등록한 이메일로 인증번호를 받아 입력하면, 이용권 화면으로 바로 이동해요."
          : "기존 이용권 확인과 복구도 이메일 인증으로 진행합니다."
      }
      step={done ? 2 : 1}
      points={
        renew
          ? ["인증하면 이용권 화면으로 바로 이동해요", "결제 후 톡비서에서 [연장했어요 · 이용권 확인]을 눌러요", "메일이 오지 않으면 스팸함을 확인해 주세요"]
          : ["인증번호는 10분 동안 유효합니다", "메일이 오지 않으면 스팸함을 확인해 주세요", "PC를 바꿨다면 '이용권 복구'를 선택합니다"]
      }
    >
      <h2>이메일 인증</h2>
      {renew && !done ? (
        <div className="tm-already" role="status">
          <div className="tm-already-text">
            <strong>이용권을 연장하러 오셨네요</strong>
            <span>이 브라우저에는 로그인 기록이 없어서 한 번만 인증하면 돼요. 톡비서에 등록한 이메일을 넣고 인증번호(10분 동안 유효)를 받아 주세요.</span>
          </div>
        </div>
      ) : null}
      <p className="tm-sub">{sessionId && !done ? `인증번호를 보낸 이메일: ${email}` : renew ? "톡비서에 등록한 이메일로 인증번호를 받습니다." : "등록한 이메일로 인증번호를 받습니다."}</p>
      {error ? <p className="tm-err" role="alert">{error}</p> : null}
      {done ? (
        <div className="tm-card">
          <p className="tm-ok">{doneMessage}</p>
          <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
        </div>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!sessionId) void requestOtp();
            else void verify();
          }}
        >
          {enrollCode || renew ? null : (
            <div className="tm-seg" role="group" aria-label="인증 목적">
              <button type="button" aria-pressed={purpose === "login"} disabled={Boolean(sessionId)} onClick={() => setPurpose("login")}>기존 사용자 인증</button>
              <button type="button" aria-pressed={purpose === "restore"} disabled={Boolean(sessionId)} onClick={() => setPurpose("restore")}>이용권 복구</button>
            </div>
          )}
          {isExisting ? (
            <div className="tm-already" role="status">
              <div className="tm-already-text">
                <strong>이미 등록된 기존 고객입니다.</strong>
                <span>{sessionId ? "이메일로 받은 인증번호를 입력하면 기존 계정으로 이어서 진행합니다." : "인증번호를 받아 이메일 인증을 진행하면 기존 이용권을 이어서 사용할 수 있습니다."}</span>
              </div>
            </div>
          ) : null}
          <label className="tm-f"><span>이메일</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
          {sessionId ? (
            <>
              <label className="tm-f"><span>6자리 인증번호</span><input className="tm-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" /></label>
              <p className="tm-note">인증번호 유효시간 10분. 만료 시각: {formatOtpExpiry(expiresAt)}</p>
            </>
          ) : null}
          <button className="go tm-wide" disabled={busy} type="submit">{sessionId ? "인증하기" : "인증번호 받기"}</button>
          {sessionId || renew ? null : <p><Link href="/talkmanager/join">처음이라면 사용자 등록</Link></p>}
        </form>
      )}
    </CustomerSplit>
  );
}
