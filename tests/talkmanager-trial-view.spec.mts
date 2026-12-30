import assert from 'node:assert/strict';
import test from 'node:test';
import { koreanDate, trialView } from '../app/talkmanager/plans/trial-view.ts';

test('로그인 전이나 체험할 수 있는 분은 지금처럼 무료 체험을 권한다', () => {
  const v = trialView(null, 7, false);
  assert.equal(v.kind, 'offer');
  assert.equal(v.title, '무료 체험 7일');
  assert.equal(v.action, undefined);                 // 로그인·PC 등록 전에는 버튼 없음
  const ok = trialView({ trialEligible: true, hasSubscription: false }, 7, true);
  assert.equal(ok.kind, 'offer');
  assert.deepEqual(ok.action, { label: '무료 체험 시작', href: '/talkmanager/trial' });
});

test('체험 중이면 남은 날과 끝나는 날, 내 이용권 보기를 보여 준다', () => {
  const v = trialView(
    { isTrial: true, hasSubscription: true, subscriptionStatus: 'trialing', contractEndsOn: '2027-01-05', remainingDays: 6, trialEligible: false },
    7,
    true,
  );
  assert.equal(v.kind, 'using');
  assert.equal(v.badge, '6일 남음');
  assert.match(v.note, /^2027년 1월 5일까지 써 볼 수 있어요/);
  assert.deepEqual(v.action, { label: '내 이용권 보기', href: '/talkmanager/me' });
  assert.equal(v.muted, false);
  assert.equal(trialView({ isTrial: true, hasSubscription: true, subscriptionStatus: 'active', remainingDays: 0 }, 7, true).badge, '오늘까지');
});

test('체험이 끝났으면 시작 버튼 없이 종료로 보여 준다', () => {
  const v = trialView({ isTrial: true, hasSubscription: true, subscriptionStatus: 'expired', contractEndsOn: '2026-12-29', trialEligible: false }, 7, true);
  assert.equal(v.kind, 'ended');
  assert.equal(v.badge, '종료');
  assert.match(v.note, /^2026년 12월 29일에 끝났어요/);
  assert.equal(v.action, undefined);
  assert.equal(v.muted, true);
});

test('이미 체험한 적이 있으면 이미 사용했다고 알린다', () => {
  const v = trialView({ hasSubscription: false, trialEligible: false }, 7, true);
  assert.equal(v.kind, 'used');
  assert.equal(v.action, undefined);
});

test('유료 이용권을 쓰는 분에게는 체험을 권하지 않는다', () => {
  const v = trialView({ isTrial: false, hasSubscription: true, subscriptionStatus: 'active', trialEligible: false }, 7, true);
  assert.equal(v.kind, 'paid');
  assert.equal(v.action, undefined);
});

test('날짜는 한국어로 바꾸고, 모르는 모양이면 비운다', () => {
  assert.equal(koreanDate('2027-01-05'), '2027년 1월 5일');
  assert.equal(koreanDate(null), '');
  assert.equal(koreanDate('soon'), '');
});
