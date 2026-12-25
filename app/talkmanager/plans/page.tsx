"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerSplit from "../CustomerSplit";
import { tmGet, won } from "../api";
import { parsePlanCatalogPayload, type PlanCatalogView } from "@/lib/talkmanager-customer-view";

type Catalog = PlanCatalogView;

export default function PlansPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [picked, setPicked] = useState("");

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
      step={3}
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
      <h2>기간을 고르세요</h2>
      <p className="tm-sub">가격은 서버 설정 기준이며 VAT가 포함되어 있습니다. 이용권당 PC 1대입니다.</p>
      {error ? <p className="tm-err" role="alert">{error}</p> : null}
      {loading ? <p>이용권 가격을 불러오는 중입니다.</p> : null}
      {catalog ? (
        <>
          <div className="tm-trialbox">
            <div>
              <b>{catalog.trialEnabled ? `무료 체험 ${catalog.trialDays}일` : "무료 체험"}</b>
              <span className="tm-note" style={{ margin: 0 }}>
                {catalog.trialEnabled ? "유료 이용권과 같은 기능, 카드 등록 없음" : "현재 무료 체험은 제공되지 않습니다."}
              </span>
            </div>
            {catalog.trialEnabled ? <Link href="/talkmanager/trial">체험 시작</Link> : null}
          </div>
          <div className="tm-plans">
            {catalog.plans.map((plan) => (
              <button
                key={plan.planCode}
                type="button"
                className="tm-plancard"
                aria-pressed={selected?.planCode === plan.planCode}
                disabled={!plan.saleEnabled}
                onClick={() => setPicked(plan.planCode)}
              >
                <span className={plan.discountRate > 0 ? "tm-tag solid" : "tm-tag"}>
                  {!plan.saleEnabled ? "판매 중지" : plan.discountRate > 0 ? `${plan.discountRate}% 할인` : "기본"}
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
              <Link className="go tm-wide" href={`/talkmanager/checkout?plan=${selected.planCode}`}>
                {selected.months}개월 이용권 선택 · {won(selected.salePrice)}
              </Link>
            </>
          ) : (
            <p className="tm-err">현재 판매 중인 이용권이 없습니다.</p>
          )}
        </>
      ) : null}
      <p className="tm-note">실제 PG 결제는 연결되어 있지 않습니다. 격리 테스트에서는 Mock 결제를 사용할 수 있습니다.</p>
    </CustomerSplit>
  );
}
