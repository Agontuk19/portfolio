import { ApiError, apiCall } from "@/lib/api/client";
import { clientAddress, isSameOrigin } from "@/lib/auth/origin";
import { readSessionToken } from "@/lib/auth/session";
import { deviceOf, isBot, sourceOf } from "@/lib/visits";

const MAX_BODY_CHARACTERS = 4096;

type Report = Readonly<{ path: string; referrer: string }>;

function parse(body: string): Report | null {
  if (body.length > MAX_BODY_CHARACTERS) return null;
  try {
    const value: unknown = JSON.parse(body);
    if (typeof value !== "object" || value === null) return null;
    if (!("path" in value) || typeof value.path !== "string") return null;
    if (!("referrer" in value) || typeof value.referrer !== "string") return null;
    return { path: value.path, referrer: value.referrer };
  } catch {
    return null;
  }
}

/**
 * Counts a page view. The answer is always the same, because nobody waits for it. The owner's
 * own visits are not counted while they are signed in.
 */
export async function POST(request: Request): Promise<Response> {
  const done = new Response(null, { status: 204, headers: { "cache-control": "no-store" } });
  const agent = request.headers.get("user-agent") ?? "";
  if (!isSameOrigin(request.headers) || isBot(agent) || (await readSessionToken())) return done;
  const report = parse(await request.text());
  if (!report) return done;
  const country = request.headers.get("x-vercel-ip-country") ?? "";
  try {
    await apiCall("post", "/api/v1/page-views", {
      body: {
        path: report.path,
        source_type: sourceOf(report.referrer, request.headers.get("host")),
        device: deviceOf(agent),
        country: /^[A-Z]{2}$/.test(country) ? country : "XX",
      },
      headers: {
        "x-client-ip": clientAddress(request.headers),
        // Only tells apart people who share an address. The API hashes it for one day.
        "x-client-agent": agent.replace(/[^\x20-\x7e]/g, "").slice(0, 512),
      },
    });
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    console.error("A page view was not counted.", { status: error.status, code: error.code });
  }
  return done;
}
