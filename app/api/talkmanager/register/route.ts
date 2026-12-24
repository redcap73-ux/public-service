import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/register',
    limitKey: 'register',
    limit: 12,
    browserGuard: true,
    attachSession: true,
  });
}
