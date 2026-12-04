export const DEFAULT_TZ = "Asia/Jerusalem";

function tzOffsetMs(date: Date, tz: string) {
  const f = new Intl.DateTimeFormat("en-US", {
    timeZone: tz, hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const p = Object.fromEntries(f.formatToParts(date).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** "2026-12-02T14:30" interpreted in the shop timezone -> real UTC instant. */
export function zonedToUtc(local: string, tz: string): Date {
  const [d, t] = local.split("T");
  const [y, m, da] = d.split("-").map(Number);
  const [h, mi] = t.split(":").map(Number);
  const guess = Date.UTC(y, m - 1, da, h, mi);
  let utc = guess - tzOffsetMs(new Date(guess), tz);
  utc = guess - tzOffsetMs(new Date(utc), tz);
  return new Date(utc);
}

/** UTC instant -> "YYYY-MM-DD" in the shop timezone. */
export function dateKey(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: tz }).format(date);
}

/** Midnight-UTC Date representing a calendar day (for @db.Date columns). */
export function dayDate(key: string): Date {
  return new Date(key + "T00:00:00Z");
}

/** UTC instant -> value for <input type="datetime-local"> in shop tz. */
export function toLocalInput(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(date).replace(" ", "T");
}

export function fmtDateTime(date: Date, tz: string) {
  return new Intl.DateTimeFormat("ar-u-nu-latn", {
    timeZone: tz, weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit",
  }).format(date);
}
export function fmtTime(date: Date, tz: string) {
  return new Intl.DateTimeFormat("ar-u-nu-latn", { timeZone: tz, hour: "numeric", minute: "2-digit" }).format(date);
}

export function shiftDay(key: string, days: number): string {
  const d = dayDate(key);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** UTC instants bounding a shop-timezone calendar day. */
export function dayRange(key: string, tz: string) {
  return { gte: zonedToUtc(`${key}T00:00`, tz), lt: zonedToUtc(`${shiftDay(key, 1)}T00:00`, tz) };
}

/** "YYYY-MM" -> ranges for timestamp columns and for @db.Date columns. */
export function monthRange(month: string, tz: string) {
  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const next = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10);
  return {
    instants: { gte: zonedToUtc(`${first}T00:00`, tz), lt: zonedToUtc(`${next}T00:00`, tz) },
    dates: { gte: dayDate(first), lt: dayDate(next) },
  };
}

export const isDayKey = (v: string | undefined): v is string => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v ?? "");
export const isMonthKey = (v: string | undefined): v is string => /^\d{4}-(0[1-9]|1[0-2])$/.test(v ?? "");
