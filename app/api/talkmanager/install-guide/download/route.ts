import { NextResponse } from 'next/server';
import { INSTALL_GUIDE_NAME } from '@/lib/talkmanager-install-guide';
import { readInstallGuide } from '@/lib/talkmanager-install-guide.server';
import { assertPublicRateLimit, clientIp } from '@/lib/talkmanager-rate-limit';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 설치 가이드 PDF를 내려준다. 로그인 없이 받을 수 있고, 같은 폴더의 다른 파일은 고를 수 없다. */
export async function GET(request: Request) {
  try {
    assertPublicRateLimit(`install-guide-download:${clientIp(request)}`, 60, 60 * 60 * 1000);
  } catch {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', message: '잠시 후 다시 받아 주세요.' },
      { status: 429 },
    );
  }
  const pdf = await readInstallGuide();
  if (!pdf) {
    return NextResponse.json(
      { ok: false, code: 'INSTALL_GUIDE_NOT_READY', message: '설치 가이드를 준비하고 있습니다.' },
      { status: 404 },
    );
  }
  return new Response(new Uint8Array(pdf), {
    headers: {
      'Content-Type': 'application/pdf',
      'Content-Length': String(pdf.length),
      'Content-Disposition': `attachment; filename="TalkManager_Install_Guide.pdf"; filename*=UTF-8''${encodeURIComponent(INSTALL_GUIDE_NAME)}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
