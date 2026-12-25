"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { TalkManagerApiError, tmGet, tmPost } from "../api";
import {
  classifyTalkManagerApiFailure,
  describeTrialIneligibility,
  entitlementFromCustomerSubscription,
  parseCustomerSubscriptionPayload,
  parsePlanCatalogPayload,
  parseTrialEligibilityPayload,
  parseTrialStartPayload,
  trialIssuedMessage,
  type PlanCatalogView,
  type TrialEligibilityView,
  type TrialEntitlementView,
} from "@/lib/talkmanager-customer-view";

type PageIssue =
  | { kind: "session"; message: string }
  | { kind: "device"; message: string }
  | { kind: "internal"; message: string }
  | { kind: "lookup"; message: string }
  | { kind: "other"; message: string };

function issueFromError(error: unknown, fallback: string): PageIssue {
  if (error instanceof TalkManagerApiError) {
    const kind = classifyTalkManagerApiFailure(error.code);
    if (kind === "session") return { kind, message: "세션이 만료되었습니다. 이메일 인증을 다시 진행해 주세요." };
    if (kind === "device") return { kind, message: "PC 등록이 완료되지 않았습니다. 톡매니저에서 PC 연결을 먼저 진행해 주세요." };
    if (kind === "internal") return { kind, message: error.message || "내부 API 오류로 이용권 정보를 확인하지 못했습니다." };
    return { kind: "other", message: error.message || fallback };
  }
  return { kind: "lookup", message: error instanceof Error ? error.message : fallback };
}

function remainingLabel(value: number | null): string {
  return value == null ? "확인 필요" : `${value}일`;
}

export default function TrialPage() {
  const [catalog, setCatalog] = useState<PlanCatalogView | null>(null);
  const [eligibility, setEligibility] = useState<TrialEligibilityView | null>(null);
  const [entitlement, setEntitlement] = useState<TrialEntitlementView | null>(null);
  const [issue, setIssue] = useState<PageIssue | null>(null);
  const [loading, setLoading] = useState(true);
  const [starting, setStarting] = useState(false);
  const [justIssued, setJustIssued] = useState(false);

  async function loadCurrentEntitlement(): Promise<TrialEntitlementView | null> {
    const raw = await tmGet<unknown>("/api/talkmanager/me/subscription");
    const parsed = parseCustomerSubscriptionPayload(raw);
    if (!parsed) {
      throw new TalkManagerApiError("INTERNAL_UNAVAILABLE", "이용권 정보를 확인하지 못했습니다.");
    }
    return entitlementFromCustomerSubscription(parsed);
  }

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setIssue(null);
      try {
        const plans = parsePlanCatalogPayload(await tmGet<unknown>("/api/talkmanager/plans"));
        if (!plans) throw new TalkManagerApiError("INTERNAL_UNAVAILABLE", "이용권 정보를 확인하지 못했습니다.");
        if (cancelled) return;
        setCatalog(plans);

        let nextEligibility: TrialEligibilityView | null = null;
        try {
          nextEligibility = parseTrialEligibilityPayload(await tmPost<unknown>("/api/talkmanager/trial/eligibility", {}));
          if (!nextEligibility) {
            throw new TalkManagerApiError("INTERNAL_UNAVAILABLE", "무료 체험 자격을 확인하지 못했습니다.");
          }
        } catch (error) {
          if (cancelled) return;
          setEligibility(null);
          setIssue(issueFromError(error, "무료 체험 정보를 불러오지 못했습니다."));
        }
        if (cancelled) return;
        setEligibility(nextEligibility);

        try {
          const current = await loadCurrentEntitlement();
          if (cancelled) return;
          setEntitlement(current);
        } catch (error) {
          if (cancelled) return;
          const nextIssue = issueFromError(error, "이용권 정보를 조회하지 못했습니다.");
          if (nextIssue.kind !== "session") setIssue((current) => current ?? nextIssue);
        }
      } catch (error) {
        if (!cancelled) setIssue(issueFromError(error, "무료 체험 정보를 불러오지 못했습니다."));
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function start() {
    setIssue(null);
    setStarting(true);
    try {
      const started = parseTrialStartPayload(await tmPost<unknown>("/api/talkmanager/trial/start", {}));
      if (!started) {
        setEntitlement(null);
        setJustIssued(false);
        setIssue({ kind: "lookup", message: "무료 체험은 처리되었지만 이용권 기간 정보를 확인하지 못했습니다." });
        return;
      }
      setJustIssued(!started.idempotent);
      try {
        const recovered = await loadCurrentEntitlement();
        setEntitlement(recovered ?? started);
      } catch {
        setEntitlement(started);
      }
      setEligibility((current) => (current ? { ...current, eligible: false } : current));
    } catch (error) {
      const nextIssue = issueFromError(error, "무료 체험을 시작하지 못했습니다.");
      setIssue(nextIssue);
      if (nextIssue.kind !== "session") {
        try {
          const recovered = await loadCurrentEntitlement();
          if (recovered) setEntitlement(recovered);
        } catch {
          // Keep the original start error. Missing recovery data is not treated as a successful issue.
        }
      }
    } finally {
      setStarting(false);
    }
  }

  const existingTrial = entitlement?.isTrial ? entitlement : null;
  const existingPaid = entitlement && !entitlement.isTrial ? entitlement : null;
  const canStart = Boolean(eligibility?.eligible && !entitlement && !issue);

  return (
    <CustomerSplit
      title="무료 체험"
      step={3}
      aside={
        <div className="tm-price">
          <span>체험 기간</span>
          <b>{catalog ? (catalog.trialEnabled ? `${catalog.trialDays}일` : "제공 안 함") : "확인 중"}</b>
          <span>유료 이용권과 같은 기능 · PC 1대</span>
        </div>
      }
      points={["카드 등록이 필요하지 않습니다", "관리자 승인 없이 바로 시작합니다", "자동으로 유료 전환되지 않습니다"]}
    >
        <h2>무료 체험</h2>
        <p className="tm-sub">카드 등록과 관리자 승인은 필요하지 않습니다. 자동으로 유료 전환되지 않습니다.</p>
        {loading ? <p>이용권 정보를 불러오는 중입니다.</p> : null}
        {issue ? <p className="tm-err" role="alert">{issue.message}</p> : null}
        {catalog ? (
          <div className="tm-terms">
            <dl>
              <dt>체험기간</dt><dd>{catalog.trialDays}일</dd>
              <dt>제공 여부</dt><dd>{catalog.trialEnabled ? "제공" : "현재 제공하지 않음"}</dd>
              <dt>이용 범위</dt><dd>유료 이용권과 같은 기능, PC 1대</dd>
            </dl>
          </div>
        ) : null}
        {!loading && existingTrial ? (
          <div className="tm-card">
            <p className="tm-ok">{trialIssuedMessage(existingTrial.status, justIssued)}</p>
            <dl>
              <dt>이용권</dt><dd>무료 체험</dd>
              <dt>시작일</dt><dd>{existingTrial.startsOn}</dd>
              <dt>계약 종료일</dt><dd>{existingTrial.endsOn}</dd>
              <dt>남은 기간</dt><dd>{remainingLabel(existingTrial.remainingDays)}</dd>
              <dt>상태</dt><dd>{existingTrial.status === "trialing" ? "무료 체험 이용 중" : existingTrial.status}</dd>
              <dt>라이선스</dt><dd>{existingTrial.licenseIssued ? "발급됨" : "발급 확인 필요"}</dd>
            </dl>
            <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
          </div>
        ) : null}
        {!loading && existingPaid ? (
          <div className="tm-card">
            <p>이미 이용 중인 이용권이 있습니다.</p>
            <dl>
              <dt>이용권</dt><dd>{existingPaid.planCode}</dd>
              <dt>시작일</dt><dd>{existingPaid.startsOn}</dd>
              <dt>계약 종료일</dt><dd>{existingPaid.endsOn}</dd>
            </dl>
            <p><Link href="/talkmanager/me">내 이용권 보기</Link></p>
          </div>
        ) : null}
        {!loading && !existingTrial && !existingPaid && eligibility && !eligibility.eligible ? (
          <p className="tm-err">{describeTrialIneligibility(eligibility.reasons)}</p>
        ) : null}
        {!loading && canStart ? (
          <button className="go tm-wide" type="button" disabled={starting} onClick={() => void start()}>
            {starting ? "무료 체험을 시작하는 중입니다." : "무료 체험 시작"}
          </button>
        ) : null}
        {!loading && issue?.kind === "session" ? (
          <p>
            <Link href="/talkmanager/login">이메일 인증하기</Link>
          </p>
        ) : null}
        {!loading && issue?.kind === "device" ? (
          <p>
            <Link href="/talkmanager/enroll">PC 연결하기</Link>
          </p>
        ) : null}
        {!loading && !issue && !eligibility ? (
          <p>
            <Link href="/talkmanager/login">이메일 인증하기</Link>
          </p>
        ) : null}
        {!loading && !existingTrial && eligibility?.eligible === false ? (
          <p className="tm-note">무료 체험 자격이 확인되지 않으면 신청 버튼을 표시하지 않습니다.</p>
        ) : null}
    </CustomerSplit>
  );
}
