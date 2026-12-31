"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CustomerSplit from "../CustomerSplit";
import SetupDownload from "./SetupDownload";
import { trialView, type TrialStatus } from "./trial-view";
import { needsPcSetup, openedFromApp, pcStateFromFailure, planStep, sendToLoginFirst, showSetupCard, type PcState } from "./pc-state";
import { RENEW_LOGIN_KEY, RETURN_TO_PLANS_KEY } from "../login-email";
import { COMPANY } from "../legal";
import { PAYMENT_NOT_READY, parsePaymentState, type PaymentState } from "./payment-state";
import { activeTrialEnd, billingSummary, isAutoRenew, planCardNote } from "./billing-view";
import { PRICE_KEEP_POINT, priceNotice } from "./price-notice";
import PurchaseConsentBox from "../PurchaseConsentBox";
import { NO_CONSENT, consentDone, type PurchaseConsent } from "../purchase-consent";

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

type BillingBlockProps = {
  plan: Catalog["plans"][number];
  trialEndsOn: string | null;
  agree: boolean;
  agreeErr: boolean;
  consent: PurchaseConsent;
  consentErr: boolean;
  locked: boolean;
  lockText: string;
  onAgree: (next: boolean) => void;
  onConsent: (next: PurchaseConsent) => void;
  onPay: () => void;
};

/** 고른 이용권의 결제 요약, 자동 결제 동의, 결제 버튼 */
function BillingBlock({ plan, trialEndsOn, agree, agreeErr, consent, consentErr, locked, lockText, onAgree, onConsent, onPay }: BillingBlockProps) {
  const [today, setToday] = useState<Date | null>(null);
  // 서버 렌더와 첫 화면이 같도록 날짜는 브라우저에서 정합니다.
  useEffect(() => setToday(new Date()), []);
  const sum = billingSummary(plan, today ?? new Date(2000, 0, 1), today ? trialEndsOn : null);
  return (
    <>
      <div className="tm-bill">
        <div className="tm-bill-head">
          <b>{plan.months}개월 이용권</b>
          <span className={sum.auto ? "tm-bill-mode auto" : "tm-bill-mode"}>{sum.mode}</span>
        </div>
        <dl>
          {sum.rows.map((row) => (
            <div key={row.label}>
              <dt>{row.label}</dt>
              <dd>{today ? row.value : "…"}</dd>
            </div>
          ))}
        </dl>
        <p>{sum.note}</p>
      </div>
      {sum.auto ? (
        <label className="tm-agree">
          <input type="checkbox" checked={agree} onChange={(event) => onAgree(event.target.checked)} />
          <span>
            <b>(필수)</b> 매월 이용 기간이 끝나는 날 등록한 카드로 {won(plan.salePrice)}이 자동 결제되는 것에 동의합니다. 결제 3일 전에 메일로 알려
            드리고, 내 이용권에서 언제든지 해지할 수 있습니다.
          </span>
        </label>
      ) : null}
      {agreeErr ? <p className="tm-err" role="alert">자동 결제 동의에 체크해 주세요.</p> : null}
      <PurchaseConsentBox value={consent} error={consentErr} onChange={onConsent} />
      {locked ? (
        <button type="button" className="tm-wide" disabled>
          {lockText}
        </button>
      ) : (
        <button type="button" className="go tm-wide" onClick={onPay}>
          {sum.cta}
        </button>
      )}
      <p className="tm-note tm-bill-foot">카드 번호는 결제사 창에만 입력하고 톡비서 서버에는 저장하지 않아요.</p>
    </>
  );
}

async function readPcState(): Promise<{ pc: PcState; status: TrialStatus | null }> {
  try {
    const status = await tmGet<CustomerAuthStatus & TrialStatus>("/api/talkmanager/status");
    return { pc: status.deviceStatus === "active" ? "active" : "none", status };
  } catch (err) {
    const kind = err instanceof TalkManagerApiError ? classifyTalkManagerApiFailure(err.code) : "other";
    return { pc: pcStateFromFailure(kind), status: null };
  }
}

export default function PlansPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState("");
  // 결제는 등록된 PC가 있어야 진행됩니다. 등록 전이면 설치·실행 안내를 먼저 보여 주고 선택 버튼만 막습니다.
  const [pc, setPc] = useState<PcState>("checking");
  // 무료 체험 칸: 이미 체험 중이거나 끝난 분에게는 [무료 체험 시작] 대신 지금 상태를 보여 줍니다.
  const [trialStatus, setTrialStatus] = useState<TrialStatus | null>(null);

  useEffect(() => {
    let alive = true;
    const check = () =>
      readPcState().then((next) => {
        if (!alive) return;
        setPc(next.pc);
        setTrialStatus(next.status);
      });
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
  // 톡비서 [이용권 연장하기]로 왔는데 로그인이 없으면 인증 화면으로 바로 보냅니다. 인증을 마치면 이 화면으로 돌아옵니다.
  const router = useRouter();
  const loginFirst = sendToLoginFirst(pc, fromApp);
  useEffect(() => {
    if (!loginFirst) return;
    rememberReturnToPlans();
    try {
      window.sessionStorage.setItem(RENEW_LOGIN_KEY, "1");
    } catch {
      /* 저장소를 쓸 수 없으면 기본 인증 안내로 보입니다. */
    }
    router.replace("/talkmanager/login");
  }, [loginFirst, router]);
  // 사이트 결제를 받을 수 있는지. 확인 전·실패 시에는 준비 중으로 봅니다.
  const [payment, setPayment] = useState<PaymentState | null>(null);
  useEffect(() => {
    tmGet<unknown>("/api/talkmanager/payment/mode")
      .then((data) => setPayment(parsePaymentState(data)))
      .catch(() => setPayment(PAYMENT_NOT_READY));
  }, []);
  // 결제 버튼은 아직 결제를 받지 않고 '준비 중' 안내 창만 띄운다.
  const [agree, setAgree] = useState(false);
  const [agreeErr, setAgreeErr] = useState(false);
  const [consent, setConsent] = useState<PurchaseConsent>(NO_CONSENT);
  const [consentErr, setConsentErr] = useState(false);
  const [notReady, setNotReady] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!notReady) return;
    closeRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setNotReady(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [notReady]);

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
  // 고객이 이용권 카드를 눌러야 결제 요약이 보입니다(처음부터 결제가 골라져 있지 않게).
  const selected = salePlans.find((plan) => plan.planCode === picked) ?? null;
  const monthly = catalog?.plans.find((plan) => plan.planCode === "M1" && plan.saleEnabled)?.salePrice ?? catalog?.monthlyPrice ?? undefined;
  // 가격 인상 안내는 브라우저 날짜로 정합니다(서버 렌더와 첫 화면이 같도록 effect에서).
  const [today, setToday] = useState<Date | null>(null);
  useEffect(() => setToday(new Date()), []);
  const notice = today ? priceNotice(today, monthly) : null;

  if (loginFirst) {
    return (
      <CustomerSplit title="이용권 연장" step={1}>
        <p className="tm-note">이메일 인증 화면으로 이동하고 있어요.</p>
      </CustomerSplit>
    );
  }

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
        notice ? notice.point : PRICE_KEEP_POINT,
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
          <h2>기간을 고르세요</h2>
        </>
      )}
      <p className="tm-sub">VAT 포함 가격이에요. 이용권 하나로 PC 1대에서 써요.</p>
      {needsPc ? (
        <p className="tm-lock">{setupCard ? "가격은 미리 볼 수 있어요. 톡비서를 실행해 인증을 마치면 이 화면에서 바로 선택할 수 있습니다." : "가격은 미리 볼 수 있어요. 이메일 인증을 마치면 이 화면에서 바로 선택할 수 있습니다."}</p>
      ) : null}
      {error ? <p className="tm-err" role="alert">{error}</p> : null}
      {loading ? <p>이용권 가격을 불러오는 중입니다.</p> : null}
      {catalog ? (
        <>
          {(() => {
            const trial = trialView(trialStatus, catalog.trialDays, catalog.trialEnabled && !needsPc && pc !== "checking");
            if (trial.kind === "offer" && !catalog.trialEnabled) {
              return (
                <div className="tm-trialbox">
                  <div className="tm-trialtext">
                    <b>무료 체험</b>
                    <span className="tm-note" style={{ margin: 0 }}>현재 무료 체험은 제공되지 않습니다.</span>
                  </div>
                </div>
              );
            }
            return (
              <div className={`tm-trialbox on${trial.muted ? " muted" : ""}`} data-trial={trial.kind}>
                <span className="tm-trialico" aria-hidden="true"><Gift size={20} /></span>
                <div className="tm-trialtext">
                  <b>
                    {trial.title}
                    {trial.badge ? <span className="tm-trialbadge">{trial.badge}</span> : null}
                  </b>
                  <span className="tm-note" style={{ margin: 0 }}>{trial.note}</span>
                </div>
                {trial.action?.href === "/talkmanager/trial" ? (
                  <Link className="go tm-trialgo" href={trial.action.href}>
                    {trial.action.label}
                    <ArrowRight size={16} />
                  </Link>
                ) : trial.action ? (
                  <Link className="tm-triallink" href={trial.action.href}>{trial.action.label}</Link>
                ) : null}
              </div>
            );
          })()}
          <div className={salePlans.length === 1 ? "tm-plans one" : "tm-plans"}>
            {salePlans.map((plan) => {
              const main = (
                <>
                  <span className={isAutoRenew(plan) ? "tm-tag solid" : "tm-tag"}>
                    {isAutoRenew(plan) ? "매월 자동 결제" : plan.discountRate > 0 ? `${plan.discountRate}% 할인` : "기본"}
                  </span>
                  <span className="m">{plan.months}개월</span>
                  <span className="p">{won(plan.salePrice)}</span>
                  {plan.discountRate > 0 ? <s>{won(plan.listPrice)}</s> : <s style={{ visibility: "hidden" }}>-</s>}
                  <small>{planCardNote(plan)}</small>
                </>
              );
              // 인상 안내가 있는 1개월 칸은 왼쪽에 가격, 오른쪽에 유지 안내와 절약 금액을 둡니다.
              const side = notice && isAutoRenew(plan) ? notice : null;
              return (
                <button
                  key={plan.planCode}
                  type="button"
                  className={side ? "tm-plancard wide" : "tm-plancard"}
                  aria-pressed={selected?.planCode === plan.planCode}
                  onClick={() => {
                    // 같은 카드를 한 번 더 누르면 결제 요약을 접습니다.
                    setPicked((now) => (now === plan.planCode ? "" : plan.planCode));
                    setAgreeErr(false);
                    // 기간과 금액이 달라지므로 확인 칸도 다시 받습니다.
                    setConsent(NO_CONSENT);
                    setConsentErr(false);
                  }}
                >
                  {selected?.planCode === plan.planCode ? <span className="tm-plancheck" aria-hidden="true">✓ 선택됨</span> : null}
                  {side ? (
                    <>
                      <span className="tm-plan-main">{main}</span>
                      <span className="tm-plan-side">
                        <small className="tm-plan-keep">
                          {side.keepWhen}
                          <br />
                          {side.keepWhat}
                        </small>
                        <small className="tm-plan-next">{side.next}</small>
                        <span className="tm-plan-save">
                          {side.save}
                          <span>{side.saveMore}</span>
                        </span>
                      </span>
                    </>
                  ) : (
                    main
                  )}
                </button>
              );
            })}
          </div>
          {selected ? (
            <BillingBlock
              plan={selected}
              trialEndsOn={activeTrialEnd(trialStatus)}
              agree={agree}
              agreeErr={agreeErr}
              consent={consent}
              consentErr={consentErr}
              locked={needsPc || pc === "checking"}
              lockText={needsPc ? "PC 등록 후 선택할 수 있습니다" : "PC 등록 상태 확인 중"}
              onAgree={(next) => {
                setAgree(next);
                if (next) setAgreeErr(false);
              }}
              onConsent={(next) => {
                setConsent(next);
                if (consentDone(next)) setConsentErr(false);
              }}
              onPay={() => {
                const needAgree = isAutoRenew(selected) && !agree;
                const needConsent = !consentDone(consent);
                setAgreeErr(needAgree);
                setConsentErr(needConsent);
                if (needAgree || needConsent) return;
                setNotReady(true);
              }}
            />
          ) : salePlans.length ? (
            <p className="tm-note tm-pickhint">위 이용권을 누르면 결제 내용이 보여요.</p>
          ) : (
            <p className="tm-err">현재 판매 중인 이용권이 없습니다.</p>
          )}
        </>
      ) : null}
      {payment?.test ? <p className="tm-note">테스트 결제 환경입니다. 실제 금액은 청구되지 않습니다.</p> : null}
      {/* PC 등록을 마친 분은 이미 설치했으므로 큰 설치 칸 대신 받을 곳만 알려 준다. */}
      {pc === "active" ? (
        <p className="tm-note tm-setup-bottom">
          PC를 바꾸거나 다시 설치하시나요? <Link href="/talkmanager/me">내 이용권에서 설치 파일 받기</Link>
        </p>
      ) : null}
      {notReady ? createPortal(
        <div className="tm-c tm-modal-back" onClick={() => setNotReady(false)}>
          <div
            className="tm-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="tm-notready-title"
            onClick={(event) => event.stopPropagation()}
          >
            <h3 id="tm-notready-title">온라인 결제는 준비 중이에요</h3>
            <p>
              카드 등록과 결제는 곧 열려요. 지금 이용권이 필요하시면 아래로 알려 주세요. 확인 후 이용권을 바로 열어 드려요.
            </p>
            <ul>
              <li>전화 <a href={`tel:${COMPANY.phone.replace(/-/g, "")}`}>{COMPANY.phone}</a></li>
              <li>이메일 <a href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></li>
              <li>톡비서 하단의 <b>오류 신고 및 문의사항</b></li>
            </ul>
            <button ref={closeRef} type="button" className="go tm-wide" onClick={() => setNotReady(false)}>
              확인
            </button>
          </div>
        </div>,
        document.body,
      ) : null}
    </CustomerSplit>
  );
}
