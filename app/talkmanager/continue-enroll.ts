import { TalkManagerApiError, tmGet, tmPost } from "./api";
import { clearEnrollCode, enrollErrorMessage } from "./enroll-session";

type Status = {
  userStatus?: string | null;
  deviceStatus?: string | null;
  hasSubscription?: boolean;
  subscriptionStatus?: string | null;
  isTrial?: boolean;
  trialEligible?: boolean;
};

export type ContinueResult = {
  next: "/talkmanager/plans" | "/talkmanager/me";
  message: string;
};

async function waitForDevice(): Promise<boolean> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const status = await tmGet<Status>("/api/talkmanager/status");
      if (status.deviceStatus === "active") return true;
    } catch {
      /* 프로그램이 등록을 마칠 때까지 확인합니다. */
    }
    await new Promise((resolve) => window.setTimeout(resolve, 750));
  }
  return false;
}

export async function continueEnrollment(enrollCode: string): Promise<ContinueResult> {
  if (enrollCode) {
    try {
      await tmPost("/api/talkmanager/enroll/complete", { enrollCode });
      clearEnrollCode();
    } catch (err) {
      const apiError = err instanceof TalkManagerApiError ? err : null;
      throw new TalkManagerApiError(
        apiError?.code ?? "INTERNAL_UNAVAILABLE",
        enrollErrorMessage(apiError?.code, apiError?.message ?? "PC 연결을 완료하지 못했습니다."),
      );
    }
  }

  await waitForDevice();
  let status: Status | null = null;
  try {
    status = await tmGet<Status>("/api/talkmanager/status");
  } catch {
    status = null;
  }

  if (status?.userStatus && status.userStatus !== "active") {
    return { next: "/talkmanager/me", message: "이용이 제한된 계정입니다. 관리자에게 문의해 주세요." };
  }
  if (status?.subscriptionStatus === "suspended") {
    return { next: "/talkmanager/me", message: "이용이 정지되었습니다. 관리자에게 문의해 주세요." };
  }
  if (status?.subscriptionStatus === "active" || status?.subscriptionStatus === "trialing") {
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
