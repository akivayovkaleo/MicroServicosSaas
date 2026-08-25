import { describe, expect, it } from 'vitest';

import {
  addDays,
  daysBetween,
  formatDateBR,
  formatTime,
  isValidDate,
  isValidTime,
  parseTime,
  startOfWeek,
  todayInTimeZone,
  utcToZonedParts,
  weekdayIndexOfDate,
  zonedTimeToUtc,
} from './time';

const SP = 'America/Sao_Paulo';

describe('parseTime / formatTime', () => {
  it('round-trips', () => {
    expect(parseTime('09:30')).toBe(570);
    expect(formatTime(570)).toBe('09:30');
    expect(formatTime(0)).toBe('00:00');
  });

  it('rejects impossible clock values', () => {
    expect(() => parseTime('24:00')).toThrow();
    expect(() => parseTime('10:60')).toThrow();
    expect(() => parseTime('abc')).toThrow();
    expect(isValidTime('09:00')).toBe(true);
    expect(isValidTime('9:00')).toBe(true);
    expect(isValidTime('')).toBe(false);
  });
});

describe('isValidDate', () => {
  it('rejects dates that do not exist', () => {
    expect(isValidDate('2025-03-14')).toBe(true);
    expect(isValidDate('2025-02-30')).toBe(false);
    expect(isValidDate('2025-13-01')).toBe(false);
    expect(isValidDate('14/03/2025')).toBe(false);
  });
});

describe('zonedTimeToUtc', () => {
  it('converts São Paulo wall time to the right instant', () => {
    expect(zonedTimeToUtc('2025-03-14', '09:00', SP).toISOString()).toBe(
      '2025-03-14T12:00:00.000Z',
    );
  });

  it('handles a timezone on the other side of UTC', () => {
    expect(zonedTimeToUtc('2025-03-14', '09:00', 'Europe/Lisbon').toISOString()).toBe(
      '2025-03-14T09:00:00.000Z',
    );
  });

  it('keeps the wall clock stable across a DST change', () => {
    // New York moved to DST on 2025-03-09; 09:00 local stays 09:00 either side.
    const before = zonedTimeToUtc('2025-03-07', '09:00', 'America/New_York');
    const after = zonedTimeToUtc('2025-03-12', '09:00', 'America/New_York');
    expect(utcToZonedParts(before, 'America/New_York').time).toBe('09:00');
    expect(utcToZonedParts(after, 'America/New_York').time).toBe('09:00');
    expect(before.toISOString()).toBe('2025-03-07T14:00:00.000Z');
    expect(after.toISOString()).toBe('2025-03-12T13:00:00.000Z');
  });

  it('round-trips through utcToZonedParts', () => {
    const instant = zonedTimeToUtc('2025-07-01', '18:45', SP);
    const parts = utcToZonedParts(instant, SP);
    expect(parts.date).toBe('2025-07-01');
    expect(parts.time).toBe('18:45');
  });
});

describe('utcToZonedParts', () => {
  it('reports the local date, not the UTC one', () => {
    // 02:00Z on the 15th is still 23:00 on the 14th in São Paulo.
    const parts = utcToZonedParts(new Date('2025-03-15T02:00:00Z'), SP);
    expect(parts.date).toBe('2025-03-14');
    expect(parts.time).toBe('23:00');
    expect(parts.weekdayIndex).toBe(5);
  });

  it('agrees with todayInTimeZone', () => {
    const now = new Date('2025-03-15T02:00:00Z');
    expect(todayInTimeZone(SP, now)).toBe('2025-03-14');
  });
});

describe('calendar helpers', () => {
  it('adds days across a month boundary', () => {
    expect(addDays('2025-01-31', 1)).toBe('2025-02-01');
    expect(addDays('2025-03-01', -1)).toBe('2025-02-28');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });

  it('counts days between dates', () => {
    expect(daysBetween('2025-03-14', '2025-03-21')).toBe(7);
    expect(daysBetween('2025-03-21', '2025-03-14')).toBe(-7);
  });

  it('knows the weekday of a date', () => {
    expect(weekdayIndexOfDate('2025-03-14')).toBe(5);
    expect(weekdayIndexOfDate('2025-03-16')).toBe(0);
  });

  it('starts the week on Monday', () => {
    expect(startOfWeek('2025-03-14')).toBe('2025-03-10');
    expect(startOfWeek('2025-03-16')).toBe('2025-03-10');
    expect(startOfWeek('2025-03-10')).toBe('2025-03-10');
  });

  it('formats for a Brazilian reader', () => {
    expect(formatDateBR('2025-03-14')).toBe('14/03/2025');
  });
});
