import { NextResponse } from 'next/server';
import { callTalkManagerInternal } from '@/lib/talkmanager-internal.server';
import { assertPublicRateLimit, clientIp } from '@/lib/talkmanager-rate-limit';
import { ERROR_REPORT_HOURLY_LIMIT, prepareErrorReport } from '@/lib/talkmanager-error-report';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function jsonError(code: string, status: number, message: string) {
  return NextResponse.json({ ok: false, code, message }, { status });
}

/** 톡비서 앱 → (여기) → 관리자 서버 내부 API. 다른 API의 8KB 한도 대신 캡처를 담을 수 있는 한도를 쓴다. */
export async function POST(request: Request) {
  try {
    assertPublicRateLimit(`error-report:${clientIp(request)}`, ERROR_REPORT_HOURLY_LIMIT, 60 * 60 * 1000);
  } catch {
    return jsonError('RATE_LIMITED', 429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
  }
  const raw = await request.text().catch(() => '');
  const checked = prepareErrorReport(raw, request.headers.get('content-length'));
  if (!checked.ok) return jsonError(checked.code, checked.status, checked.message);
  try {
    const result = await callTalkManagerInternal(
      '/api/internal/talkmanager/error-report',
      { ...checked.payload, ip: clientIp(request) },
      { timeoutMs: 30_000 },
    );
    if (!result.ok) {
      return jsonError(
        String(result.body.code ?? 'INTERNAL_UNAVAILABLE'),
        result.status || 503,
        String(result.body.message ?? '일시적으로 요청을 처리할 수 없습니다.'),
      );
    }
    const data = (result.body.data ?? {}) as Record<string, unknown>;
    return NextResponse.json({ ok: true, data: { reportId: data.reportId, receivedAt: data.receivedAt } });
  } catch {
    return jsonError('INTERNAL_UNAVAILABLE', 503, '일시적으로 요청을 처리할 수 없습니다.');
  }
}
