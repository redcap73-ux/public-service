import 'server-only';

import { NextResponse } from 'next/server';
import { readPublicJson } from './talkmanager-http.server';
import { assertPublicRateLimit, clientIp } from './talkmanager-rate-limit';
import { verifyGuideDevice } from './talkmanager-guide.server';

/** 설명서 응답은 어디에도 저장하지 않게 한다. */
export const GUIDE_NO_STORE = {
  'Cache-Control': 'no-store, no-cache, private, max-age=0',
  Pragma: 'no-cache',
  'X-Content-Type-Options': 'nosniff',
} as const;

export function guideError(code: string, status: number, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status, headers: GUIDE_NO_STORE });
}

/** 요청 횟수 확인 → 본문 읽기 → 등록된 PC인지 확인. 문제가 있으면 바로 돌려줄 응답을 준다. */
export async function guideRequest(
  request: Request,
  limitKey: string,
  limit: number,
): Promise<{ body: Record<string, unknown> } | { response: NextResponse }> {
  const ip = clientIp(request);
  try {
    assertPublicRateLimit(`${limitKey}:${ip}`, limit, 60 * 60 * 1000);
  } catch {
    return { response: guideError('RATE_LIMITED', 429, '요청이 너무 많습니다. 잠시 후 다시 열어 주세요.') };
  }
  let body: Record<string, unknown>;
  try {
    body = await readPublicJson(request);
  } catch {
    return { response: guideError('INVALID_REQUEST', 400, '요청 값이 올바르지 않습니다.') };
  }
  try {
    const device = await verifyGuideDevice(body, ip);
    if (!device.ok) return { response: guideError(device.code, device.status, device.message) };
  } catch {
    return { response: guideError('INTERNAL_UNAVAILABLE', 503, '잠시 후 다시 열어 주세요.') };
  }
  return { body };
}
