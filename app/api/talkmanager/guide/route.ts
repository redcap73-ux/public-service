import { NextResponse } from 'next/server';
import { GUIDE_NO_STORE, guideError, guideRequest } from '@/lib/talkmanager-guide-http.server';
import { currentGuide } from '@/lib/talkmanager-guide.server';
import { GUIDE_WIDTHS, pickGuideKind } from '@/lib/talkmanager-guide';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 톡비서 [사용 설명서](guide: 'start')·[상세 사용 설명서]: 쪽수와 목차. 등록된 PC만 볼 수 있다. */
export async function POST(request: Request) {
  const asked = await guideRequest(request, 'guide-info', 120);
  if ('response' in asked) return asked.response;
  try {
    const kind = pickGuideKind(asked.body.guide);
    const guide = await currentGuide(kind);
    if (!guide) return guideError('GUIDE_NOT_READY', 404, '사용 설명서를 준비하고 있어요.');
    const first = await guide.doc.getPage(1);
    const size = first.getViewport({ scale: 1 });
    first.cleanup();
    return NextResponse.json(
      {
        ok: true,
        data: {
          guide: kind,
          version: guide.file.version,
          pages: guide.doc.numPages,
          ratio: Math.round((size.height / size.width) * 10000) / 10000,
          outline: guide.outline,
          widths: GUIDE_WIDTHS,
        },
      },
      { headers: GUIDE_NO_STORE },
    );
  } catch {
    return guideError('INTERNAL_UNAVAILABLE', 503, '사용 설명서를 열지 못했어요. 잠시 후 다시 열어 주세요.');
  }
}
