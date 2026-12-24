import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  classifyTalkManagerApiFailure,
  entitlementFromCustomerSubscription,
  parseCheckoutPreviewPayload,
  parseCustomerSubscriptionPayload,
  parsePlanCatalogPayload,
  parseTrialEligibilityPayload,
  parseTrialStartPayload,
} from "../lib/talkmanager-customer-view.ts";

const actualTrialStart = {
  idempotent: false,
  planCode: "TRIAL",
  isTrial: true,
  startsOn: "2026-12-24",
  contractEndsOn: "2026-12-30",
  remainingDays: 7,
  subscriptionStatus: "trialing",
  licenseValidUntil: "2027-01-07",
  license: { licenseId: "L-TEST" },
};

describe("talkmanager customer view parsers", () => {
  it("accepts the actual WithGenieOn trial start payload", () => {
    const parsed = parseTrialStartPayload(actualTrialStart);
    assert.ok(parsed);
    assert.equal(parsed.startsOn, "2026-12-24");
    assert.equal(parsed.endsOn, "2026-12-30");
    assert.equal(parsed.status, "trialing");
    assert.equal(parsed.licenseIssued, true);
  });

  it("does not treat a missing subscription object as a successful entitlement", () => {
    assert.equal(parseTrialStartPayload({ ok: true }), null);
    assert.equal(parseTrialStartPayload({ subscription: undefined, remainingDays: 7 }), null);
    assert.equal(parseTrialStartPayload({ planCode: "TRIAL", startsOn: "2026-12-24" }), null);
  });

  it("keeps the pre-issue subscription lookup empty", () => {
    const parsed = parseCustomerSubscriptionPayload({ hasSubscription: false, subscription: null });
    assert.deepEqual(parsed, { hasSubscription: false, subscription: null });
    assert.equal(entitlementFromCustomerSubscription(parsed), null);
  });

  it("recovers an existing trial from the customer subscription payload", () => {
    const parsed = parseCustomerSubscriptionPayload({
      hasSubscription: true,
      subscription: {
        planCode: "TRIAL",
        isTrial: true,
        startsOn: "2026-12-24",
        contractEndsOn: "2026-12-30",
        remainingDays: 6,
        status: "trialing",
        contractAmount: 0,
        nextBillingOn: null,
        licenseStatus: "active",
        licenseValidUntil: "2027-01-07",
        refreshRequired: false,
      },
    });
    const entitlement = entitlementFromCustomerSubscription(parsed);
    assert.ok(entitlement);
    assert.equal(entitlement.isTrial, true);
    assert.equal(entitlement.startsOn, "2026-12-24");
    assert.equal(entitlement.endsOn, "2026-12-30");
  });

  it("rejects an existing subscription payload that is missing dates", () => {
    assert.equal(
      parseCustomerSubscriptionPayload({
        hasSubscription: true,
        subscription: { planCode: "TRIAL", status: "trialing" },
      }),
      null,
    );
  });

  it("parses eligibility before issue and duplicate-use reasons", () => {
    const ready = parseTrialEligibilityPayload({
      eligible: true,
      reasons: [],
      trialDays: 7,
      trialEnabled: true,
    });
    assert.equal(ready?.eligible, true);
    const used = parseTrialEligibilityPayload({
      eligible: false,
      reasons: ["USER_TRIAL_USED", "ACTIVE_SUBSCRIPTION_EXISTS"],
      trialDays: 7,
      trialEnabled: true,
    });
    assert.equal(used?.eligible, false);
    assert.deepEqual(used?.reasons, ["USER_TRIAL_USED", "ACTIVE_SUBSCRIPTION_EXISTS"]);
  });

  it("classifies session expiry, device registration, and internal API errors", () => {
    assert.equal(classifyTalkManagerApiFailure("UNAUTHORIZED"), "session");
    assert.equal(classifyTalkManagerApiFailure("DEVICE_NOT_REGISTERED"), "device");
    assert.equal(classifyTalkManagerApiFailure("INTERNAL_UNAVAILABLE"), "internal");
  });

  it("rejects incomplete catalog, checkout, and loading-shaped payloads", () => {
    assert.equal(parsePlanCatalogPayload({ trialDays: 7, trialEnabled: true }), null);
    assert.equal(parseCheckoutPreviewPayload({ quote: { months: 1 } }), null);
    assert.equal(parseCustomerSubscriptionPayload(null), null);
    assert.equal(parseTrialStartPayload(undefined), null);
  });
});
