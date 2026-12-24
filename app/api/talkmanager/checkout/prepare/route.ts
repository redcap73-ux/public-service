import { proxyTalkManager } from '@/lib/talkmanager-http.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

export async function POST(request: Request) {
  return proxyTalkManager({
    request,
    path: '/api/internal/talkmanager/checkout/prepare',
    limitKey: 'checkout-prepare',
    limit: 20,
    browserGuard: true,
  });
}
