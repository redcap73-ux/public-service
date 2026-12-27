import 'server-only';

const ALLOWED_PATHS = new Set([
  '/api/internal/talkmanager/auth/otp/request',
  '/api/internal/talkmanager/auth/otp/verify',
  '/api/internal/talkmanager/register',
  '/api/internal/talkmanager/register/check-email',
  '/api/internal/talkmanager/auth/session',
  '/api/internal/talkmanager/auth/logout',
  '/api/internal/talkmanager/enroll/start',
  '/api/internal/talkmanager/enroll/complete',
  '/api/internal/talkmanager/enroll/poll',
  '/api/internal/talkmanager/device/auth',
  '/api/internal/talkmanager/device/activate',
  '/api/internal/talkmanager/trial/eligibility',
  '/api/internal/talkmanager/trial/start',
  '/api/internal/talkmanager/status',
  '/api/internal/talkmanager/license/refresh',
  '/api/internal/talkmanager/plans',
  '/api/internal/talkmanager/me',
  '/api/internal/talkmanager/me/subscription',
  '/api/internal/talkmanager/me/devices',
  '/api/internal/talkmanager/me/devices/switch',
  '/api/internal/talkmanager/me/devices/remove',
  '/api/internal/talkmanager/me/payments',
  '/api/internal/talkmanager/payment/mode',
  '/api/internal/talkmanager/checkout/preview',
  '/api/internal/talkmanager/checkout/prepare',
  '/api/internal/talkmanager/checkout/mock',
  '/api/internal/talkmanager/checkout/requery',
  '/api/internal/talkmanager/error-report',
]);

function getInternalBaseUrl() {
  return (process.env.TALKMANAGER_INTERNAL_BASE_URL ?? 'http://100.65.181.94').replace(/\/$/, '');
}

function getServiceKey() {
  const key = process.env.TALKMANAGER_INTERNAL_API_KEY?.trim();
  if (!key) {
    throw new Error('TALKMANAGER_INTERNAL_API_KEY가 설정되지 않았습니다.');
  }
  return key;
}

export type TalkManagerInternalResult = {
  ok: boolean;
  status: number;
  body: Record<string, unknown>;
};

export async function callTalkManagerInternal(
  path: string,
  payload: Record<string, unknown>,
  options?: { retry?: boolean; timeoutMs?: number },
): Promise<TalkManagerInternalResult> {
  if (!ALLOWED_PATHS.has(path)) {
    throw new Error('허용되지 않은 내부 API 경로입니다.');
  }

  const url = `${getInternalBaseUrl()}${path}`;
  const attempt = async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options?.timeoutMs ?? 8000);
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-tm-service-key': getServiceKey(),
        },
        body: JSON.stringify(payload),
        cache: 'no-store',
        signal: controller.signal,
      });
      const body = (await response.json().catch(() => ({
        ok: false,
        code: 'INTERNAL_UNAVAILABLE',
        message: '일시적으로 요청을 처리할 수 없습니다.',
      }))) as Record<string, unknown>;
      return { ok: response.ok && body.ok === true, status: response.status, body };
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    return await attempt();
  } catch {
    if (options?.retry) {
      try {
        return await attempt();
      } catch {
        return {
          ok: false,
          status: 503,
          body: { ok: false, code: 'INTERNAL_UNAVAILABLE', message: '일시적으로 요청을 처리할 수 없습니다.' },
        };
      }
    }
    return {
      ok: false,
      status: 503,
      body: { ok: false, code: 'INTERNAL_UNAVAILABLE', message: '일시적으로 요청을 처리할 수 없습니다.' },
    };
  }
}
