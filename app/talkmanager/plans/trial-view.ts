/**
 * 이용권 화면 위쪽 '무료 체험' 칸에 무엇을 보여 줄지 정한다.
 * 이미 체험 중이거나 끝난 분에게 [무료 체험 시작]이 보이지 않게, 서버 상태(/api/talkmanager/status)로 나눈다.
 */

export type TrialStatus = {
  hasSubscription?: boolean;
  subscriptionStatus?: string | null;
  isTrial?: boolean;
  trialEligible?: boolean;
  contractEndsOn?: string | null;
  remainingDays?: number | null;
};

export type TrialKind = "offer" | "using" | "ended" | "used" | "paid";

export type TrialView = {
  kind: TrialKind;
  title: string;
  badge?: string;
  note: string;
  /** offer: 무료 체험 시작, using: 내 이용권 보기 */
  action?: { label: string; href: string };
  /** 회색으로 낮춰 아래 유료 이용권으로 눈이 가게 한다. */
  muted: boolean;
};

const USING = new Set(["trialing", "active"]);

/** '2027-01-05' → '2027년 1월 5일'. 모르는 모양이면 빈 글자. */
export function koreanDate(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ""));
  if (!m) return "";
  return `${Number(m[1])}년 ${Number(m[2])}월 ${Number(m[3])}일`;
}

/**
 * status: 로그인돼 있을 때 받은 상태(로그인 전·확인 실패면 null).
 * canStart: 지금 [무료 체험 시작]을 눌러도 되는지(체험 제공 중 + PC 등록 완료).
 */
export function trialView(status: TrialStatus | null, trialDays: number, canStart: boolean): TrialView {
  const offer: TrialView = {
    kind: "offer",
    title: `무료 체험 ${trialDays}일`,
    note: "유료 이용권과 같은 기능, 카드 등록 없음",
    action: canStart ? { label: "무료 체험 시작", href: "/talkmanager/trial" } : undefined,
    muted: false,
  };
  if (!status) return offer;
  const state = String(status.subscriptionStatus ?? "");
  const until = koreanDate(status.contractEndsOn);
  if (status.isTrial && USING.has(state)) {
    const days = Number(status.remainingDays ?? 0);
    return {
      kind: "using",
      title: "무료 체험 중",
      badge: days > 0 ? `${days}일 남음` : "오늘까지",
      note: `${until ? `${until}까지 ` : ""}써 볼 수 있어요. 끝나기 전에 아래 이용권을 고르면 이어서 써요.`,
      action: { label: "내 이용권 보기", href: "/talkmanager/me" },
      muted: false,
    };
  }
  if (status.isTrial && status.hasSubscription) {
    return {
      kind: "ended",
      title: "무료 체험이 끝났어요",
      badge: "종료",
      note: `${until ? `${until}에 끝났어요. ` : ""}계속 쓰시려면 아래 이용권을 골라 주세요.`,
      muted: true,
    };
  }
  if (status.hasSubscription && !status.isTrial && USING.has(state)) {
    return { kind: "paid", title: "유료 이용권을 쓰고 있어요", note: "무료 체험 없이 지금 이용권으로 계속 쓰시면 돼요.", muted: true };
  }
  if (status.trialEligible === false) {
    return {
      kind: "used",
      title: "무료 체험을 이미 사용했어요",
      note: "무료 체험은 한 번만 쓸 수 있어요. 아래 이용권을 골라 주세요.",
      muted: true,
    };
  }
  return offer;
}
