import 'server-only';

import { randomBytes } from 'crypto';
import { NextResponse } from 'next/server';

export const CUSTOMER_COOKIE = 'tm_customer_session';
export const CSRF_COOKIE = 'tm_csrf';
export const PROOF_COOKIE = 'tm_otp_proof';

const cookieSecure = process.env.NODE_ENV === 'production';

export const CUSTOMER_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: cookieSecure,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 14 * 24 * 60 * 60,
};

export const CSRF_COOKIE_OPTIONS = {
  httpOnly: false,
  secure: cookieSecure,
  sameSite: 'lax' as const,
  path: '/',
  maxAge: 14 * 24 * 60 * 60,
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

export function applyCustomerSession(response: NextResponse, sessionToken: string, expiresAt?: string) {
  const maxAge = expiresAt
    ? Math.max(60, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000))
    : CUSTOMER_COOKIE_OPTIONS.maxAge;
  response.cookies.set(CUSTOMER_COOKIE, sessionToken, { ...CUSTOMER_COOKIE_OPTIONS, maxAge });
  response.cookies.set(CSRF_COOKIE, newCsrfToken(), { ...CSRF_COOKIE_OPTIONS, maxAge });
}

export function clearCustomerSession(response: NextResponse) {
  response.cookies.set(CUSTOMER_COOKIE, '', { ...CUSTOMER_COOKIE_OPTIONS, maxAge: 0 });
  response.cookies.set(CSRF_COOKIE, '', { ...CSRF_COOKIE_OPTIONS, maxAge: 0 });
}
