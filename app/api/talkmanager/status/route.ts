import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function GET(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/status',
    limitKey: 'status',
    limit: 120,
    retry: true,
  });
}

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/status',
    limitKey: 'status',
    limit: 120,
    browserGuard: true,
    allowDeviceAuth: true,
  });
}
