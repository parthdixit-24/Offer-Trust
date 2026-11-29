import { describe, expect, it } from "vitest";
import { canPublishFraudCase } from "@/lib/registry-policy";

describe("public trust registry publication", () => {
  it("requires a current confirmed case and a confirming investigation decision", () => {
    expect(canPublishFraudCase({ status: "SUBMITTED", decisions: [] })).toBe(false);
    expect(canPublishFraudCase({ status: "UNDER_REVIEW", decisions: [{ outcome: "CONFIRMED_FRAUD" }] })).toBe(false);
    expect(canPublishFraudCase({ status: "CONFIRMED_FRAUD", decisions: [{ outcome: "RESOLVED_NO_VIOLATION" }] })).toBe(false);
    expect(canPublishFraudCase({ status: "CONFIRMED_FRAUD", decisions: [{ outcome: "CONFIRMED_FRAUD" }] })).toBe(true);
  });
});
