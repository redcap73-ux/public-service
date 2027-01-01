import { GUIDE_NO_STORE, guideError, guideRequest } from '@/lib/talkmanager-guide-http.server';
import { currentGuide, guidePageImage } from '@/lib/talkmanager-guide.server';
import { pickGuideKind, pickGuidePage, pickGuideWidth } from '@/lib/talkmanager-guide';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** 톡비서 [사용 설명서](guide: 'start')·[상세 사용 설명서]: 요청한 한 쪽만 그림(JPEG)으로 보낸다. PDF 파일은 내보내지 않는다. */
export async function POST(request: Request) {
  const asked = await guideRequest(request, 'guide-page', 1500);
  if ('response' in asked) return asked.response;
  const { body } = asked;
  try {
    const guide = await currentGuide(pickGuideKind(body.guide));
    if (!guide) return guideError('GUIDE_NOT_READY', 404, '사용 설명서를 준비하고 있어요.');
    if (typeof body.version === 'string' && body.version && body.version !== guide.file.version) {
      return guideError('GUIDE_CHANGED', 409, '사용 설명서가 새로 바뀌었어요. 다시 열어 주세요.');
    }
    const page = pickGuidePage(body.page, guide.doc.numPages);
    if (page === null) return guideError('INVALID_REQUEST', 400, '없는 쪽이에요.');
    const image = await guidePageImage(guide, page, pickGuideWidth(body.width));
    return new Response(new Uint8Array(image), {
      headers: {
        ...GUIDE_NO_STORE,
        'Content-Type': 'image/jpeg',
        'Content-Length': String(image.length),
        'Content-Disposition': 'inline',
        'X-Guide-Version': guide.file.version,
        'X-Guide-Pages': String(guide.doc.numPages),
      },
    });
  } catch {
    return guideError('INTERNAL_UNAVAILABLE', 503, '이 쪽을 그리지 못했어요. 잠시 후 다시 열어 주세요.');
  }
}
