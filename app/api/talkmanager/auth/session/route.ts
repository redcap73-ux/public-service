import { proxyTalkManager } from '@/lib/talkmanager-http.server';
import { NextResponse } from 'next/server';
import { CUSTOMER_COOKIE, newCsrfToken, CSRF_COOKIE, CSRF_COOKIE_OPTIONS, readCookie } from '@/lib/talkmanager-session';
import { callTalkManagerInternal } from '@/lib/talkmanager-internal.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  const sessionToken = readCookie(request, CUSTOMER_COOKIE);
  if (!sessionToken) {
    const response = NextResponse.json({ ok: true, data: { authenticated: false } });
    if (!readCookie(request, CSRF_COOKIE)) {
      response.cookies.set(CSRF_COOKIE, newCsrfToken(), CSRF_COOKIE_OPTIONS);
    }
    return response;
  }
  const result = await callTalkManagerInternal(
    '/api/internal/talkmanager/auth/session',
    { sessionToken },
    { retry: true },
  );
  if (!result.ok) {
    return NextResponse.json({ ok: true, data: { authenticated: false } });
  }
  return NextResponse.json({ ok: true, data: result.body.data ?? { authenticated: false } });
}

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/auth/session',
    limitKey: 'session',
    limit: 40,
    browserGuard: true,
    attachSession: true,
  });
}
