import { describe, expect, it } from "vitest";
import { isTrustedMutationOrigin } from "@/lib/request-origin";

describe("API mutation origin protection", () => {
  const host = "offertrust.example";

  it("accepts same-origin writes and read requests", () => {
    expect(isTrustedMutationOrigin("POST", new Headers({ host, origin: `https://${host}`, "sec-fetch-site": "same-origin" }))).toBe(true);
    expect(isTrustedMutationOrigin("GET", new Headers({ host, origin: "https://attacker.example", "sec-fetch-site": "cross-site" }))).toBe(true);
  });

  it("blocks writes from another origin, including sibling subdomains", () => {
    expect(isTrustedMutationOrigin("PATCH", new Headers({ host, origin: "https://attacker.example" }))).toBe(false);
    expect(isTrustedMutationOrigin("POST", new Headers({ host, origin: "https://other.offertrust.example", "sec-fetch-site": "same-site" }))).toBe(false);
    expect(isTrustedMutationOrigin("DELETE", new Headers({ host, "sec-fetch-site": "cross-site" }))).toBe(false);
  });

  it("rejects malformed origins and allows non-browser clients without origin metadata", () => {
    expect(isTrustedMutationOrigin("POST", new Headers({ host, origin: "null" }))).toBe(false);
    expect(isTrustedMutationOrigin("POST", new Headers({ host }))).toBe(true);
  });
});
