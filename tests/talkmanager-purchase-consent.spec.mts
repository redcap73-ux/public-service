import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { REFUND, TERMS } from "../app/talkmanager/legal.ts";
import { CONSENT_ACCOUNT, CONSENT_REFUND, NO_CONSENT, consentDone } from "../app/talkmanager/purchase-consent.ts";

const read = (path: string) => readFileSync(new URL(`../app/talkmanager/${path}`, import.meta.url), "utf8");

test("두 칸을 모두 체크해야 결제로 넘어간다", () => {
  assert.equal(consentDone(NO_CONSENT), false);
  assert.equal(consentDone({ account: true, refund: false }), false);
  assert.equal(consentDone({ account: false, refund: true }), false);
  assert.equal(consentDone({ account: true, refund: true }), true);
});

test("확인 문구에 비공식, 계정 제한, 환불정책이 있다", () => {
  assert.match(CONSENT_ACCOUNT, /공식 서비스가 아니며.*계정 이용이 제한될 수 있음/);
  assert.match(CONSENT_REFUND, /환불정책/);
  assert.match(read("page.tsx"), /공식 서비스가 아닙니다\. .*계정 이용이 제한될 수 있습니다/);
});

test("두 결제 화면 모두 확인하기 전에는 다음으로 넘어가지 않는다", () => {
  for (const page of ["plans/page.tsx", "checkout/page.tsx"]) {
    const source = read(page);
    assert.match(source, /<PurchaseConsentBox/);
    assert.match(source, /!consentDone\(consent\)/);
  }
});

test("이용약관은 계정 제한을 알리고 이용정책 위반을 금지행위로 두지 않는다", () => {
  const text = JSON.stringify(TERMS);
  assert.match(text, /계정 이용이 일시적 또는 영구적으로 제한될 수 있으며/);
  assert.doesNotMatch(text, /이용정책을 위반하는 행위|운영정책을 준수하여야/);
});

test("환불정책 조항 번호가 이어지고 계정 제한은 위약금 없이 환불한다", () => {
  const numbers = REFUND.sections.flatMap((s) => s.title.match(/^제(\d+)조/)?.[1] ?? []).map(Number);
  assert.deepEqual(numbers, numbers.map((_, i) => i + 1));
  const article = JSON.stringify(REFUND.sections.find((s) => s.title.includes("카카오톡 이용 제한")));
  assert.match(article, /위약금 없이 환불/);
  assert.match(article, /연속하여 7일 이상/);
});
