import { expect, test } from "vitest";
import { formatDays, formatPeriod } from "./format";

test.each([
  ["2026-01-10", "2026-03-01", "Jan 2026 to Mar 2026"],
  ["2026-01-10", "2026-01-28", "Jan 2026"],
  ["2026-01-10", null, "Since Jan 2026"],
  [null, null, null],
  // Dates are calendar dates, so the time zone must not move them to another month.
  ["2026-02-01", "2026-02-28", "Feb 2026"],
])("formats %j to %j", (start, end, expected) => {
  expect(formatPeriod(start, end)).toBe(expected);
});

test.each([
  ["2026-04-23", null, "23 April 2026"],
  ["2026-04-23", "2026-04-23", "23 April 2026"],
  ["2026-12-07", "2026-12-28", "7 to 28 December 2026"],
  ["2026-11-28", "2026-12-02", "28 November to 2 December 2026"],
  ["2026-12-30", "2027-01-02", "30 December 2026 to 2 January 2027"],
  [null, null, null],
])("says %j to %j in days", (start, end, expected) => {
  expect(formatDays(start, end)).toBe(expected);
});
