import { NextResponse } from 'next/server';
import { findInstallGuide } from '@/lib/talkmanager-install-guide.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 설치 가이드가 서버에 있는지만 알려 준다. 없으면 화면에서 버튼을 숨긴다. */
export async function GET() {
  return NextResponse.json(
    { ok: true, data: { available: (await findInstallGuide()) !== null } },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
