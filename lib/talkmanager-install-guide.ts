/** 고객에게 내려 주는 설치 가이드. 설치 파일 폴더(/root/download)에 이 이름으로 올린 PDF 하나만 공개한다. */
export const INSTALL_GUIDE_NAME = '톡비서_설치가이드.pdf';

export const INSTALL_GUIDE_INFO_URL = '/api/talkmanager/install-guide';
export const INSTALL_GUIDE_DOWNLOAD_URL = '/api/talkmanager/install-guide/download';

/** 화면에 적는 쪽수와 '백신이 막을 때' 쪽. 쪽 구성이 바뀐 PDF를 올리면 함께 고친다. */
export const INSTALL_GUIDE_PAGES = 15;
export const INSTALL_GUIDE_VACCINE_PAGE = 12;

/** 폴더의 이름들 중 설치 가이드의 실제 이름. 맥에서 올려 한글이 풀어진 이름도 찾는다. 없으면 null. */
export function pickInstallGuide(names: string[]): string | null {
  return names.find((name) => name.normalize('NFC') === INSTALL_GUIDE_NAME) ?? null;
}

/** PDF가 아닌 파일이 같은 이름으로 올라온 경우를 거른다. */
export function isPdfBytes(bytes: Uint8Array): boolean {
  return new TextDecoder('latin1').decode(bytes.subarray(0, 5)) === '%PDF-';
}
