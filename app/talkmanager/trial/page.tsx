"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerNav from "../CustomerNav";
import { TalkManagerApiError, tmGet, tmPost } from "../api";

type Catalog = { trialDays: number; trialEnabled: boolean };
type Eligibility = { eligible: boolean; reasons: string[]; trialDays: number; trialEnabled: boolean };
type Started = {
  subscription: { planCode: string; startsOn: string; endsOn: string; status: string };
  remainingDays?: number;
  license?: { licenseId?: string };
};

export default function TrialPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [eligibility, setEligibility] = useState<Eligibility | null>(null);
  const [result, setResult] = useState<Started | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      tmGet<Catalog>("/api/talkmanager/plans"),
      tmPost<Eligibility>("/api/talkmanager/trial/eligibility", {}).catch((err: TalkManagerApiError) => {
        setError(err.message);
        return null;
      }),
    ])
      .then(([plans, eligible]) => {
        setCatalog(plans);
        setEligibility(eligible);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function start() {
    setError("");
    try {
      const data = await tmPost<Started>("/api/talkmanager/trial/start", {});
      setResult(data);
    } catch (err) {
      setResult(null);
      setError(err instanceof TalkManagerApiError ? err.message : "무료 체험을 시작하지 못했습니다.");
    }
  }

  return (
    <>
      <CustomerNav />
      <main className="tm-panel">
        <h2>무료 체험</h2>
        <p className="tm-sub">카드 등록과 관리자 승인은 필요하지 않습니다. 자동으로 유료 전환되지 않습니다.</p>
        {loading ? <p>무료 체험 정보를 불러오는 중입니다.</p> : null}
        {error ? <p className="tm-err" role="alert">{error}</p> : null}
        {catalog ? (
          <div className="tm-terms">
            <dl>
              <dt>체험기간</dt><dd>{catalog.trialDays}일</dd>
              <dt>제공 여부</dt><dd>{catalog.trialEnabled ? "제공" : "현재 제공하지 않음"}</dd>
              <dt>이용 범위</dt><dd>유료 이용권과 같은 기능, PC 1대</dd>
            </dl>
          </div>
        ) : null}
        {eligibility && !eligibility.eligible ? <p className="tm-err">현재 무료 체험을 신청할 수 없습니다.</p> : null}
        {eligibility?.eligible ? <button className="go" type="button" onClick={() => void start()}>무료 체험 시작</button> : null}
        {result ? (
          <div className="tm-card">
            <p className="tm-ok">무료 체험이 시작되었습니다.</p>
            <dl>
              <dt>이용권</dt><dd>무료 체험</dd>
              <dt>시작일</dt><dd>{result.subscription.startsOn}</dd>
              <dt>계약 종료일</dt><dd>{result.subscription.endsOn}</dd>
              <dt>남은 기간</dt><dd>{result.remainingDays ?? "-"}일</dd>
              <dt>라이선스</dt><dd>{result.license ? "발급됨" : "발급 확인 필요"}</dd>
              <dt>PC 등록</dt><dd>등록된 PC에서 이용합니다</dd>
            </dl>
            <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
          </div>
        ) : null}
        {!loading && !eligibility ? (
          <p>
            <Link href="/talkmanager/login">이메일 인증하기</Link>
          </p>
        ) : null}
        {result ? null : eligibility?.eligible ? null : eligibility ? (
          <p className="tm-note">무료 체험 자격이 확인되지 않으면 신청 버튼을 표시하지 않습니다.</p>
        ) : null}
      </main>
    </>
  );
}
