"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import CustomerNav from "../CustomerNav";
import { tmGet, won } from "../api";
import { parsePlanCatalogPayload, type PlanCatalogView } from "@/lib/talkmanager-customer-view";

type Catalog = PlanCatalogView;

export default function PlansPage() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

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

  return (
    <>
      <CustomerNav />
      <main className="tm-panel">
        <h2>이용권 선택</h2>
        <p className="tm-sub">무료 체험 또는 이용 기간을 선택합니다. 가격은 서버 설정 기준이며 VAT가 포함되어 있습니다. 이용권당 PC 1대입니다.</p>
        {error ? <p className="tm-err" role="alert">{error}</p> : null}
        {loading ? <p>이용권 가격을 불러오는 중입니다.</p> : null}
        {catalog ? (
          <div className="tm-plan">
            <div className="tm-card">
              <strong>무료 체험</strong>
              <dl>
                <dt>체험기간</dt><dd>{catalog.trialEnabled ? `${catalog.trialDays}일` : "현재 제공하지 않음"}</dd>
                <dt>이용 범위</dt><dd>유료 이용권과 같은 기능, PC 1대</dd>
              </dl>
              {catalog.trialEnabled ? (
                <p><Link href="/talkmanager/trial">무료 체험 시작</Link></p>
              ) : (
                <p className="tm-err">현재 무료 체험은 제공되지 않습니다.</p>
              )}
            </div>
            {catalog.plans.map((plan) => (
              <div className="tm-card" key={plan.planCode}>
                <strong>{plan.months}개월</strong>
                <dl>
                  <dt>정상가격</dt><dd>{won(plan.listPrice)}</dd>
                  <dt>할인율</dt><dd>{plan.discountRate}%</dd>
                  <dt>결제금액</dt><dd>{won(plan.salePrice)}</dd>
                  <dt>월 환산</dt><dd>{won(plan.monthlyEquivalent)}</dd>
                  <dt>결제 주기</dt><dd>{plan.months}개월</dd>
                </dl>
                {plan.saleEnabled ? (
                  <p><Link href={`/talkmanager/checkout?plan=${plan.planCode}`}>이 이용권 선택</Link></p>
                ) : (
                  <p className="tm-err">현재 판매하지 않습니다.</p>
                )}
              </div>
            ))}
          </div>
        ) : null}
        {catalog ? (
          <p className="tm-note">{catalog.trialEnabled ? `무료 체험 ${catalog.trialDays}일을 먼저 확인할 수 있습니다.` : "현재 무료 체험은 제공되지 않습니다."}</p>
        ) : null}
        <p className="tm-note">실제 PG 결제는 연결되어 있지 않습니다. 격리 테스트에서는 Mock 결제를 사용할 수 있습니다.</p>
      </main>
    </>
  );
}
