// 톡비서 앱의 오류 신고를 관리자 서버로 넘기기 전 검사. 서버 전용 모듈 없이 순수 함수로 두어 테스트한다.

/** 캡처(JPEG 최대 3MB → base64 약 4MB)와 글을 담는 본문 한도. 관리자 서버 한도(4.6MB)보다 작게 둔다. */
export const ERROR_REPORT_MAX_BODY_BYTES = 4_500_000;
/** IP 한 곳에서 한 시간에 받을 수 있는 신고 수. 하루 제한은 없고, 같은 요청을 대량으로 보내는 경우만 막는다. */
export const ERROR_REPORT_HOURLY_LIMIT = 60;

const FORWARD_FIELDS = ['deviceId', 'deviceSecret', 'message', 'appVersion', 'osVersion', 'logbook', 'imageBase64'] as const;

export type ErrorReportCheck =
  | { ok: true; payload: Record<string, unknown> }
  | { ok: false; status: number; code: string; message: string };

/** 원문 본문을 읽어 크기·형식·PC 인증값을 확인하고, 넘길 칸만 골라 낸다. */
export function prepareErrorReport(raw: string, declaredLength: string | null): ErrorReportCheck {
  const declared = declaredLength == null ? NaN : Number(declaredLength);
  if ((Number.isFinite(declared) && declared > ERROR_REPORT_MAX_BODY_BYTES) || raw.length > ERROR_REPORT_MAX_BODY_BYTES) {
    return { ok: false, status: 413, code: 'PAYLOAD_TOO_LARGE', message: '화면 캡처가 너무 큽니다.' };
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return { ok: false, status: 400, code: 'INVALID_REQUEST', message: '요청 값이 올바르지 않습니다.' };
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST', message: '요청 값이 올바르지 않습니다.' };
  }
  const input = body as Record<string, unknown>;
  if (typeof input.deviceId !== 'string' || typeof input.deviceSecret !== 'string' || !input.deviceSecret) {
    return { ok: false, status: 401, code: 'UNAUTHORIZED', message: '등록된 PC에서만 오류 신고를 보낼 수 있습니다.' };
  }
  if (typeof input.message !== 'string' || !input.message.trim()) {
    return { ok: false, status: 400, code: 'INVALID_REQUEST', message: '오류 내용을 적어 주세요.' };
  }
  const payload: Record<string, unknown> = {};
  for (const key of FORWARD_FIELDS) {
    if (input[key] !== undefined) payload[key] = input[key];
  }
  return { ok: true, payload };
}
