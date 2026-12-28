import assert from 'node:assert/strict';
import test from 'node:test';
import { formatOtpExpiry } from '../app/talkmanager/otp-expiry.ts';

test('UTC 만료 시각을 한국 시간으로 보여 준다', () => {
  assert.equal(formatOtpExpiry('2026-12-28T10:50:51.325Z'), '19:50');
});

test('한국 시간으로 날짜가 넘어가도 맞게 보여 준다', () => {
  assert.equal(formatOtpExpiry('2026-12-28T15:05:00.000Z'), '00:05');
});

test('값이 없거나 잘못되면 확인 중으로 보여 준다', () => {
  assert.equal(formatOtpExpiry(''), '확인 중');
  assert.equal(formatOtpExpiry(undefined), '확인 중');
  assert.equal(formatOtpExpiry('잘못된 값'), '확인 중');
});
