/**
 * PART 2 - implement this.
 *
 * Return the UK calendar date ("YYYY-MM-DD") on which an order that our
 * prescriber approved at `approvedAt` will be dispatched by the pharmacy.
 *
 * Rules:
 *  - The pharmacy dispatches Monday to Friday only.
 *  - Orders approved BEFORE 12:00 (midday) UK time on a dispatch day go out
 *    the same day. At 12:00 or later, they go out on the next dispatch day.
 *  - `closures` lists extra closed dates ("YYYY-MM-DD", UK dates), e.g. bank
 *    holidays and Christmas. A closed date is never a dispatch day.
 *  - "UK time" means Europe/London, so remember GMT in winter and BST
 *    (GMT+1) in summer. The server itself runs in UTC.
 *
 * You may not add new npm dependencies for this part.
 */
const CUTOFF_HOUR = 12;

// get the date and hour in UK time
function ukParts(instant: Date): { y: number; m: number; d: number; hour: number } {
  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  });
  const get = (type: string) =>
    Number(fmt.formatToParts(instant).find((p) => p.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day"), hour: get("hour") };
}

// keep just the date so adding days isn't affected by clock changes
function calendarDate(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isDispatchDay(date: Date, closed: Set<string>): boolean {
  const weekday = date.getUTCDay(); // 0 is sunday, 6 is saturday
  return weekday !== 0 && weekday !== 6 && !closed.has(toIso(date));
}

export function nextDispatchDate(
  approvedAt: Date,
  closures: string[] = [],
): string {
  if (Number.isNaN(approvedAt.getTime())) {
    throw new RangeError("approvedAt is not a valid date");
  }
  const closed = new Set(closures);
  const { y, m, d, hour } = ukParts(approvedAt);
  const day = calendarDate(y, m, d);

  // same day if it's open and before 12
  if (isDispatchDay(day, closed) && hour < CUTOFF_HOUR) return toIso(day);

  // otherwise go to the next open day (stop after a year just in case)
  for (let i = 0; i < 366; i++) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (isDispatchDay(day, closed)) return toIso(day);
  }
  throw new Error("No dispatch day found within a year");
}
