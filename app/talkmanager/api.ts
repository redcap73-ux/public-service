function readCookie(name: string): string {
  if (typeof document === "undefined") return "";
  const parts = document.cookie.split(";").map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) return decodeURIComponent(part.slice(name.length + 1));
  }
  return "";
}

export class TalkManagerApiError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export async function ensureCsrf(): Promise<void> {
  await fetch("/api/talkmanager/auth/session", { credentials: "include", cache: "no-store" });
}

export async function tmGet<T>(path: string): Promise<T> {
  const response = await fetch(path, { credentials: "include", cache: "no-store" });
  const body = (await response.json().catch(() => null)) as { ok?: boolean; data?: T; code?: string; message?: string } | null;
  if (!response.ok || !body?.ok) {
    throw new TalkManagerApiError(body?.code ?? "INTERNAL_UNAVAILABLE", body?.message ?? "일시적으로 요청을 처리할 수 없습니다.");
  }
  if (body.data == null || typeof body.data !== "object") {
    throw new TalkManagerApiError("INTERNAL_UNAVAILABLE", "이용권 정보를 확인하지 못했습니다.");
  }
  return body.data as T;
}

export async function tmPost<T>(path: string, payload: Record<string, unknown> = {}): Promise<T> {
  await ensureCsrf();
  const response = await fetch(path, {
    method: "POST",
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      "x-tm-csrf": readCookie("tm_csrf"),
    },
    body: JSON.stringify(payload),
  });
  const body = (await response.json().catch(() => null)) as { ok?: boolean; data?: T; code?: string; message?: string } | null;
  if (!response.ok || !body?.ok) {
    throw new TalkManagerApiError(body?.code ?? "INTERNAL_UNAVAILABLE", body?.message ?? "일시적으로 요청을 처리할 수 없습니다.");
  }
  if (body.data == null || typeof body.data !== "object") {
    throw new TalkManagerApiError("INTERNAL_UNAVAILABLE", "이용권 정보를 확인하지 못했습니다.");
  }
  return body.data as T;
}

export function won(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "금액 확인 중";
  return `${value.toLocaleString("ko-KR")}원`;
}
