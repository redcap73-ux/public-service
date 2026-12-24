import 'server-only';

import { NextResponse } from 'next/server';
import { callTalkManagerInternal } from './talkmanager-internal.server';
import { assertPublicRateLimit, clientIp } from './talkmanager-rate-limit';
import {
  applyCustomerSession,
  assertBrowserOrigin,
  assertCsrf,
  clearCustomerSession,
  CUSTOMER_COOKIE,
  PROOF_COOKIE,
  applyProofCookie,
  readCookie,
} from './talkmanager-session';

function jsonError(code: string, status: number, message = '요청을 처리할 수 없습니다.') {
  return NextResponse.json({ ok: false, code, message }, { status });
}

export async function readPublicJson(request: Request): Promise<Record<string, unknown>> {
  const body = (await request.json().catch(() => null)) as unknown;
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new Error('INVALID_REQUEST');
  }
  if (JSON.stringify(body).length > 8192) throw new Error('INVALID_REQUEST');
  return body as Record<string, unknown>;
}

function hasDeviceCredentials(body: Record<string, unknown>) {
  return typeof body.deviceId === 'string' && typeof body.deviceSecret === 'string' && body.deviceSecret.length > 0;
}

export async function proxyTalkManager(input: {
  request: Request;
  path: string;
  limitKey: string;
  limit: number;
  browserGuard?: boolean;
  attachSession?: boolean;
  clearSession?: boolean;
  retry?: boolean;
  extra?: Record<string, unknown>;
  allowDeviceAuth?: boolean;
}) {
  try {
    assertPublicRateLimit(`${input.limitKey}:${clientIp(input.request)}`, input.limit, 60 * 60 * 1000);
    const body = input.request.method === 'GET' ? {} : await readPublicJson(input.request);
    const deviceAuth = Boolean(input.allowDeviceAuth && hasDeviceCredentials(body));
    if (input.browserGuard && !deviceAuth) {
      assertBrowserOrigin(input.request);
      assertCsrf(input.request);
    }
    const sessionToken = readCookie(input.request, CUSTOMER_COOKIE);
    const proofToken = typeof body.proofToken === 'string' ? body.proofToken : readCookie(input.request, PROOF_COOKIE);
    const result = await callTalkManagerInternal(
      input.path,
      { ...body, ...input.extra, sessionToken, proofToken, ip: clientIp(input.request) },
      { retry: input.retry },
    );
    const data = (result.body.data ?? {}) as Record<string, unknown>;
    const publicData = { ...data };
    delete publicData.sessionToken;
    delete publicData.proofToken;
    if (!result.ok) {
      return NextResponse.json(
        {
          ok: false,
          code: result.body.code ?? 'INTERNAL_UNAVAILABLE',
          message: result.body.message ?? '일시적으로 요청을 처리할 수 없습니다.',
        },
        { status: result.status || 503 },
      );
    }
    const response = NextResponse.json({
      ok: true,
      data: publicData,
    });
    if (typeof data.proofToken === 'string') {
      applyProofCookie(response, data.proofToken);
    }
    if (input.attachSession && typeof data.sessionToken === 'string') {
      applyCustomerSession(
        response,
        data.sessionToken,
        typeof data.sessionExpiresAt === 'string'
          ? data.sessionExpiresAt
          : typeof data.expiresAt === 'string'
            ? data.expiresAt
            : undefined,
      );
    }
    if (input.clearSession) clearCustomerSession(response);
    return response;
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (message === 'INVALID_REQUEST') return jsonError('INVALID_REQUEST', 400, '요청 값이 올바르지 않습니다.');
    if (message === 'ORIGIN' || message === 'CSRF') return jsonError('FORBIDDEN', 403, '요청을 처리할 수 없습니다.');
    if (message === 'RATE_LIMITED' || (error as { code?: string }).code === 'RATE_LIMITED') {
      return jsonError('RATE_LIMITED', 429, '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.');
    }
    return jsonError('INTERNAL_UNAVAILABLE', 503, '일시적으로 요청을 처리할 수 없습니다.');
  }
}
