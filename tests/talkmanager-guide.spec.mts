import assert from 'node:assert/strict';
import test from 'node:test';
import {
  fallbackOutline,
  flattenOutline,
  guideVersion,
  isGuideName,
  pickGuideKind,
  pickGuidePage,
  pickGuideWidth,
} from '../lib/talkmanager-guide.ts';

test('이름에 사용설명서가 들어간 PDF만 설명서로 본다', () => {
  assert.equal(isGuideName('6.톡비서_사용설명서 v.1.0.pdf'), true);
  assert.equal(isGuideName('톡비서 사용 설명서.PDF'), true);
  assert.equal(isGuideName('6.톡비서_사용설명서 v.1.0.pdf'.normalize('NFD')), true); // 맥에서 올린 이름
  assert.equal(isGuideName('1. 톡비서_설치가이드(1.2.8).pdf'), false);
  assert.equal(isGuideName('TalkManager_Setup_1.3.1.exe'), false);
  assert.equal(isGuideName('사용설명서.pdf.exe'), false);
  assert.equal(isGuideName('.사용설명서.pdf'), false);
});

test('처음 따라하기는 이름에 처음따라하기가 들어간 PDF만 쓰고, 서로 섞이지 않는다', () => {
  assert.equal(isGuideName('톡비서_처음따라하기.pdf', 'start'), true);
  assert.equal(isGuideName('톡비서_처음따라하기 v.1.4.pdf', 'start'), true);
  assert.equal(isGuideName('톡비서_처음따라하기.pdf'.normalize('NFD'), 'start'), true);
  assert.equal(isGuideName('톡비서_처음따라하기.pdf'), false);
  assert.equal(isGuideName('6.톡비서_사용설명서 v.1.1.pdf', 'start'), false);
  assert.equal(isGuideName('1.톡비서_처음시작하기.pdf', 'start'), false);
});

test('종류를 보내지 않는 예전 톡비서에는 사용 설명서를 준다', () => {
  assert.equal(pickGuideKind('start'), 'start');
  assert.equal(pickGuideKind(undefined), 'manual');
  assert.equal(pickGuideKind('../etc'), 'manual');
});

test('쪽 그림 폭은 800~1800 사이, 200 단위로 맞춘다', () => {
  assert.equal(pickGuideWidth(undefined), 1200);
  assert.equal(pickGuideWidth('abc'), 1200);
  assert.equal(pickGuideWidth(100), 800);
  assert.equal(pickGuideWidth(1001), 1200);
  assert.equal(pickGuideWidth(1200), 1200);
  assert.equal(pickGuideWidth(9999), 1800);
});

test('쪽 번호는 1~마지막 쪽 정수만 받는다', () => {
  assert.equal(pickGuidePage(1, 23), 1);
  assert.equal(pickGuidePage(23, 23), 23);
  assert.equal(pickGuidePage(0, 23), null);
  assert.equal(pickGuidePage(24, 23), null);
  assert.equal(pickGuidePage(2.5, 23), null);
  assert.equal(pickGuidePage('3', 23), 3);
});

test('파일이 바뀌면 버전 표시도 바뀐다', () => {
  const a = guideVersion('a.pdf', 100, 1000);
  assert.match(a, /^[0-9a-f]{16}$/);
  assert.equal(guideVersion('a.pdf', 100, 1000), a);
  assert.notEqual(guideVersion('a.pdf', 101, 1000), a);
  assert.notEqual(guideVersion('a.pdf', 100, 2000), a);
});

test('책갈피를 층과 쪽이 있는 목록으로 펴고, 쪽을 모르는 것은 뺀다', () => {
  const flat = flattenOutline([
    { title: '표지', page: 1 },
    { title: '1부 화면 알아보기', page: 2, items: [{ title: '  메인 화면\n한눈에 보기 ', page: 2 }, { title: '깨진 책갈피', page: 0 }] },
  ]);
  assert.deepEqual(flat, [
    { title: '표지', page: 1, level: 1 },
    { title: '1부 화면 알아보기', page: 2, level: 1 },
    { title: '메인 화면 한눈에 보기', page: 2, level: 2 },
  ]);
  assert.deepEqual(fallbackOutline(2), [
    { title: '1쪽', page: 1, level: 1 },
    { title: '2쪽', page: 2, level: 1 },
  ]);
});
