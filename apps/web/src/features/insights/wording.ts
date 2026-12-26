import type { Schemas } from "@/lib/api/load";

const SOURCES: Readonly<Record<string, string>> = {
  direct: "Direct or unknown",
  search: "Search engines",
  linkedin: "LinkedIn",
  facebook: "Facebook",
  github: "GitHub",
  social: "Other social media",
  other: "Other websites",
};
const DEVICES: Readonly<Record<string, string>> = {
  phone: "Phones",
  tablet: "Tablets",
  computer: "Computers",
};
const PAGES: Readonly<Record<string, string>> = {
  "/": "Home",
  "/projects": "Projects",
  "/experience": "Experience",
  "/skills": "Skills",
};
const COUNTRIES = new Intl.DisplayNames("en", { type: "region", fallback: "code" });

export const sourceName = (source: string) => SOURCES[source] ?? source;
export const deviceName = (device: string) => DEVICES[device] ?? device;
export const countryName = (code: string) =>
  code === "XX" ? "Unknown" : (COUNTRIES.of(code) ?? code);
export const pageName = ({ path, title }: Schemas["PageVisits"]) => title ?? PAGES[path] ?? path;

const THINGS: Readonly<Record<string, string>> = {
  project: "Project",
  experience: "Role",
  skill: "Skill",
};
const EVENTS: Readonly<Record<string, string>> = {
  login_throttled: "Sign-in blocked after too many tries",
  second_factor_throttled: "Right password, but too many wrong codes",
  logout: "Signed out",
  password_changed: "Password changed",
  admin_account_set: "Account set up",
  media_uploaded: "Image added",
  media_deleted: "Image deleted",
  profile_updated: "Profile updated",
  export_completed: "Backup made",
  export_restored: "Backup restored",
};

type SecurityEvent = Schemas["SecurityEventInfo"];

export function describeEvent({ event_type: type, details }: SecurityEvent): string {
  const thing = THINGS[String(details.type)] ?? "Item";
  switch (type) {
    case "login_succeeded":
      return details.after_wrong_codes ? "Signed in after several wrong codes" : "Signed in";
    case "login_failed":
      return details.factor === "code" ? "Sign-in with a wrong code" : "Sign-in refused";
    case "content_published":
      return `${thing} published`;
    case "content_unpublished":
      return `${thing} hidden`;
    case "content_deleted":
      return `${thing} deleted`;
    default:
      return EVENTS[type] ?? type.replaceAll("_", " ");
  }
}

/** Whoever caused it had the right password. The API asks for the code only after that. */
export const knowsPassword = ({ event_type: type }: SecurityEvent) => type !== "login_throttled";

export const formatMs = (ms: number) => (ms < 1 ? "under 1 ms" : `${String(Math.round(ms))} ms`);

// The owner's own clock. The server runs on UTC.
const ZONE = "Asia/Dhaka";
const DAY = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: ZONE });
const TIME = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: ZONE,
});

/** "Today, 02:00", "Yesterday, 14:30" or "3 Dec, 09:15". */
export function formatMoment(moment: string, now: Date): string {
  const at = new Date(moment);
  const day = DAY.format(at);
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const name =
    day === DAY.format(now) ? "Today" : day === DAY.format(yesterday) ? "Yesterday" : day;
  return `${name}, ${TIME.format(at)}`;
}
