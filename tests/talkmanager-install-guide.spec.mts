import assert from 'node:assert/strict';
import test from 'node:test';
import { INSTALL_GUIDE_NAME, isPdfBytes, pickInstallGuide } from '../lib/talkmanager-install-guide.ts';
import { isGuideName } from '../lib/talkmanager-guide.ts';

test('정해진 이름의 설치 가이드 하나만 고른다', () => {
  const others = [
    'TalkManager_Setup.exe',
    '6.톡비서_사용설명서 v.1.1.pdf',
    '1. 톡비서_설치가이드(1.3.7).pdf',
    '톡비서_설치가이드(1.3.7)_공개용2.pdf',
    '톡비서_설치가이드.pdf.exe',
    '.톡비서_설치가이드.pdf',
  ];
  assert.equal(pickInstallGuide(others), null);
  assert.equal(pickInstallGuide([]), null);
  assert.equal(pickInstallGuide([...others, INSTALL_GUIDE_NAME]), INSTALL_GUIDE_NAME);
});

test('맥에서 올려 한글이 풀어진 이름은 폴더에 있는 그대로 돌려준다', () => {
  const nfd = INSTALL_GUIDE_NAME.normalize('NFD');
  assert.notEqual(nfd, INSTALL_GUIDE_NAME);
  assert.equal(pickInstallGuide([nfd]), nfd);
});

test('설치 가이드는 톡비서 안의 사용 설명서로 잡히지 않는다', () => {
  assert.equal(isGuideName(INSTALL_GUIDE_NAME), false);
});

test('PDF가 아닌 내용은 거른다', () => {
  const bytes = (text: string) => new TextEncoder().encode(text);
  assert.equal(isPdfBytes(bytes('%PDF-1.4\n')), true);
  assert.equal(isPdfBytes(bytes('MZ\u0000')), false);
  assert.equal(isPdfBytes(bytes('')), false);
});
