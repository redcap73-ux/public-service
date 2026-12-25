import { TalkManagerApiError, tmGet, tmPost } from "./api";
import { clearEnrollCode, enrollErrorMessage } from "./enroll-session";
import { routeByStatus, type ContinueResult, type CustomerAuthStatus } from "./after-auth-route";

export type { ContinueResult };

export async function routeAfterAuth(): Promise<ContinueResult> {
  let status: CustomerAuthStatus | null = null;
  try {
    status = await tmGet<CustomerAuthStatus>("/api/talkmanager/status");
  } catch {
    status = null;
  }
  return routeByStatus(status);
}

async function waitForDevice(): Promise<boolean> {
  for (let attempt = 0; attempt < 40; attempt += 1) {
    try {
      const status = await tmGet<CustomerAuthStatus>("/api/talkmanager/status");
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
  return routeAfterAuth();
}
