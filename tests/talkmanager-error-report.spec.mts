import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ERROR_REPORT_MAX_BODY_BYTES, prepareErrorReport } from "../lib/talkmanager-error-report.ts";

const base = { deviceId: "A".repeat(64), deviceSecret: "secret", message: "사진이 안 가요" };

describe("talkmanager error report forwarding", () => {
  it("forwards only the known fields of a device-authenticated report", () => {
    const checked = prepareErrorReport(JSON.stringify({ ...base, appVersion: "1.2.1", sessionToken: "x", ip: "9.9.9.9" }), null);
    assert.equal(checked.ok, true);
    if (checked.ok) {
      assert.deepEqual(Object.keys(checked.payload).sort(), ["appVersion", "deviceId", "deviceSecret", "message"]);
    }
  });

  it("rejects oversized bodies before parsing", () => {
    const tooBig = prepareErrorReport("{}", String(ERROR_REPORT_MAX_BODY_BYTES + 1));
    assert.equal(tooBig.ok, false);
    if (!tooBig.ok) assert.equal(tooBig.status, 413);
    const longRaw = prepareErrorReport("x".repeat(ERROR_REPORT_MAX_BODY_BYTES + 1), null);
    assert.equal(longRaw.ok, false);
  });

  it("requires device credentials and a message", () => {
    const noDevice = prepareErrorReport(JSON.stringify({ message: "m" }), null);
    assert.equal(!noDevice.ok && noDevice.status, 401);
    const noMessage = prepareErrorReport(JSON.stringify({ ...base, message: "  " }), null);
    assert.equal(!noMessage.ok && noMessage.status, 400);
    const broken = prepareErrorReport("not json", null);
    assert.equal(!broken.ok && broken.status, 400);
  });
});
