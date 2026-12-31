import 'server-only';

import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { callTalkManagerInternal } from './talkmanager-internal.server';
import { setupDir } from './talkmanager-setup.server';
import {
  fallbackOutline,
  flattenOutline,
  guideVersion,
  isGuideName,
  type GuideKind,
  type GuideOutlineItem,
} from './talkmanager-guide';

/**
 * 톡비서 [사용 설명서]: 설치 파일 폴더(/root/download)에 올린 PDF를 쪽 그림으로 보여 준다.
 * PDF 파일 자체는 내보내지 않고, 등록된 PC가 요청한 쪽만 그림으로 그려 보낸다.
 * 새 PDF를 올리면 서버를 다시 시작하지 않아도 다음 요청부터 새 파일을 쓴다.
 */

export type GuideFile = { name: string; fullPath: string; size: number; modifiedMs: number; version: string };

/** 폴더 안 '…사용설명서….pdf'(start는 '…처음따라하기….pdf') 중 가장 최근에 올린 파일. 없으면 null. */
export async function findLatestGuide(kind: GuideKind = 'manual', dir = setupDir()): Promise<GuideFile | null> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return null;
  }
  let latest: GuideFile | null = null;
  for (const name of names) {
    if (!isGuideName(name, kind)) continue;
    const fullPath = path.join(dir, name);
    try {
      const stat = await fs.stat(fullPath);
      if (!stat.isFile() || stat.size === 0) continue;
      if (!latest || stat.mtimeMs > latest.modifiedMs) {
        latest = { name, fullPath, size: stat.size, modifiedMs: stat.mtimeMs, version: guideVersion(name, stat.size, stat.mtimeMs) };
      }
    } catch {
      continue;
    }
  }
  return latest;
}

// ── PDF 열기 (같은 파일은 한 번만 연다) ──
type PdfDoc = {
  numPages: number;
  getOutline(): Promise<Array<{ title: string; dest: unknown; items?: unknown[] }> | null>;
  getDestination(id: string): Promise<unknown[] | null>;
  getPageIndex(ref: unknown): Promise<number>;
  getPage(n: number): Promise<PdfPage>;
  canvasFactory: { create(w: number, h: number): { canvas: GuideCanvas; context: CanvasRenderingContext2D } };
  destroy(): Promise<void>;
};
type PdfPage = {
  getViewport(o: { scale: number }): { width: number; height: number };
  render(o: Record<string, unknown>): { promise: Promise<void> };
  cleanup(): void;
};
type GuideCanvas = { width: number; height: number; encode(format: 'jpeg', quality: number): Promise<Buffer> };

type OpenGuide = { file: GuideFile; doc: PdfDoc; outline: GuideOutlineItem[] };

const openedGuides = new Map<GuideKind, { version: string; guide: Promise<OpenGuide> }>();

async function loadPdfjs() {
  return import('pdfjs-dist/legacy/build/pdf.mjs');
}

async function outlineOf(doc: PdfDoc): Promise<GuideOutlineItem[]> {
  type Raw = { title: string; page: number; items?: Raw[] };
  async function walk(items: Array<{ title: string; dest: unknown; items?: unknown[] }>): Promise<Raw[]> {
    const out: Raw[] = [];
    for (const item of items) {
      let page = 0;
      try {
        const dest = typeof item.dest === 'string' ? await doc.getDestination(item.dest) : (item.dest as unknown[] | null);
        if (Array.isArray(dest) && dest[0] != null) {
          page = typeof dest[0] === 'number' ? dest[0] + 1 : (await doc.getPageIndex(dest[0])) + 1;
        }
      } catch {
        page = 0;
      }
      const children = Array.isArray(item.items) ? await walk(item.items as typeof items) : [];
      out.push({ title: item.title, page, items: children });
    }
    return out;
  }
  try {
    const raw = await doc.getOutline();
    const flat = raw?.length ? flattenOutline(await walk(raw)) : [];
    return flat.length ? flat : fallbackOutline(doc.numPages);
  } catch {
    return fallbackOutline(doc.numPages);
  }
}

async function openGuide(file: GuideFile): Promise<OpenGuide> {
  const pdfjs = await loadPdfjs();
  const data = new Uint8Array(await fs.readFile(file.fullPath));
  const doc = (await pdfjs.getDocument({ data, isEvalSupported: false, verbosity: 0 }).promise) as unknown as PdfDoc;
  return { file, doc, outline: await outlineOf(doc) };
}

/** 지금 올라가 있는 설명서를 연다. 파일이 바뀌었으면 예전 것을 닫고 새로 연다. 없으면 null. */
export async function currentGuide(kind: GuideKind = 'manual'): Promise<OpenGuide | null> {
  const file = await findLatestGuide(kind);
  if (!file) return null;
  const previous = openedGuides.get(kind);
  if (previous?.version === file.version) return previous.guide;
  const next = { version: file.version, guide: openGuide(file) };
  openedGuides.set(kind, next);
  next.guide.catch(() => {
    if (openedGuides.get(kind) === next) openedGuides.delete(kind);
  });
  if (previous) {
    // 다른 설명서의 쪽 그림은 그대로 두고, 바뀐 설명서의 예전 그림만 버린다.
    for (const key of [...pageCache.keys()]) if (key.startsWith(`${previous.version}:`)) pageCache.delete(key);
    previous.guide.then((old) => old.doc.destroy()).catch(() => undefined);
  }
  return next.guide;
}

// ── 쪽 그림 (한 번 그린 쪽은 기억해 두었다가 다시 보낸다) ──
const PAGE_CACHE_MAX = 80;
const pageCache = new Map<string, Buffer>();
let renderQueue: Promise<unknown> = Promise.resolve();

function remember(key: string, image: Buffer) {
  pageCache.delete(key);
  pageCache.set(key, image);
  while (pageCache.size > PAGE_CACHE_MAX) {
    const oldest = pageCache.keys().next().value;
    if (oldest === undefined) break;
    pageCache.delete(oldest);
  }
}

async function drawPage(doc: PdfDoc, pageNo: number, width: number): Promise<Buffer> {
  const page = await doc.getPage(pageNo);
  try {
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const { canvas, context } = doc.canvasFactory.create(Math.round(viewport.width), Math.round(viewport.height));
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: context, canvas, viewport }).promise;
    return await canvas.encode('jpeg', 88);
  } finally {
    page.cleanup();
  }
}

/** 설명서 한 쪽을 JPEG 그림으로 돌려준다. 여러 요청이 와도 한 번에 한 쪽씩 그린다. */
export async function guidePageImage(guide: OpenGuide, pageNo: number, width: number): Promise<Buffer> {
  const key = `${guide.file.version}:${pageNo}:${width}`;
  const cached = pageCache.get(key);
  if (cached) {
    remember(key, cached);
    return cached;
  }
  const job = renderQueue.then(async () => {
    const again = pageCache.get(key);
    if (again) return again;
    const image = await drawPage(guide.doc, pageNo, width);
    remember(key, image);
    return image;
  });
  renderQueue = job.catch(() => undefined);
  return job;
}

// ── 등록된 PC인지 확인 (관리자 서버에 묻고 10분 동안 기억) ──
const DEVICE_OK_MS = 10 * 60 * 1000;
const deviceOk = new Map<string, number>();

export type GuideDeviceResult = { ok: true } | { ok: false; code: string; message: string; status: number };

export async function verifyGuideDevice(body: Record<string, unknown>, ip: string): Promise<GuideDeviceResult> {
  const deviceId = typeof body.deviceId === 'string' ? body.deviceId.trim() : '';
  const deviceSecret = typeof body.deviceSecret === 'string' ? body.deviceSecret : '';
  if (!deviceId || !deviceSecret || deviceId.length > 200 || deviceSecret.length > 500) {
    return { ok: false, code: 'UNAUTHORIZED', message: 'PC 인증을 마친 뒤 볼 수 있어요.', status: 401 };
  }
  const key = createHash('sha256').update(`${deviceId.toUpperCase()}\n${deviceSecret}`).digest('hex');
  const now = Date.now();
  const until = deviceOk.get(key);
  if (until && until > now) return { ok: true };
  const result = await callTalkManagerInternal(
    '/api/internal/talkmanager/status',
    { deviceId, deviceSecret, features: ['device_switch'], ip },
    { retry: true },
  );
  if (!result.ok) {
    deviceOk.delete(key);
    if (result.status >= 500 || !result.status) {
      return { ok: false, code: 'INTERNAL_UNAVAILABLE', message: '잠시 후 다시 열어 주세요.', status: 503 };
    }
    return { ok: false, code: 'UNAUTHORIZED', message: 'PC 인증을 마친 뒤 볼 수 있어요.', status: 401 };
  }
  if (deviceOk.size > 5000) deviceOk.clear();
  deviceOk.set(key, now + DEVICE_OK_MS);
  return { ok: true };
}

/** 검사용: 기억해 둔 것을 비운다. */
export function resetGuideCachesForTest() {
  deviceOk.clear();
  pageCache.clear();
  openedGuides.clear();
}
