import { expect, test } from "vitest";
import { formatBytes } from "@/lib/format";
import { countryName, describeEvent, formatMoment, pageName } from "./wording";

const event = (event_type: string, details: Record<string, string | boolean> = {}) => ({
  event_type,
  details,
  created_at: "2026-12-26T10:00:00Z",
});

test("events are told in plain words", () => {
  expect(describeEvent(event("login_succeeded", { after_wrong_codes: false }))).toBe("Signed in");
  expect(describeEvent(event("login_succeeded", { after_wrong_codes: true }))).toContain(
    "wrong codes",
  );
  expect(describeEvent(event("content_deleted", { type: "experience" }))).toBe("Role deleted");
  expect(describeEvent(event("something_new"))).toBe("something new");
});

test("names and sizes", () => {
  expect(countryName("BD")).toBe("Bangladesh");
  expect(countryName("XX")).toBe("Unknown");
  expect(pageName({ path: "/", title: null, views: 1 })).toBe("Home");
  expect(pageName({ path: "/projects/a", title: "A", views: 1 })).toBe("A");
  expect(pageName({ path: "/projects/gone", title: null, views: 1 })).toBe("/projects/gone");
  expect(formatBytes(9_400_000)).toBe("9.4 MB");
  expect(formatBytes(999)).toBe("999 bytes");
});

test("moments follow the owner's clock", () => {
  const now = new Date("2026-12-26T20:00:00Z");

  // Already the 27th in Dhaka.
  expect(formatMoment("2026-12-26T19:00:00Z", now)).toBe("Today, 01:00");
  expect(formatMoment("2026-12-26T10:00:00Z", now)).toBe("Yesterday, 16:00");
  expect(formatMoment("2026-12-02T10:00:00Z", now)).toBe("2 Dec, 16:00");
});
