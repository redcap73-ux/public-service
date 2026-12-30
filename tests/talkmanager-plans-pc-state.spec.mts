import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { needsPcSetup, pcStateFromFailure, planStep, sendToLoginFirst } from "../app/talkmanager/plans/pc-state.ts";

describe("talkmanager plans page PC state", () => {
  it("shows the steps that match the real state", () => {
    assert.equal(planStep("checking"), undefined);
    assert.equal(planStep("nologin"), 1);
    assert.equal(planStep("none"), 2);
    assert.equal(planStep("active"), 3);
    assert.equal(planStep("unknown"), 3);
  });

  it("asks for setup only before PC registration", () => {
    assert.equal(needsPcSetup("nologin"), true);
    assert.equal(needsPcSetup("none"), true);
    assert.equal(needsPcSetup("active"), false);
    assert.equal(needsPcSetup("unknown"), false);
    assert.equal(needsPcSetup("checking"), false);
  });

  it("tells a missing session apart from a missing PC", () => {
    assert.equal(pcStateFromFailure("session"), "nologin");
    assert.equal(pcStateFromFailure("device"), "none");
    assert.equal(pcStateFromFailure("other"), "unknown");
  });
});

describe("talkmanager plans page opened from the app", () => {
  it("reads from=app in the address", async () => {
    const { openedFromApp } = await import("../app/talkmanager/plans/pc-state.ts");
    assert.equal(openedFromApp("?from=app"), true);
    assert.equal(openedFromApp(""), false);
    assert.equal(openedFromApp("?from=web"), false);
  });

  it("hides the setup card for app users who only need to sign in", async () => {
    const { showSetupCard } = await import("../app/talkmanager/plans/pc-state.ts");
    assert.equal(showSetupCard("nologin", true), false);
    assert.equal(showSetupCard("nologin", false), true);
    assert.equal(showSetupCard("none", true), true);
    assert.equal(showSetupCard("none", false), true);
    assert.equal(showSetupCard("active", true), false);
    assert.equal(showSetupCard("checking", true), false);
  });
});

describe("talkmanager plans page payment notice", () => {
  it("treats a server without checkout as not ready", async () => {
    const { parsePaymentState } = await import("../app/talkmanager/plans/payment-state.ts");
    assert.deepEqual(parsePaymentState({ mode: "disabled", mockEnabled: false, checkoutAvailable: false }), { ready: false, test: false });
    assert.deepEqual(parsePaymentState(null), { ready: false, test: false });
    assert.deepEqual(parsePaymentState({ checkoutAvailable: "yes" }), { ready: false, test: false });
  });

  it("knows the test payment environment", async () => {
    const { parsePaymentState } = await import("../app/talkmanager/plans/payment-state.ts");
    assert.deepEqual(parsePaymentState({ mockEnabled: true, checkoutAvailable: true }), { ready: true, test: true });
    assert.deepEqual(parsePaymentState({ mockEnabled: false, checkoutAvailable: true }), { ready: true, test: false });
  });
  it("sends app renewals without a browser login straight to email sign-in", () => {
    assert.equal(sendToLoginFirst("nologin", true), true);
    assert.equal(sendToLoginFirst("nologin", false), false);
    assert.equal(sendToLoginFirst("active", true), false);
    assert.equal(sendToLoginFirst("none", true), false);
    assert.equal(sendToLoginFirst("checking", true), false);
    assert.equal(sendToLoginFirst("unknown", true), false);
  });
});
