/**
 * 이용권 화면의 결제 요약.
 * 1개월은 카드 등록 후 매월 자동 결제, 3·6·12개월은 한 번 결제로 보여 준다.
 * (결제는 아직 준비 중이라 화면 안내만 만든다.)
 */

export type BillingPlan = { months: number; salePrice: number; monthlyEquivalent: number };

export type BillingSummary = {
  auto: boolean;
  mode: string;
  rows: Array<{ label: string; value: string }>;
  note: string;
  cta: string;
};

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;

const pad = (n: number) => String(n).padStart(2, "0");

export function ymd(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 날짜에 개월 수를 더한다. 1/31 + 1개월처럼 없는 날은 그 달 마지막 날로 맞춘다. */
export function addMonths(date: Date, months: number): Date {
  const year = date.getFullYear();
  const month = date.getMonth() + months;
  const last = new Date(year, month + 1, 0).getDate();
  return new Date(year, month, Math.min(date.getDate(), last));
}

export function isAutoRenew(plan: Pick<BillingPlan, "months">): boolean {
  return plan.months === 1;
}

/** 카드에 붙는 작은 설명 */
export function planCardNote(plan: BillingPlan): string {
  return isAutoRenew(plan) ? "VAT 포함 · 언제든 해지" : `한 번 결제 · 월 ${won(plan.monthlyEquivalent)}`;
}

const korean = (date: Date) => `${date.getMonth() + 1}월 ${date.getDate()}일`;

/** 지금 체험 중이면 체험 종료일('2027-01-05'), 아니면 null. */
export function activeTrialEnd(
  status: { isTrial?: boolean; subscriptionStatus?: string | null; contractEndsOn?: string | null } | null,
): string | null {
  if (!status?.isTrial) return null;
  if (status.subscriptionStatus !== "trialing" && status.subscriptionStatus !== "active") return null;
  return status.contractEndsOn ?? null;
}

/** 체험 중이면 체험 종료일 다음 날부터, 아니면 오늘부터 이용 기간을 센다(서버 결제 처리와 같은 기준). */
export function billingSummary(plan: BillingPlan, today: Date, trialEndsOn: string | null = null): BillingSummary {
  const now = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trialEndsOn ?? "");
  const trialEnd = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  const afterTrial = trialEnd !== null && trialEnd >= now;
  const start = afterTrial ? new Date(trialEnd.getFullYear(), trialEnd.getMonth(), trialEnd.getDate() + 1) : now;
  const trialNote = afterTrial
    ? `무료 체험은 ${korean(trialEnd)}까지 그대로 쓰고, 이용권은 ${korean(start)}부터 시작돼요. `
    : "";
  const next = addMonths(start, plan.months);
  const end = new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
  // 다음 결제는 이용 기간 마지막 날이다(서버 periods.ts와 같은 기준).
  const period = `${ymd(start)} ~ ${ymd(end)}`;
  if (isAutoRenew(plan)) {
    return {
      auto: true,
      mode: "매월 자동 결제",
      rows: [
        { label: "오늘 결제", value: won(plan.salePrice) },
        { label: "이용 기간", value: period },
        { label: "다음 결제", value: `${ymd(end)} · ${won(plan.salePrice)} (자동)` },
        { label: "가격 유지", value: `해지 전까지 월 ${won(plan.salePrice)}` },
      ],
      note: `${trialNote}해지하지 않으면 매월 이용 기간이 끝나는 날 같은 금액이 결제돼요. 다음 결제일 전날까지 해지하면 더 결제되지 않아요. 해지해도 그 달 끝까지 쓸 수 있어요. 해지 후 다시 가입하면 그때 가격이 적용돼요.`,
      cta: `카드 등록하고 ${won(plan.salePrice)} 결제`,
    };
  }
  return {
    auto: false,
    mode: "한 번 결제",
    rows: [
      { label: "오늘 결제", value: won(plan.salePrice) },
      { label: "이용 기간", value: period },
      { label: "자동 결제", value: "없음 · 끝나기 14일 전에 연장 안내" },
    ],
    note: `${trialNote}기간이 끝나면 그대로 멈춰요. 그때 1개월 자동 결제로 바꿀 수도 있어요.`,
    cta: `${won(plan.salePrice)} 결제`,
  };
}
