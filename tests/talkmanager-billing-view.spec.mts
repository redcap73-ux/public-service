import assert from 'node:assert/strict';
import test from 'node:test';
import { addMonths, billingSummary, planCardNote, ymd } from '../app/talkmanager/plans/billing-view.ts';

const M1 = { months: 1, salePrice: 9900, monthlyEquivalent: 9900 };
const M12 = { months: 12, salePrice: 106900, monthlyEquivalent: 8908 };

test('1개월은 매월 자동 결제로 보이고 다음 결제일이 한 달 뒤다', () => {
  const sum = billingSummary(M1, new Date(2027, 0, 5));
  assert.equal(sum.auto, true);
  assert.equal(sum.cta, '카드 등록하고 9,900원 결제');
  assert.deepEqual(sum.rows.map((row) => row.value), ['9,900원', '2027-01-05 ~ 2027-02-04', '2027-02-05 · 9,900원 (자동)', '해지 전까지 월 9,900원']);
  assert.match(sum.note, /해지 후 다시 가입하면 그때 가격이 적용돼요/);
});

test('12개월은 한 번 결제이고 자동 결제가 없다', () => {
  const sum = billingSummary(M12, new Date(2027, 0, 5));
  assert.equal(sum.auto, false);
  assert.equal(sum.cta, '106,900원 결제');
  assert.equal(sum.rows[1].value, '2027-01-05 ~ 2028-01-04');
  assert.match(sum.rows[2].value, /^없음/);
});

test('없는 날짜는 그 달 마지막 날로 맞춘다', () => {
  assert.equal(ymd(addMonths(new Date(2027, 0, 31), 1)), '2027-02-28');
});

test('카드 설명은 1개월만 자동 결제다', () => {
  assert.equal(planCardNote(M1), 'VAT 포함 · 언제든 해지');
  assert.equal(planCardNote(M12), '한 번 결제 · 월 8,908원');
});
