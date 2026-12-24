"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import CustomerNav from "../CustomerNav";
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
    <>
      <CustomerNav />
      <main className="tm-panel">
        <h2>이메일 인증</h2>
        <p className="tm-sub">기존 이용권 확인과 복구도 이메일 인증으로 진행합니다.</p>
        {error ? <p className="tm-err" role="alert">{error}</p> : null}
        {done ? (
          <div>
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
              <label className="tm-f">
                <span>인증 목적</span>
                <select value={purpose} onChange={(e) => setPurpose(e.target.value as "login" | "restore")}>
                  <option value="login">기존 사용자 인증</option>
                  <option value="restore">기존 이용권 복구</option>
                </select>
              </label>
            )}
            <label className="tm-f"><span>이메일</span><input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="email" required /></label>
            {sessionId ? (
              <>
                <p className="tm-note">인증번호 유효시간 10분. 만료 시각: {expiresAt}</p>
                <label className="tm-f"><span>6자리 인증번호</span><input value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" /></label>
              </>
            ) : null}
            <button className="go tm-wide" disabled={busy} type="submit">{sessionId ? "인증하기" : "인증번호 받기"}</button>
          </form>
        )}
      </main>
    </>
  );
}
