import { NextResponse } from 'next/server';
import { findLatestSetup, publicSetupInfo } from '@/lib/talkmanager-setup.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 이용권 화면에서 설치 파일 카드(버전·크기·올린 날)를 그릴 때 쓴다. */
export async function GET() {
  const file = await findLatestSetup();
  return NextResponse.json(
    { ok: true, data: file ? await publicSetupInfo(file) : { available: false } },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}
