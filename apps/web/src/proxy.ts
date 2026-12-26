import { type NextRequest, NextResponse } from "next/server";
import { contentSecurityPolicy, createNonce } from "@/lib/security/headers";

/** Gives every page a fresh nonce. Next.js reads the policy from the request and applies it. */
export function proxy(request: NextRequest): NextResponse {
  // eslint-disable-next-line no-restricted-properties -- build-time constant, not configuration
  const policy = contentSecurityPolicy(createNonce(), process.env.NODE_ENV === "development");
  const headers = new Headers(request.headers);
  headers.set("content-security-policy", policy);
  const response = NextResponse.next({ request: { headers } });
  response.headers.set("content-security-policy", policy);
  return response;
}

export const config = {
  matcher: [
    {
      // Images and build assets are not documents, so they need no policy.
      source: "/((?!_next/static|_next/image|media/|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
