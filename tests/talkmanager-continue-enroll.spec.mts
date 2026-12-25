import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { routeByStatus } from "../app/talkmanager/after-auth-route.ts";

describe("talkmanager route after registration", () => {
  it("sends an existing trial user to the trial confirmation screen", () => {
    const result = routeByStatus({
      userStatus: "active",
      subscriptionStatus: "trialing",
      isTrial: true,
    });
    assert.equal(result.next, "/talkmanager/trial");
    assert.equal(result.message, "기존 무료 체험 이용권을 확인했습니다.");
  });

  it("keeps a paid subscription on the account page", () => {
    const result = routeByStatus({
      userStatus: "active",
      subscriptionStatus: "active",
      isTrial: false,
    });
    assert.equal(result.next, "/talkmanager/me");
  });

  it("sends a user without a subscription to plan selection", () => {
    const result = routeByStatus({
      userStatus: "active",
      subscriptionStatus: null,
      isTrial: false,
    });
    assert.equal(result.next, "/talkmanager/plans");
  });

  it("sends an expired trial to plan selection", () => {
    const result = routeByStatus({
      userStatus: "active",
      subscriptionStatus: "expired",
      isTrial: true,
    });
    assert.equal(result.next, "/talkmanager/plans");
  });
});
