export type CustomerAuthStatus = {
  userStatus?: string | null;
  deviceStatus?: string | null;
  hasSubscription?: boolean;
  subscriptionStatus?: string | null;
  isTrial?: boolean;
  trialEligible?: boolean;
};

export type ContinueResult = {
  next: "/talkmanager/plans" | "/talkmanager/me" | "/talkmanager/trial";
  message: string;
};

export function routeByStatus(status: CustomerAuthStatus | null): ContinueResult {
  if (status?.userStatus && status.userStatus !== "active") {
    return { next: "/talkmanager/me", message: "이용이 제한된 계정입니다. 관리자에게 문의해 주세요." };
  }
  if (status?.subscriptionStatus === "suspended") {
    return { next: "/talkmanager/me", message: "이용이 정지되었습니다. 관리자에게 문의해 주세요." };
  }
  if (status?.subscriptionStatus === "trialing" || (status?.isTrial && status.subscriptionStatus === "active")) {
    return { next: "/talkmanager/trial", message: "기존 무료 체험 이용권을 확인했습니다." };
  }
  if (status?.subscriptionStatus === "active") {
    return { next: "/talkmanager/me", message: "기존 이용권을 확인했습니다. 톡매니저에서 이어서 진행합니다." };
  }
  if (status?.subscriptionStatus === "expired") {
    return {
      next: "/talkmanager/plans",
      message: status.isTrial ? "무료 체험이 끝났습니다. 유료 이용권을 선택해 주세요." : "이용권이 만료되었습니다. 이용권을 다시 선택해 주세요.",
    };
  }
  return { next: "/talkmanager/plans", message: "이용권을 선택해 주세요." };
}
