import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/auth/otp/verify',
    limitKey: 'otp-verify',
    limit: 40,
    browserGuard: true,
    attachSession: true,
  });
}
