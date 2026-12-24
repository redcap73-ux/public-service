"use client";

import { useEffect, useState } from "react";
import { tmGet, won } from "./api";
import { parsePlanCatalogPayload, type PlanCatalogView } from "@/lib/talkmanager-customer-view";

export default function PlansPreview() {
  const [catalog, setCatalog] = useState<PlanCatalogView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    tmGet<unknown>("/api/talkmanager/plans")
      .then((data) => {
        const parsed = parsePlanCatalogPayload(data);
        if (!parsed) {
          setError("가격을 불러오지 못했습니다");
          return;
        }
        setCatalog(parsed);
      })
      .catch((err: Error) => setError(err.message));
  }, []);

  const monthly = catalog?.plans.find((plan) => plan.planCode === "M1" && plan.saleEnabled)?.salePrice ?? catalog?.monthlyPrice ?? undefined;

  return (
    <div className="tm-price">
      <span>월 이용료</span>
      <b>{error ? "가격을 불러오지 못했습니다" : catalog ? won(monthly) : "가격을 불러오는 중"}</b>
      <span>
        {catalog?.trialEnabled ? `무료 체험 ${catalog.trialDays}일 · VAT 포함` : "VAT 포함"}
      </span>
    </div>
  );
}
