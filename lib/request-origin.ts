const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

export function isTrustedMutationOrigin(
  method: string,
  requestHeaders: Headers
): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;

  const fetchSite = requestHeaders.get("sec-fetch-site");
  if (fetchSite === "cross-site") return false;

  const origin = requestHeaders.get("origin");
  const host = requestHeaders.get("host");
  if (origin) {
    if (!host) return false;
    try {
      const parsed = new URL(origin);
      return (parsed.protocol === "https:" || parsed.protocol === "http:") &&
        parsed.host.toLowerCase() === host.toLowerCase();
    } catch {
      return false;
    }
  }

  // Non-browser clients may omit both headers. A browser declaring a
  // different site must supply a matching Origin to perform a write.
  return fetchSite !== "same-site";
}
