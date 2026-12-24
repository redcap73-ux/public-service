import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/status',
    limitKey: 'status',
    limit: 60,
    retry: true,
  });
}

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/status',
    limitKey: 'status',
    limit: 60,
    browserGuard: true,
    allowDeviceAuth: true,
  });
}
