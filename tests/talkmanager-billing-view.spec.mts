import assert from 'node:assert/strict';
import test from 'node:test';
import { activeTrialEnd, addMonths, billingSummary, planCardNote, ymd } from '../app/talkmanager/plans/billing-view.ts';

const M1 = { months: 1, salePrice: 9900, monthlyEquivalent: 9900 };
const M12 = { months: 12, salePrice: 106900, monthlyEquivalent: 8908 };

test('1개월은 매월 자동 결제로 보이고 다음 결제일이 이용 기간 마지막 날이다', () => {
  const sum = billingSummary(M1, new Date(2027, 0, 5));
  assert.equal(sum.auto, true);
  assert.equal(sum.cta, '카드 등록하고 9,900원 결제');
  assert.deepEqual(sum.rows.map((row) => row.value), ['9,900원', '2027-01-05 ~ 2027-02-04', '2027-02-04 · 9,900원 (자동)', '해지 전까지 월 9,900원']);
  assert.match(sum.note, /해지 후 다시 가입하면 그때 가격이 적용돼요/);
});

test('12개월은 한 번 결제이고 자동 결제가 없다', () => {
  const sum = billingSummary(M12, new Date(2027, 0, 5));
  assert.equal(sum.auto, false);
  assert.equal(sum.cta, '106,900원 결제');
  assert.equal(sum.rows[1].value, '2027-01-05 ~ 2028-01-04');
  assert.match(sum.rows[2].value, /^없음/);
});

test('체험 중이면 체험 종료 다음 날부터 이용 기간과 다음 결제일을 센다', () => {
  const today = new Date(2026, 11, 31);
  const month = billingSummary(M1, today, '2027-01-05');
  assert.deepEqual(month.rows.slice(0, 3).map((row) => row.value), ['9,900원', '2027-01-06 ~ 2027-02-05', '2027-02-05 · 9,900원 (자동)']);
  assert.match(month.note, /1월 5일까지 그대로 쓰고, 이용권은 1월 6일부터.*매월 이용 기간이 끝나는 날 같은 금액이 결제돼요. 다음 결제일 전날까지 해지하면/);
  const year = billingSummary(M12, today, '2027-01-05');
  assert.equal(year.rows[1].value, '2027-01-06 ~ 2028-01-05');
  assert.match(year.note, /이용권은 1월 6일부터/);
});

test('체험 마지막 날에는 내일부터, 체험이 끝났으면 오늘부터 센다', () => {
  const today = new Date(2026, 11, 31);
  assert.equal(billingSummary(M1, today, '2026-12-31').rows[1].value, '2027-01-01 ~ 2027-01-31');
  const over = billingSummary(M1, today, '2026-12-30');
  assert.equal(over.rows[1].value, '2026-12-31 ~ 2027-01-30');
  assert.doesNotMatch(over.note, /무료 체험/);
});

test('체험 중일 때만 체험 종료일을 쓴다', () => {
  const end = '2027-01-05';
  assert.equal(activeTrialEnd({ isTrial: true, subscriptionStatus: 'trialing', contractEndsOn: end }), end);
  assert.equal(activeTrialEnd({ isTrial: true, subscriptionStatus: 'expired', contractEndsOn: end }), null);
  assert.equal(activeTrialEnd({ isTrial: false, subscriptionStatus: 'active', contractEndsOn: end }), null);
  assert.equal(activeTrialEnd(null), null);
});

test('없는 날짜는 그 달 마지막 날로 맞춘다', () => {
  assert.equal(ymd(addMonths(new Date(2027, 0, 31), 1)), '2027-02-28');
});

test('카드 설명은 1개월만 자동 결제다', () => {
  assert.equal(planCardNote(M1), 'VAT 포함 · 언제든 해지');
  assert.equal(planCardNote(M12), '한 번 결제 · 월 8,908원');
});
