const KEY = "tm_enroll_code";

export function captureEnrollCode(): string {
  if (typeof window === "undefined") return "";
  const hash = window.location.hash.startsWith("#c=") ? window.location.hash.slice(3) : "";
  const saved = hash || window.sessionStorage.getItem(KEY) || "";
  if (saved) {
    window.sessionStorage.setItem(KEY, saved);
    if (hash) window.history.replaceState(null, "", window.location.pathname);
  }
  return saved;
}

export function clearEnrollCode(): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(KEY);
}

export function enrollErrorMessage(code: string | undefined, fallback: string): string {
  if (code === "ENROLL_EXPIRED") return "등록 시간이 지났습니다. 톡매니저에서 등록을 다시 시작해 주세요.";
  if (code === "DEVICE_LIMIT") return "다른 PC에 이용권이 등록되어 있습니다. PC 변경은 관리자 확인이 필요합니다.";
  if (code === "DEVICE_ALREADY_REGISTERED" || code === "CONFLICT") return "이 PC는 다른 사용자에게 등록되어 있습니다.";
  if (code === "FORBIDDEN") return "이용이 제한된 계정입니다. 관리자에게 문의해 주세요.";
  if (code === "UNAUTHORIZED") return "이메일 인증이 필요합니다.";
  return fallback;
}
