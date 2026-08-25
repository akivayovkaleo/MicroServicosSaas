/**
 * Wall-clock and timezone helpers.
 *
 * The whole product stores appointments as a local date ("YYYY-MM-DD") plus a
 * local time ("HH:mm") in the store's timezone, and derives the absolute
 * instant from those. Keeping the wall clock authoritative means a store that
 * opens "09:00" keeps opening at 09:00 across a DST change.
 *
 * Everything here is dependency-free and uses the platform Intl database.
 */

export const MINUTES_IN_DAY = 24 * 60;

/** "HH:mm" -> minutes since midnight. Throws on malformed input. */
export function parseTime(value: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!match) throw new Error(`Horário inválido: "${value}"`);
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) throw new Error(`Horário inválido: "${value}"`);
  return hours * 60 + minutes;
}

/** minutes since midnight -> "HH:mm". Values past midnight are clamped-safe. */
export function formatTime(minutes: number): string {
  const normalized = Math.max(0, Math.round(minutes));
  const hours = Math.floor(normalized / 60);
  const mins = normalized % 60;
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}`;
}

export function isValidTime(value: string): boolean {
  try {
    parseTime(value);
    return true;
  } catch {
    return false;
  }
}

/** "YYYY-MM-DD" guard. Also rejects impossible calendar dates like 2025-02-30. */
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Offset of `timeZone` from UTC, in milliseconds, at the given instant.
 * Positive east of Greenwich.
 */
function timeZoneOffsetMs(instant: Date, timeZone: string): number {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const parts: Record<string, number> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }

  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  // Intl formats to seconds; drop the sub-second part of the instant too.
  return asUtc - Math.floor(instant.getTime() / 1000) * 1000;
}

/**
 * Local wall-clock time in `timeZone` -> the absolute instant.
 *
 * DST transitions make this ambiguous twice a year; we resolve with a second
 * pass, which picks the offset actually in force at the resulting instant.
 */
export function zonedTimeToUtc(
  date: string,
  time: string,
  timeZone: string,
): Date {
  const [year, month, day] = date.split('-').map(Number);
  const minutes = parseTime(time);
  const naive = Date.UTC(year, month - 1, day, 0, minutes);

  const firstGuess = naive - timeZoneOffsetMs(new Date(naive), timeZone);
  const refinedOffset = timeZoneOffsetMs(new Date(firstGuess), timeZone);
  return new Date(naive - refinedOffset);
}

/** Absolute instant -> the local date and time in `timeZone`. */
export function utcToZonedParts(
  instant: Date,
  timeZone: string,
): { date: string; time: string; weekdayIndex: number } {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    weekday: 'short',
  });

  const parts: Record<string, string> = {};
  for (const part of formatter.formatToParts(instant)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }

  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    weekdayIndex: Math.max(0, weekdays.indexOf(parts.weekday)),
  };
}

/** Today's date ("YYYY-MM-DD") in `timeZone`. */
export function todayInTimeZone(timeZone: string, now: Date = new Date()): string {
  return utcToZonedParts(now, timeZone).date;
}

/**
 * Weekday index (0 = Sunday) of a calendar date. Timezone-independent because
 * the date string already is local.
 */
export function weekdayIndexOfDate(date: string): number {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** Calendar arithmetic on "YYYY-MM-DD", free of timezone drift. */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const shifted = new Date(Date.UTC(year, month - 1, day + days));
  return [
    shifted.getUTCFullYear(),
    String(shifted.getUTCMonth() + 1).padStart(2, '0'),
    String(shifted.getUTCDate()).padStart(2, '0'),
  ].join('-');
}

/** Whole days between two calendar dates (b - a). */
export function daysBetween(a: string, b: string): number {
  const [ay, am, ad] = a.split('-').map(Number);
  const [by, bm, bd] = b.split('-').map(Number);
  const diff = Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad);
  return Math.round(diff / 86_400_000);
}

/** "2025-03-14" -> "14/03/2025" */
export function formatDateBR(date: string): string {
  const [year, month, day] = date.split('-');
  return `${day}/${month}/${year}`;
}

/** "2025-03-14" -> "sexta-feira, 14 de março" */
export function formatDateLong(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

/** Start of the week (Monday) containing `date`. */
export function startOfWeek(date: string): string {
  const weekday = weekdayIndexOfDate(date);
  const offset = weekday === 0 ? -6 : 1 - weekday;
  return addDays(date, offset);
}
