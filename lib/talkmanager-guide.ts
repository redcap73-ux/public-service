/**
 * 톡비서 [사용 설명서] 보기: 서버 폴더의 PDF를 쪽 그림으로 보여 줄 때 쓰는 계산들.
 * (파일·네트워크를 쓰지 않아 검사에서 바로 불러 쓸 수 있다.)
 */

/** manual: '사용설명서' PDF([상세 사용 설명서]), start: '처음따라하기' PDF([사용 설명서]). */
export type GuideKind = 'manual' | 'start';

const GUIDE_WORDS: Record<GuideKind, string> = { manual: '사용설명서', start: '처음따라하기' };

/** 요청의 guide 값. 값이 없는 예전 톡비서에는 '사용설명서' PDF를 준다. */
export function pickGuideKind(asked: unknown): GuideKind {
  return asked === 'start' ? 'start' : 'manual';
}

/** 설치 파일 폴더에 같이 올린 PDF 중, 이름에 '사용설명서'(start는 '처음따라하기')가 들어간 것만 본다. */
export function isGuideName(name: string, kind: GuideKind = 'manual'): boolean {
  const n = name.normalize('NFC');
  if (n.startsWith('.') || !n.toLowerCase().endsWith('.pdf')) return false;
  return n.replace(/\s+/g, '').includes(GUIDE_WORDS[kind]);
}

/** 쪽 그림 폭: 너무 작거나 크지 않게, 같은 그림을 다시 쓰도록 200px 단위로 맞춘다. */
export const GUIDE_WIDTHS = { min: 800, max: 1800, step: 200, standard: 1200 } as const;

export function pickGuideWidth(asked: unknown): number {
  const n = typeof asked === 'number' ? asked : Number(asked);
  if (!Number.isFinite(n) || n <= 0) return GUIDE_WIDTHS.standard;
  const stepped = Math.ceil(n / GUIDE_WIDTHS.step) * GUIDE_WIDTHS.step;
  return Math.min(GUIDE_WIDTHS.max, Math.max(GUIDE_WIDTHS.min, stepped));
}

/** 올린 파일이 바뀌었는지 알아보는 짧은 표시(이름·크기·수정 시각). */
export function guideVersion(name: string, size: number, modifiedMs: number): string {
  const text = `${name.normalize('NFC')}|${size}|${Math.floor(modifiedMs)}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x5bd1e995) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

/** 1 ~ 마지막 쪽 사이의 정수만 받는다. */
export function pickGuidePage(asked: unknown, pages: number): number | null {
  const n = typeof asked === 'number' ? asked : Number(asked);
  if (!Number.isInteger(n) || n < 1 || n > pages) return null;
  return n;
}

export type GuideOutlineItem = { title: string; page: number; level: number };

type RawOutline = { title: string; page: number; items?: RawOutline[] };

/** PDF 책갈피(여러 층)를 [제목, 쪽, 층] 목록으로 편다. 쪽을 못 찾은 항목과 빈 제목은 뺀다. */
export function flattenOutline(items: RawOutline[], level = 1, out: GuideOutlineItem[] = []): GuideOutlineItem[] {
  for (const item of items) {
    const title = String(item.title ?? '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (title && Number.isInteger(item.page) && item.page >= 1) out.push({ title, page: item.page, level: Math.min(level, 3) });
    if (item.items?.length && level < 3) flattenOutline(item.items, level + 1, out);
  }
  return out;
}

/** 책갈피가 없으면 '1쪽, 2쪽 …'으로 목차를 만든다. */
export function fallbackOutline(pages: number): GuideOutlineItem[] {
  return Array.from({ length: pages }, (_, i) => ({ title: `${i + 1}쪽`, page: i + 1, level: 1 }));
}
