/**
 * Whether a request that changes something came from this site's own pages. Browsers always
 * send `Origin` with such requests and do not let another site choose it.
 */
export function isSameOrigin(headers: Headers): boolean {
  const origin = URL.parse(headers.get("origin") ?? "");
  const host = headers.get("x-forwarded-host") ?? headers.get("host");
  return origin !== null && host !== null && origin.host === host;
}

/** The visitor's address. Vercel overwrites the header, so a visitor cannot choose it. */
export function clientAddress(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
}
