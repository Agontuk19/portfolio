import type { Schemas } from "@/lib/api/load";

type Source = Schemas["PageViewInput"]["source_type"];
type Device = Schemas["PageViewInput"]["device"];

// A host counts together with everything under it. The first match decides.
const SOURCES: readonly (readonly [RegExp, Source])[] = [
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, "linkedin"],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, "facebook"],
  [/(^|\.)github\.com$/, "github"],
  [
    /(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|duckduckgo\.com|yahoo\.com|ecosia\.org|yandex\.[a-z]{2,3}(\.[a-z]{2})?|baidu\.com|search\.brave\.com)$/,
    "search",
  ],
  [
    /(^|\.)(instagram\.com|youtube\.com|youtu\.be|twitter\.com|x\.com|t\.co|reddit\.com|whatsapp\.com|t\.me|threads\.net|threads\.com|discord\.com|tiktok\.com)$/,
    "social",
  ],
];

/** Where a visit came from, in general terms. The address itself is never passed on. */
export function sourceOf(referrer: string, ownHost: string | null): Source {
  const host = URL.parse(referrer)?.hostname.toLowerCase();
  if (!host) return "direct";
  if (host === ownHost?.split(":")[0]?.toLowerCase()) return "internal";
  // Apps on Android name themselves instead of a website.
  if (referrer.startsWith("android-app://")) {
    if (host.includes("linkedin")) return "linkedin";
    if (host.includes("facebook")) return "facebook";
    if (host.includes("google")) return "search";
    return "other";
  }
  return SOURCES.find(([pattern]) => pattern.test(host))?.[1] ?? "other";
}

export function deviceOf(agent: string): Device {
  if (/iPad|Tablet|PlayBook|Silk|Android(?!.*Mobile)/i.test(agent)) return "tablet";
  return /Mobi|iPhone|iPod|Android/i.test(agent) ? "phone" : "computer";
}

/** Programs that say so themselves. Most others never run the script that reports a view. */
export function isBot(agent: string): boolean {
  return !agent || /bot|crawl|spider|slurp|headless|lighthouse|preview|monitor|scan/i.test(agent);
}
