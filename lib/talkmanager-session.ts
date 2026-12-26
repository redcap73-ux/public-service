import 'server-only';

import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';

export const CUSTOMER_COOKIE = 'tm_customer_session';
export const CSRF_COOKIE = 'tm_csrf';
export const PROOF_COOKIE = 'tm_otp_proof';

const cookieSecure = process.env.NODE_ENV === 'production';

// 로그인 쿠키는 maxAge가 없는 브라우저 세션 쿠키다. 브라우저를 닫으면 사라지고,
// 열어 둔 채여도 서버 세션(WithGenieOn WEB_SESSION_TTL_MS, 1일)이 끝나면 다시 인증해야 한다.
export const CUSTOMER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: cookieSecure,
  sameSite: 'lax' as const,
  path: '/',
};

export const CSRF_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: cookieSecure,
  sameSite: 'lax' as const,
  path: '/',
};

export function readCookie(request: Request, name: string): string | null {
  const cookie = request.headers.get('cookie') ?? '';
  const parts = cookie.split(';').map((part) => part.trim());
  for (const part of parts) {
    if (part.startsWith(`${name}=`)) return decodeURIComponent(part.slice(name.length + 1));
  }
  return null;
}

export function newCsrfToken() {
  return randomBytes(24).toString('base64url');
}

export function allowedOrigins(): string[] {
  const configured = process.env.TALKMANAGER_PUBLIC_ORIGIN?.trim();
  return [
    configured,
    'https://pub.tngsvc.genieon.co.kr',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3002',
    'http://127.0.0.1:3002',
  ].filter((value): value is string => Boolean(value));
}

export function assertBrowserOrigin(request: Request) {
  const origin = request.headers.get('origin');
  const referer = request.headers.get('referer');
  const allowed = allowedOrigins();
  const matches = (value: string | null) =>
    Boolean(value && allowed.some((originValue) => value === originValue || value.startsWith(`${originValue}/`)));
  if (origin) {
    if (!matches(origin)) throw new Error('ORIGIN');
    return;
  }
  if (referer && !matches(referer)) throw new Error('ORIGIN');
}

export function assertCsrf(request: Request) {
  const cookie = readCookie(request, CSRF_COOKIE);
  const header = request.headers.get('x-tm-csrf');
  if (!cookie || !header || cookie !== header) throw new Error('CSRF');
}

export function applyProofCookie(response: NextResponse, proofToken: string) {
  response.cookies.set(PROOF_COOKIE, proofToken, {
    httpOnly: true,
    secure: cookieSecure,
    sameSite: 'lax',
    path: '/',
    maxAge: 10 * 60,
  });
}

/** 만료 시각(expiresAt)은 서버가 검사하므로 쿠키에는 넣지 않는다(브라우저 세션 쿠키). */
export function applyCustomerSession(response: NextResponse, sessionToken: string, _expiresAt?: string) {
  response.cookies.set(CUSTOMER_COOKIE, sessionToken, CUSTOMER_COOKIE_OPTIONS);
  response.cookies.set(CSRF_COOKIE, newCsrfToken(), CSRF_COOKIE_OPTIONS);
}

export function clearCustomerSession(response: NextResponse) {
  response.cookies.set(CUSTOMER_COOKIE, '', { ...CUSTOMER_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(CSRF_COOKIE, '', { ...CSRF_COOKIE_OPTIONS, maxAge: 0 });
}
