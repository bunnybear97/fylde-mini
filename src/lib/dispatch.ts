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

/** Calendar parts of `instant` as seen on a clock in Europe/London. */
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

/**
 * A UK calendar date held as a UTC-midnight Date. Only the Y/M/D matter, so
 * adding days with setUTCDate never meets a daylight-saving jump.
 */
function calendarDate(y: number, m: number, d: number): Date {
  return new Date(Date.UTC(y, m - 1, d));
}

function toIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function isDispatchDay(date: Date, closed: Set<string>): boolean {
  const weekday = date.getUTCDay(); // 0 = Sunday, 6 = Saturday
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

  // Same day only if it is a dispatch day and approval was before midday UK.
  if (isDispatchDay(day, closed) && hour < CUTOFF_HOUR) return toIso(day);

  // Otherwise walk forward to the next dispatch day. The cap guards against an
  // endless loop if someone passes a closures list covering every weekday.
  for (let i = 0; i < 366; i++) {
    day.setUTCDate(day.getUTCDate() + 1);
    if (isDispatchDay(day, closed)) return toIso(day);
  }
  throw new Error("No dispatch day found within a year");
}
