const MONTH = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });
const DAY = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

/** "Jan 2026 to Mar 2026", "Since Jan 2026", or nothing without a start date. */
export function formatPeriod(
  startedOn: string | null | undefined,
  endedOn: string | null | undefined,
): string | null {
  if (!startedOn) return null;
  const start = MONTH.format(new Date(`${startedOn}T00:00:00Z`));
  if (!endedOn) return `Since ${start}`;
  const end = MONTH.format(new Date(`${endedOn}T00:00:00Z`));
  return start === end ? start : `${start} to ${end}`;
}

/** "23 April 2026", "7 to 28 December 2026", or nothing without a start date. */
export function formatDays(
  startedOn: string | null | undefined,
  endedOn: string | null | undefined,
): string | null {
  if (!startedOn) return null;
  const start = DAY.formatToParts(new Date(`${startedOn}T00:00:00Z`));
  const text = (parts: Intl.DateTimeFormatPart[]) => parts.map((part) => part.value).join("");
  if (!endedOn || endedOn === startedOn) return text(start);
  const end = DAY.formatToParts(new Date(`${endedOn}T00:00:00Z`));
  const value = (parts: Intl.DateTimeFormatPart[], type: string) =>
    parts.find((part) => part.type === type)?.value;
  const same = (type: string) => value(start, type) === value(end, type);
  // What both days share is said once.
  const from = !same("year")
    ? text(start)
    : same("month")
      ? value(start, "day")
      : `${String(value(start, "day"))} ${String(value(start, "month"))}`;
  return `${String(from)} to ${text(end)}`;
}
