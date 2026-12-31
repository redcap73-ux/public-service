import 'server-only';

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { isPdfBytes, pickInstallGuide } from './talkmanager-install-guide';
import { setupDir } from './talkmanager-setup.server';

/** 설치 가이드 PDF의 위치. 없거나 폴더를 못 읽으면 null. 바로가기(심볼릭 링크)는 따라가지 않는다. */
export async function findInstallGuide(dir = setupDir()): Promise<string | null> {
  try {
    const name = pickInstallGuide(await fs.readdir(dir));
    if (!name) return null;
    const fullPath = path.join(dir, name);
    const stat = await fs.lstat(fullPath);
    return stat.isFile() && stat.size > 0 ? fullPath : null;
  } catch {
    return null;
  }
}

/** 설치 가이드 PDF 내용. 없거나 PDF가 아니면 null. */
export async function readInstallGuide(dir = setupDir()): Promise<Buffer | null> {
  const fullPath = await findInstallGuide(dir);
  if (!fullPath) return null;
  try {
    const bytes = await fs.readFile(fullPath);
    return isPdfBytes(bytes) ? bytes : null;
  } catch {
    return null;
  }
}
