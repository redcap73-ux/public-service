"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { continueEnrollment } from "../continue-enroll";
import { captureEnrollCode } from "../enroll-session";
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

  useEffect(() => {
    const code = captureEnrollCode();
    setEnrollCode(code);
    if (code) setPurpose("restore");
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
      setDone(true);
    } catch (err) {
      setError(err instanceof TalkManagerApiError ? err.message : "인증에 실패했습니다.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <CustomerSplit
      title="이메일로 인증합니다"
      lead="기존 이용권 확인과 복구도 이메일 인증으로 진행합니다."
      step={done ? 2 : 1}
      points={[
        "인증번호는 10분 동안 유효합니다",
        "메일이 오지 않으면 스팸함을 확인해 주세요",
        "PC를 바꿨다면 '이용권 복구'를 선택합니다",
      ]}
    >
      <h2>이메일 인증</h2>
      <p className="tm-sub">{sessionId && !done ? `인증번호를 보낸 이메일: ${email}` : "등록한 이메일로 인증번호를 받습니다."}</p>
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
          {enrollCode ? null : (
            <div className="tm-seg" role="group" aria-label="인증 목적">
              <button type="button" aria-pressed={purpose === "login"} disabled={Boolean(sessionId)} onClick={() => setPurpose("login")}>기존 사용자 인증</button>
              <button type="button" aria-pressed={purpose === "restore"} disabled={Boolean(sessionId)} onClick={() => setPurpose("restore")}>이용권 복구</button>
            </div>
          )}
          <label className="tm-f"><span>이메일</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
          {sessionId ? (
            <>
              <label className="tm-f"><span>6자리 인증번호</span><input className="tm-otp" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" /></label>
              <p className="tm-note">인증번호 유효시간 10분. 만료 시각: {expiresAt}</p>
            </>
          ) : null}
          <button className="go tm-wide" disabled={busy} type="submit">{sessionId ? "인증하기" : "인증번호 받기"}</button>
          {sessionId ? null : <p><Link href="/talkmanager/join">처음이라면 사용자 등록</Link></p>}
        </form>
      )}
    </CustomerSplit>
  );
}
