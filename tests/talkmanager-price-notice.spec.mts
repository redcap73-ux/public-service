import assert from 'node:assert/strict';
import test from 'node:test';
import { PRICE_CHANGE, PRICE_KEEP_POINT, priceNotice } from '../app/talkmanager/plans/price-notice.ts';

const CHANGE = { lastDay: '2027-03-31', newPrice: 13200 };

test('정해 둔 인상 안내는 2027년 3월 31일까지, 새 가격 13,200원이다', () => {
  assert.deepEqual(PRICE_CHANGE, CHANGE);
});

test('마감일 전에는 지금 가격 유지와 새 가격을 함께 알린다', () => {
  const n = priceNotice(new Date(2026, 11, 29), 9900, CHANGE);
  assert.ok(n);
  assert.equal(n.keep, '2027년 3월 31일까지 가입하면 이어서 쓰는 동안 계속 9,900원');
  assert.equal(n.next, '4월 1일부터 새로 가입하면 월 13,200원');
  assert.equal(n.point, '2027년 3월 31일까지 가입하면 계속 월 9,900원');
  assert.equal(n.keepWhen, '2027년 3월 31일까지 가입하면');
  assert.equal(n.keepWhat, '이어서 쓰는 동안 계속 9,900원');
  assert.equal(n.save, '지금 가입하면 매달 3,300원 아껴요');
  assert.equal(n.saveMore, '1년이면 39,600원 · 4월 가격보다 25% 저렴');
});

test('같은 해에는 왼쪽 안내 줄에서 연도를 뺀다', () => {
  assert.equal(priceNotice(new Date(2027, 1, 10), 9900, CHANGE)?.point, '3월 31일까지 가입하면 계속 월 9,900원');
});

test('마감일 당일까지 보이고 다음 날부터는 사라진다', () => {
  assert.ok(priceNotice(new Date(2027, 2, 31, 23, 59), 9900, CHANGE));
  assert.equal(priceNotice(new Date(2027, 3, 1, 0, 1), 9900, CHANGE), null);
});

test('서버 가격이 이미 새 가격이거나 가격을 모르면 안내하지 않는다', () => {
  assert.equal(priceNotice(new Date(2027, 0, 1), 13200, CHANGE), null);
  assert.equal(priceNotice(new Date(2027, 0, 1), undefined, CHANGE), null);
  assert.equal(priceNotice(new Date(2027, 0, 1), 9900, { lastDay: '잘못된 날', newPrice: 13200 }), null);
});

test('안내가 없을 때 왼쪽 줄은 가격 유지 안내다', () => {
  assert.equal(PRICE_KEEP_POINT, '해지 전까지 가입한 달의 가격 그대로');
});
