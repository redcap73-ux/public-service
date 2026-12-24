import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/me/payments',
    limitKey: 'me-payments',
    limit: 60,
    retry: true,
  });
}
