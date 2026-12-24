import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/me/subscription',
    limitKey: 'me-subscription',
    limit: 60,
    retry: true,
  });
}
