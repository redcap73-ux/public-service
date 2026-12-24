"use client";

import { useEffect, useState } from "react";
import { tmGet, won } from "./api";

type Catalog = {
  monthlyPrice: number;
  trialDays: number;
  trialEnabled: boolean;
  plans: Array<{ planCode: string; salePrice: number; saleEnabled: boolean }>;
};

export default function PlansPreview() {
  const [catalog, setCatalog] = useState<Catalog | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    tmGet<Catalog>("/api/talkmanager/plans")
      .then(setCatalog)
      .catch((err: Error) => setError(err.message));
  }, []);

  const monthly = catalog?.plans.find((plan) => plan.planCode === "M1" && plan.saleEnabled)?.salePrice ?? catalog?.monthlyPrice;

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
