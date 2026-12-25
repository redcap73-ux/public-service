import 'server-only';

import { promises as fs } from 'node:fs';
import path from 'node:path';

/**
 * 톡매니저 설치 파일(setup) 위치.
 * 운영 서버에서는 SFTP로 /root/download 에 .exe 를 올리면 된다.
 * 다른 폴더를 쓰려면 TALKMANAGER_SETUP_DIR 환경 변수로 바꾼다.
 */
export const DEFAULT_SETUP_DIR = '/root/download';

export type SetupFile = {
  name: string;
  fullPath: string;
  size: number;
  modifiedAt: Date;
  version: string;
};

export function setupDir(): string {
  return process.env.TALKMANAGER_SETUP_DIR?.trim() || DEFAULT_SETUP_DIR;
}

/** 파일 이름에 1.2.0 같은 버전이 있으면 꺼낸다. 없으면 빈 글자. */
export function versionFromName(name: string): string {
  return /(\d+\.\d+\.\d+)/.exec(name)?.[1] ?? '';
}

/** 폴더 안 .exe 중 가장 최근에 올린 파일. 없거나 폴더를 못 읽으면 null. */
export async function findLatestSetup(dir = setupDir()): Promise<SetupFile | null> {
  let names: string[];
  try {
    names = await fs.readdir(dir);
  } catch {
    return null;
  }
  let latest: SetupFile | null = null;
  for (const name of names) {
    if (name.startsWith('.') || !name.toLowerCase().endsWith('.exe')) continue;
    const fullPath = path.join(dir, name);
    try {
      const stat = await fs.stat(fullPath);
      if (!stat.isFile() || stat.size === 0) continue;
      if (!latest || stat.mtimeMs > latest.modifiedAt.getTime()) {
        latest = { name, fullPath, size: stat.size, modifiedAt: stat.mtime, version: versionFromName(name) };
      }
    } catch {
      continue;
    }
  }
  return latest;
}

/** 화면에 보여 줄 정보. 서버 경로는 내보내지 않는다. */
export function publicSetupInfo(file: SetupFile) {
  return {
    available: true,
    fileName: file.name,
    size: file.size,
    version: file.version,
    uploadedAt: file.modifiedAt.toISOString(),
    downloadUrl: '/api/talkmanager/download',
  };
}
