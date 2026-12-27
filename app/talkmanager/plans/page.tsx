"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import SetupDownload from "./SetupDownload";
import { needsPcSetup, openedFromApp, pcStateFromFailure, planStep, showSetupCard, type PcState } from "./pc-state";
import { RETURN_TO_PLANS_KEY } from "../login-email";
import { COMPANY } from "../legal";
import { PAYMENT_NOT_READY, parsePaymentState, type PaymentState } from "./payment-state";

/** 인증을 마치면 이용권 화면으로 돌아오도록 남깁니다. */
function rememberReturnToPlans() {
  try {
    window.sessionStorage.setItem(RETURN_TO_PLANS_KEY, "1");
  } catch {
    /* 저장소를 쓸 수 없으면 기본 흐름을 따릅니다. */
  }
}
import { TalkManagerApiError, tmGet, won } from "../api";
import type { CustomerAuthStatus } from "../after-auth-route";
import {
  classifyTalkManagerApiFailure,
  parsePlanCatalogPayload,
  type PlanCatalogView,
} from "@/lib/talkmanager-customer-view";

const Gift = ({ size = 20 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect x="3" y="8" width="18" height="4" rx="1" />
    <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5" />
  </svg>
);

const ArrowRight = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

type Catalog = PlanCatalogView;

async function readPcState(): Promise<PcState> {
  try {
    const status = await tmGet<CustomerAuthStatus>("/api/talkmanager/status");
    return status.deviceStatus === "active" ? "active" : "none";
  } catch (err) {
    const kind = err instanceof TalkManagerApiError ? classifyTalkManagerApiFailure(err.code) : "other";
    return pcStateFromFailure(kind);
  }
}

export default function PlansPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState("");
  // 결제는 등록된 PC가 있어야 진행됩니다. 등록 전이면 설치·실행 안내를 먼저 보여 주고 선택 버튼만 막습니다.
  const [pc, setPc] = useState<PcState>("checking");

  useEffect(() => {
    let alive = true;
    const check = () => readPcState().then((next) => alive && setPc(next));
    check();
    // 프로그램에서 인증을 마치고 이 탭으로 돌아오면 다시 확인합니다.
    const onFocus = () => check();
    window.addEventListener("focus", onFocus);
    return () => {
      alive = false;
      window.removeEventListener("focus", onFocus);
    };
  }, []);
  const needsPc = needsPcSetup(pc);
  // 톡비서 프로그램의 '이용권 신청'으로 열었는지. 첫 렌더와 서버 렌더가 같도록 effect에서 읽습니다.
  const [fromApp, setFromApp] = useState(false);
  useEffect(() => {
    setFromApp(openedFromApp(window.location.search));
  }, []);
  const setupCard = showSetupCard(pc, fromApp);
  // 사이트 결제를 받을 수 있는지. 확인 전·실패 시에는 준비 중으로 봅니다.
  const [payment, setPayment] = useState<PaymentState | null>(null);
  useEffect(() => {
    tmGet<unknown>("/api/talkmanager/payment/mode")
      .then((data) => setPayment(parsePaymentState(data)))
      .catch(() => setPayment(PAYMENT_NOT_READY));
  }, []);
  const payReady = payment?.ready === true;

  useEffect(() => {
    tmGet<unknown>("/api/talkmanager/plans")
      .then((data) => {
        const parsed = parsePlanCatalogPayload(data);
        if (!parsed) {
          setError("이용권 정보를 확인하지 못했습니다.");
          return;
        }
        setCatalog(parsed);
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const salePlans = catalog?.plans.filter((plan) => plan.saleEnabled) ?? [];
  const selected =
    catalog?.plans.find((plan) => plan.planCode === picked && plan.saleEnabled) ??
    salePlans.find((plan) => plan.planCode === "M1") ??
    salePlans[0] ??
    null;
  const monthly = catalog?.plans.find((plan) => plan.planCode === "M1" && plan.saleEnabled)?.salePrice ?? catalog?.monthlyPrice ?? undefined;

  return (
    <CustomerSplit
      title="이용권 선택"
      step={planStep(pc)}
      aside={
        <div className="tm-price">
          <span>월 이용료</span>
          <b>{error ? "확인 필요" : catalog ? won(monthly) : "불러오는 중"}</b>
          <span>{catalog?.trialEnabled ? `무료 체험 ${catalog.trialDays}일 · VAT 포함` : "VAT 포함"}</span>
        </div>
      }
      points={[
        "체험과 유료 이용권은 기능이 같습니다",
        "이용권 하나로 PC 1대에서 사용합니다",
        "길게 선택할수록 월 환산 금액이 낮아집니다",
      ]}
    >
      {pc === "checking" ? <p className="tm-note">PC 등록 상태를 확인하는 중입니다.</p> : null}
      {needsPc && !setupCard ? (
        <>
          <div className="tm-already">
            <div className="tm-already-text">
              <strong>톡비서를 사용 중이시네요</strong>
              <span>이용권은 브라우저에서 고릅니다. 톡비서에 등록한 이메일로 한 번 인증하면 이 화면으로 돌아와 바로 고를 수 있어요.</span>
            </div>
            <Link className="tm-already-go" href="/talkmanager/login" onClick={rememberReturnToPlans}>이메일로 인증하기 <span aria-hidden="true">→</span></Link>
          </div>
          <h2>기간 살펴보기</h2>
        </>
      ) : needsPc ? (
        <>
          {pc === "nologin" ? (
            <div className="tm-already">
              <div className="tm-already-text">
                <strong>이미 설치하셨나요?</strong>
                <span>이 브라우저에서는 아직 인증 전이라 설치 안내부터 보여 드려요. 등록한 이메일로 인증하면 이용권을 바로 고를 수 있어요.</span>
              </div>
              <Link className="tm-already-go" href="/talkmanager/login" onClick={rememberReturnToPlans}>이메일로 인증하기 <span aria-hidden="true">→</span></Link>
            </div>
          ) : null}
          <h2><span className="tm-no">1</span>프로그램 설치</h2>
          <p className="tm-sub">톡비서는 Windows PC에 설치해서 사용합니다. 이용권은 PC를 등록한 뒤에 고를 수 있습니다.</p>
          <SetupDownload mode="full" />
          <h2><span className="tm-no">2</span>기간 살펴보기</h2>
        </>
      ) : (
        <>
          {pc === "active" ? <SetupDownload mode="owned" /> : null}
          <h2>기간을 고르세요</h2>
        </>
      )}
      <p className="tm-sub">가격은 서버 설정 기준이며 VAT가 포함되어 있습니다. 이용권당 PC 1대입니다.</p>
      {needsPc ? (
        <p className="tm-lock">{setupCard ? "가격은 미리 볼 수 있어요. 톡비서를 실행해 인증을 마치면 이 화면에서 바로 선택할 수 있습니다." : "가격은 미리 볼 수 있어요. 이메일 인증을 마치면 이 화면에서 바로 선택할 수 있습니다."}</p>
      ) : null}
      {error ? <p className="tm-err" role="alert">{error}</p> : null}
      {loading ? <p>이용권 가격을 불러오는 중입니다.</p> : null}
      {catalog ? (
        <>
          <div className={`tm-trialbox${catalog.trialEnabled ? " on" : ""}`}>
            {catalog.trialEnabled ? <span className="tm-trialico" aria-hidden="true"><Gift size={20} /></span> : null}
            <div className="tm-trialtext">
              <b>{catalog.trialEnabled ? `무료 체험 ${catalog.trialDays}일` : "무료 체험"}</b>
              <span className="tm-note" style={{ margin: 0 }}>
                {catalog.trialEnabled ? "유료 이용권과 같은 기능, 카드 등록 없음" : "현재 무료 체험은 제공되지 않습니다."}
              </span>
            </div>
            {catalog.trialEnabled && !needsPc && pc !== "checking" ? (
              <Link className="go tm-trialgo" href="/talkmanager/trial">
                무료 체험 시작
                <ArrowRight size={16} />
              </Link>
            ) : null}
          </div>
          <div className="tm-plans">
            {salePlans.map((plan) => (
              <button
                key={plan.planCode}
                type="button"
                className="tm-plancard"
                aria-pressed={selected?.planCode === plan.planCode}
                onClick={() => setPicked(plan.planCode)}
              >
                <span className={plan.discountRate > 0 ? "tm-tag solid" : "tm-tag"}>
                  {plan.discountRate > 0 ? `${plan.discountRate}% 할인` : "기본"}
                </span>
                <span className="m">{plan.months}개월</span>
                <span className="p">{won(plan.salePrice)}</span>
                {plan.discountRate > 0 ? <s>{won(plan.listPrice)}</s> : <s style={{ visibility: "hidden" }}>-</s>}
                <small>월 {won(plan.monthlyEquivalent)}</small>
              </button>
            ))}
          </div>
          {selected ? (
            <>
              <div className="tm-terms">
                <dl>
                  <dt>선택</dt><dd>{selected.months}개월 이용권</dd>
                  <dt>정상가격</dt><dd>{won(selected.listPrice)}</dd>
                  <dt>할인율</dt><dd>{selected.discountRate}%</dd>
                  <dt>결제금액</dt><dd><b>{won(selected.salePrice)}</b></dd>
                  <dt>결제 주기</dt><dd>{selected.months}개월</dd>
                </dl>
              </div>
              {payment && !payReady ? (
                <div className="tm-paynote" role="note">
                  <strong>온라인 결제는 준비 중이에요</strong>
                  <p>
                    지금은 이 화면에서 결제할 수 없어요. 원하는 기간을 정하셨다면 아래로 알려 주세요. 확인 후 이용권을 바로 열어 드려요.
                  </p>
                  <ul>
                    <li>전화 <a href={`tel:${COMPANY.phone.replace(/-/g, "")}`}>{COMPANY.phone}</a></li>
                    <li>이메일 <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></li>
                    <li>톡비서 하단의 <b>오류 신고 및 문의사항</b></li>
                  </ul>
                </div>
              ) : null}
              {!payReady ? (
                <button type="button" className="tm-wide" disabled>
                  {payment ? "온라인 결제 준비 중" : "결제 가능 여부 확인 중"}
                </button>
              ) : needsPc || pc === "checking" ? (
                <button type="button" className="tm-wide" disabled>
                  {needsPc ? "PC 등록 후 선택할 수 있습니다" : "PC 등록 상태 확인 중"}
                </button>
              ) : (
                <Link className="go tm-wide" href={`/talkmanager/checkout?plan=${selected.planCode}`}>
                  {selected.months}개월 이용권 선택 · {won(selected.salePrice)}
                </Link>
              )}
            </>
          ) : (
            <p className="tm-err">현재 판매 중인 이용권이 없습니다.</p>
          )}
        </>
      ) : null}
      {payment?.test ? <p className="tm-note">테스트 결제 환경입니다. 실제 금액은 청구되지 않습니다.</p> : null}
    </CustomerSplit>
  );
}
