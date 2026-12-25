"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { continueEnrollment } from "../continue-enroll";
import { captureEnrollCode } from "../enroll-session";
import { TalkManagerApiError, tmGet } from "../api";

export default function EnrollPage() {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [auth, setAuth] = useState<boolean | null>(null);
  const [status, setStatus] = useState("등록 요청을 확인하는 중입니다.");
  const [error, setError] = useState("");
  const started = useRef(false);

  useEffect(() => {
    const saved = captureEnrollCode();
    setCode(saved);
    setStatus(saved ? "인증이 끝나면 PC 연결을 자동으로 진행합니다." : "톡매니저에서 등록을 시작해 주세요.");
    tmGet<{ authenticated: boolean }>("/api/talkmanager/auth/session")
      .then((data) => setAuth(Boolean(data.authenticated)))
      .catch(() => setAuth(false));
  }, []);

  async function complete() {
    setError("");
    try {
      const result = await continueEnrollment(code);
      setStatus(result.message);
      setCode("");
      router.push(result.next);
    } catch (err) {
      const apiError = err instanceof TalkManagerApiError ? err : null;
      setStatus("PC 연결을 완료하지 못했습니다.");
      setError(apiError?.message ?? "등록을 완료하지 못했습니다.");
    }
  }

  useEffect(() => {
    if (code && auth && !started.current) {
      started.current = true;
      void complete();
    }
    // 인증된 상태에서는 등록 버튼을 다시 누르게 하지 않습니다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code, auth]);

  return (
    <CustomerSplit
      title="PC를 연결합니다"
      lead="톡매니저 프로그램에서 시작한 등록을 이 화면에서 마무리합니다."
      step={2}
      points={["이용권 하나로 PC 1대에서 사용합니다", "연결이 끝나면 이용권 화면으로 이동합니다"]}
    >
        <h2>PC 연결</h2>
        <p className="tm-sub">이메일 인증이 끝나면 사용 중인 PC와 자동으로 연결됩니다.</p>
        <div className="tm-card">
          <p>{status}</p>
          {error ? <p className="tm-err" role="alert">{error}</p> : null}
          {auth === false ? <p><Link href="/talkmanager/login">이메일 인증하기</Link></p> : null}
        </div>
        <p className="tm-note">연결이 끊겼다면 톡매니저에서 등록을 다시 시작해 주세요.</p>
    </CustomerSplit>
  );
}
