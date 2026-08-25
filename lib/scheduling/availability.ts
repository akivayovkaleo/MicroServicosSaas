/**
 * The scheduling engine.
 *
 * Pure functions over plain data — no Firebase, no vertical-specific rules, no
 * I/O. Every vertical books time against a working calendar the same way, so
 * this file is the one place where "is this slot really free?" is decided, for
 * the public page, the manual booking form and the server-side validation
 * alike.
 */

import type { BusinessHours, TimeRange, WeekdayKey } from '../types';
import { WEEKDAY_KEYS } from '../types';
import {
  MINUTES_IN_DAY,
  formatTime,
  parseTime,
  utcToZonedParts,
  weekdayIndexOfDate,
} from './time';

/** Half-open interval in minutes since local midnight: [start, end). */
export interface Interval {
  start: number;
  end: number;
}

export interface AvailabilityInput {
  /** "YYYY-MM-DD" in the store timezone. */
  date: string;
  timeZone: string;
  /** Store opening hours; the fallback when the professional has none. */
  businessHours: BusinessHours;
  /** Professional-specific hours. null/undefined inherits the store. */
  workingHours?: BusinessHours | null;
  serviceDurationMinutes: number;
  /** Everything already taken on that professional's day. */
  busy: Interval[];
  /** Grid the offered start times snap to. */
  slotIntervalMinutes: number;
  /** How soon from `now` a booking may start. */
  minLeadTimeMinutes: number;
  now: Date;
}

export function overlaps(a: Interval, b: Interval): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Sorts and merges touching/overlapping intervals. */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Interval[] = [{ ...sorted[0] }];

  for (const current of sorted.slice(1)) {
    const last = merged[merged.length - 1];
    if (current.start <= last.end) {
      last.end = Math.max(last.end, current.end);
    } else {
      merged.push({ ...current });
    }
  }
  return merged;
}

export function weekdayKeyOfDate(date: string): WeekdayKey {
  return WEEKDAY_KEYS[weekdayIndexOfDate(date)];
}

/** Converts the configured "HH:mm" ranges of a weekday into minute intervals. */
export function rangesForDate(
  hours: BusinessHours | null | undefined,
  date: string,
): Interval[] {
  if (!hours) return [];
  const ranges: TimeRange[] = hours[weekdayKeyOfDate(date)] ?? [];

  const intervals: Interval[] = [];
  for (const range of ranges) {
    let start: number;
    let end: number;
    try {
      start = parseTime(range.start);
      end = parseTime(range.end);
    } catch {
      continue; // A malformed row must never take the whole day down.
    }
    if (end === 0) end = MINUTES_IN_DAY; // "00:00" as a closing time means midnight.
    if (end > start) intervals.push({ start, end });
  }
  return mergeIntervals(intervals);
}

/**
 * The windows the professional can actually work on this date: their own hours
 * when set, otherwise the store's, always clipped to the store's opening hours
 * so a professional can never be booked while the shop is closed.
 */
export function workingWindows(
  input: Pick<AvailabilityInput, 'date' | 'businessHours' | 'workingHours'>,
): Interval[] {
  const storeWindows = rangesForDate(input.businessHours, input.date);
  if (!input.workingHours) return storeWindows;

  const proWindows = rangesForDate(input.workingHours, input.date);
  const clipped: Interval[] = [];
  for (const pro of proWindows) {
    for (const store of storeWindows) {
      const start = Math.max(pro.start, store.start);
      const end = Math.min(pro.end, store.end);
      if (end > start) clipped.push({ start, end });
    }
  }
  return mergeIntervals(clipped);
}

/**
 * Free start times for the given date, as "HH:mm".
 *
 * A slot is offered only when the *whole* service fits inside one working
 * window, does not touch a busy interval, and starts far enough in the future.
 */
export function computeAvailableSlots(input: AvailabilityInput): string[] {
  const duration = Math.round(input.serviceDurationMinutes);
  if (!Number.isFinite(duration) || duration <= 0) return [];

  const step = Math.max(5, Math.round(input.slotIntervalMinutes) || 15);
  const windows = workingWindows(input);
  if (windows.length === 0) return [];

  const busy = mergeIntervals(input.busy);
  const earliestStart = earliestStartMinute(input);
  const slots: string[] = [];

  for (const window of windows) {
    // Align the first candidate to the grid, counted from the window opening
    // so a shop opening at 08:30 offers 08:30 rather than 08:45.
    for (let start = window.start; start + duration <= window.end; start += step) {
      if (start < earliestStart) continue;

      const candidate: Interval = { start, end: start + duration };
      if (busy.some((interval) => overlaps(candidate, interval))) continue;

      slots.push(formatTime(start));
    }
  }

  return Array.from(new Set(slots)).sort();
}

/**
 * The first minute of `date` a booking may start at, taking the lead time into
 * account. Returns a value past midnight (unreachable) for dates in the past.
 */
function earliestStartMinute(
  input: Pick<AvailabilityInput, 'date' | 'timeZone' | 'minLeadTimeMinutes' | 'now'>,
): number {
  const nowParts = utcToZonedParts(input.now, input.timeZone);
  if (input.date > nowParts.date) return 0;
  if (input.date < nowParts.date) return Number.POSITIVE_INFINITY;

  const lead = Math.max(0, Math.round(input.minLeadTimeMinutes) || 0);
  return parseTime(nowParts.time) + lead;
}

export interface ProfessionalSlots {
  professionalId: string;
  slots: string[];
}

/**
 * Slot list per professional plus the union, so the public page can offer
 * "any professional" without a second round trip.
 */
export function combineProfessionalSlots(perProfessional: ProfessionalSlots[]): {
  slots: string[];
  bySlot: Record<string, string[]>;
} {
  const bySlot: Record<string, string[]> = {};

  for (const entry of perProfessional) {
    for (const slot of entry.slots) {
      (bySlot[slot] ??= []).push(entry.professionalId);
    }
  }

  return { slots: Object.keys(bySlot).sort(), bySlot };
}

/**
 * Picks who takes an "any professional" booking: the one with the fewest
 * appointments that day, ties broken by the caller's ordering, so the work
 * spreads out instead of always landing on the first name in the list.
 */
export function pickLeastBusyProfessional(
  candidates: string[],
  loadByProfessional: Record<string, number>,
): string | null {
  if (candidates.length === 0) return null;

  return candidates.reduce((best, current) => {
    const bestLoad = loadByProfessional[best] ?? 0;
    const currentLoad = loadByProfessional[current] ?? 0;
    return currentLoad < bestLoad ? current : best;
  }, candidates[0]);
}
