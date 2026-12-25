import { createReadStream } from 'node:fs';
import { Readable } from 'node:stream';
import { NextResponse } from 'next/server';
import { assertPublicRateLimit, clientIp } from '@/lib/talkmanager-rate-limit';
import { findLatestSetup } from '@/lib/talkmanager-setup.server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 설치 폴더에서 가장 최근 setup 파일을 내려준다. 새 파일을 올리면 다시 시작하지 않아도 바로 바뀐다. */
export async function GET(request: Request) {
  try {
    assertPublicRateLimit(`setup-download:${clientIp(request)}`, 30, 60 * 60 * 1000);
  } catch {
    return NextResponse.json(
      { ok: false, code: 'RATE_LIMITED', message: '잠시 후 다시 받아 주세요.' },
      { status: 429 },
    );
  }
  const file = await findLatestSetup();
  if (!file) {
    return NextResponse.json(
      { ok: false, code: 'SETUP_NOT_READY', message: '설치 파일을 준비하고 있습니다.' },
      { status: 404 },
    );
  }
  const stream = Readable.toWeb(createReadStream(file.fullPath)) as ReadableStream<Uint8Array>;
  const ascii = file.name.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '_');
  return new Response(stream, {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(file.size),
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
