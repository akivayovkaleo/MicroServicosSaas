import { describe, expect, it } from 'vitest';

import type { BusinessHours } from '../types';
import {
  combineProfessionalSlots,
  computeAvailableSlots,
  mergeIntervals,
  overlaps,
  pickLeastBusyProfessional,
  rangesForDate,
  workingWindows,
} from './availability';

const TZ = 'America/Sao_Paulo';

/** 2025-03-14 is a Friday; 2025-03-16 a Sunday. */
const FRIDAY = '2025-03-14';
const SUNDAY = '2025-03-16';

function hours(partial: Partial<BusinessHours>): BusinessHours {
  return {
    dom: [],
    seg: [],
    ter: [],
    qua: [],
    qui: [],
    sex: [],
    sab: [],
    ...partial,
  };
}

const NINE_TO_SIX = hours({
  sex: [{ start: '09:00', end: '18:00' }],
  sab: [{ start: '09:00', end: '13:00' }],
});

/** Far enough in the past that the lead time never trims the day. */
const LONG_AGO = new Date('2025-03-01T12:00:00Z');

function baseInput(overrides: Partial<Parameters<typeof computeAvailableSlots>[0]> = {}) {
  return {
    date: FRIDAY,
    timeZone: TZ,
    businessHours: NINE_TO_SIX,
    serviceDurationMinutes: 60,
    busy: [],
    slotIntervalMinutes: 30,
    minLeadTimeMinutes: 0,
    now: LONG_AGO,
    ...overrides,
  };
}

describe('overlaps', () => {
  it('treats intervals as half-open', () => {
    expect(overlaps({ start: 0, end: 60 }, { start: 60, end: 120 })).toBe(false);
    expect(overlaps({ start: 0, end: 61 }, { start: 60, end: 120 })).toBe(true);
    expect(overlaps({ start: 30, end: 45 }, { start: 0, end: 120 })).toBe(true);
  });
});

describe('mergeIntervals', () => {
  it('merges touching and overlapping intervals', () => {
    expect(
      mergeIntervals([
        { start: 60, end: 120 },
        { start: 0, end: 60 },
        { start: 110, end: 200 },
        { start: 300, end: 330 },
      ]),
    ).toEqual([
      { start: 0, end: 200 },
      { start: 300, end: 330 },
    ]);
  });

  it('returns an empty list untouched', () => {
    expect(mergeIntervals([])).toEqual([]);
  });
});

describe('rangesForDate', () => {
  it('reads the weekday matching the calendar date', () => {
    expect(rangesForDate(NINE_TO_SIX, FRIDAY)).toEqual([{ start: 540, end: 1080 }]);
    expect(rangesForDate(NINE_TO_SIX, SUNDAY)).toEqual([]);
  });

  it('skips malformed rows instead of failing the day', () => {
    const broken = hours({ sex: [{ start: '25:00', end: '18:00' }, { start: '14:00', end: '15:00' }] });
    expect(rangesForDate(broken, FRIDAY)).toEqual([{ start: 840, end: 900 }]);
  });

  it('reads a midnight closing time as end of day', () => {
    const lateNight = hours({ sex: [{ start: '18:00', end: '00:00' }] });
    expect(rangesForDate(lateNight, FRIDAY)).toEqual([{ start: 1080, end: 1440 }]);
  });
});

describe('workingWindows', () => {
  it('falls back to the store hours when the professional has none', () => {
    expect(workingWindows({ date: FRIDAY, businessHours: NINE_TO_SIX, workingHours: null })).toEqual([
      { start: 540, end: 1080 },
    ]);
  });

  it('clips the professional hours to the store hours', () => {
    const proHours = hours({ sex: [{ start: '07:00', end: '22:00' }] });
    expect(
      workingWindows({ date: FRIDAY, businessHours: NINE_TO_SIX, workingHours: proHours }),
    ).toEqual([{ start: 540, end: 1080 }]);
  });

  it('never opens a professional on a day the store is closed', () => {
    const proHours = hours({ dom: [{ start: '09:00', end: '12:00' }] });
    expect(
      workingWindows({ date: SUNDAY, businessHours: NINE_TO_SIX, workingHours: proHours }),
    ).toEqual([]);
  });
});

describe('computeAvailableSlots', () => {
  it('offers slots on the configured grid from the opening time', () => {
    const slots = computeAvailableSlots(baseInput());
    expect(slots[0]).toBe('09:00');
    expect(slots).toContain('09:30');
    // A 60min service must not start after 17:00 in a day closing at 18:00.
    expect(slots[slots.length - 1]).toBe('17:00');
  });

  it('aligns the grid to the opening time, not to the top of the hour', () => {
    const slots = computeAvailableSlots(
      baseInput({ businessHours: hours({ sex: [{ start: '08:30', end: '12:00' }] }) }),
    );
    expect(slots).toEqual(['08:30', '09:00', '09:30', '10:00', '10:30', '11:00']);
  });

  it('returns nothing when the store is closed that day', () => {
    expect(computeAvailableSlots(baseInput({ date: SUNDAY }))).toEqual([]);
  });

  it('drops slots that a booked appointment overlaps', () => {
    const slots = computeAvailableSlots(
      baseInput({ busy: [{ start: 600, end: 660 }] }), // 10:00-11:00
    );
    expect(slots).not.toContain('09:30');
    expect(slots).not.toContain('10:00');
    expect(slots).not.toContain('10:30');
    expect(slots).toContain('09:00'); // 09:00-10:00 ends exactly as the busy block starts
    expect(slots).toContain('11:00');
  });

  it('refuses a service that does not fit before closing', () => {
    const slots = computeAvailableSlots(
      baseInput({
        serviceDurationMinutes: 240,
        businessHours: hours({ sex: [{ start: '09:00', end: '12:00' }] }),
      }),
    );
    expect(slots).toEqual([]);
  });

  it('does not let a service span a lunch break', () => {
    const split = hours({
      sex: [
        { start: '09:00', end: '12:00' },
        { start: '13:00', end: '18:00' },
      ],
    });
    const slots = computeAvailableSlots(baseInput({ businessHours: split }));
    expect(slots).toContain('11:00');
    expect(slots).not.toContain('11:30'); // would run past the 12:00 break
    expect(slots).toContain('13:00');
  });

  it('applies the minimum lead time on the current day', () => {
    // 2025-03-14T13:00Z is 10:00 in São Paulo (UTC-3).
    const slots = computeAvailableSlots(
      baseInput({
        now: new Date('2025-03-14T13:00:00Z'),
        minLeadTimeMinutes: 60,
      }),
    );
    expect(slots).not.toContain('10:30');
    expect(slots[0]).toBe('11:00');
  });

  it('leaves future days untouched by the lead time', () => {
    const slots = computeAvailableSlots(
      baseInput({
        date: '2025-03-21',
        now: new Date('2025-03-14T13:00:00Z'),
        minLeadTimeMinutes: 600,
      }),
    );
    expect(slots[0]).toBe('09:00');
  });

  it('returns nothing for a date already in the past', () => {
    const slots = computeAvailableSlots(
      baseInput({ now: new Date('2025-03-20T13:00:00Z') }),
    );
    expect(slots).toEqual([]);
  });

  it('rejects a non-positive duration instead of looping forever', () => {
    expect(computeAvailableSlots(baseInput({ serviceDurationMinutes: 0 }))).toEqual([]);
    expect(computeAvailableSlots(baseInput({ serviceDurationMinutes: -30 }))).toEqual([]);
  });
});

describe('combineProfessionalSlots', () => {
  it('unions the slots and records who is free at each one', () => {
    const { slots, bySlot } = combineProfessionalSlots([
      { professionalId: 'ana', slots: ['09:00', '10:00'] },
      { professionalId: 'bia', slots: ['10:00', '11:00'] },
    ]);

    expect(slots).toEqual(['09:00', '10:00', '11:00']);
    expect(bySlot['10:00']).toEqual(['ana', 'bia']);
    expect(bySlot['11:00']).toEqual(['bia']);
  });
});

describe('pickLeastBusyProfessional', () => {
  it('spreads work towards the lighter agenda', () => {
    expect(pickLeastBusyProfessional(['ana', 'bia'], { ana: 4, bia: 1 })).toBe('bia');
  });

  it('keeps the caller order on a tie', () => {
    expect(pickLeastBusyProfessional(['ana', 'bia'], {})).toBe('ana');
  });

  it('returns null when nobody is free', () => {
    expect(pickLeastBusyProfessional([], {})).toBeNull();
  });
});
