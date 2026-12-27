import assert from 'node:assert/strict';
import test from 'node:test';
import { deviceRows, inUseDevice, shortDeviceId } from '../app/talkmanager/me/devices-view.ts';

const OFFICE = 'TM-V1-AAAA-BBBB-CCCC-DDDD-EEEE-A1B2';
const LAPTOP = 'TM-V1-1111-2222-3333-4444-5555-C3D4';

const devices = [
  { id: 'office', inUse: false, displayDeviceId: OFFICE, status: 'active', lastSeenAt: '2027-01-10T01:00:00Z', appVersion: '1.2.3' },
  { id: 'laptop', inUse: true, displayDeviceId: LAPTOP, status: 'active', lastSeenAt: '2027-01-09T01:00:00Z', appVersion: '1.3.0' },
  { id: 'old', inUse: false, displayDeviceId: 'TM-V1-9999-9999-9999-9999-9999-9999', status: 'released', lastSeenAt: null, appVersion: null },
];

test('등록된 PC는 해제된 PC를 빼고 사용 중인 PC를 맨 위에 둔다', () => {
  const rows = deviceRows(devices, true);
  assert.deepEqual(rows.map((row) => row.id), ['laptop', 'office']);
  assert.equal(inUseDevice(rows)?.id, 'laptop');
});

test('사용 중인 PC는 바꾸기·빼기 버튼이 없고 다른 PC는 둘 다 있다', () => {
  const [laptop, office] = deviceRows(devices, true);
  assert.equal(laptop.canSwitch, false);
  assert.equal(laptop.canRemove, false);
  assert.equal(office.canSwitch, true);
  assert.equal(office.canRemove, true);
});

test('이용권이 없으면 바꾸기 버튼을 보여 주지 않는다', () => {
  const rows = deviceRows(devices.map((row) => ({ ...row, inUse: false })), false);
  assert.equal(rows.every((row) => !row.canSwitch), true);
  assert.equal(inUseDevice(rows), null);
});

test('예전 서버 응답처럼 id가 없으면 목록에 넣지 않는다', () => {
  assert.deepEqual(deviceRows([{ displayDeviceId: OFFICE, status: 'active', lastSeenAt: null, appVersion: null }], true), []);
  assert.deepEqual(deviceRows(null, true), []);
});

test('긴 PC 인증번호는 앞뒤만 남긴다', () => {
  assert.equal(shortDeviceId(OFFICE), 'TM-V1-AAAA-…-A1B2');
  assert.equal(shortDeviceId('TM-1'), 'TM-1');
});
