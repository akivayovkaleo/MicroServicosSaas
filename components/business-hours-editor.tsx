'use client';

import { Button, Select, Toggle } from '@/components/ui';
import { PlusIcon, TrashIcon } from '@/components/icons';
import { WEEKDAY_KEYS, WEEKDAY_LABELS, type BusinessHours, type WeekdayKey } from '@/lib/types';

/**
 * Opening hours editor, shared by onboarding and settings.
 *
 * Times are picked from a fixed grid instead of typed: a free-text time field
 * is the single most common way a shop ends up with an agenda that silently
 * shows nothing.
 */

const TIME_OPTIONS = Array.from({ length: 24 * 4 }, (_, index) => {
  const minutes = index * 15;
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
});

function nextEnd(start: string): string {
  const index = TIME_OPTIONS.indexOf(start);
  return TIME_OPTIONS[Math.min(index + 4, TIME_OPTIONS.length - 1)];
}

export function BusinessHoursEditor({
  value,
  onChange,
}: {
  value: BusinessHours;
  onChange: (hours: BusinessHours) => void;
}) {
  function update(day: WeekdayKey, ranges: BusinessHours[WeekdayKey]) {
    onChange({ ...value, [day]: ranges });
  }

  function toggleDay(day: WeekdayKey, open: boolean) {
    update(day, open ? [{ start: '09:00', end: '18:00' }] : []);
  }

  return (
    <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200">
      {WEEKDAY_KEYS.map((day) => {
        const ranges = value[day] ?? [];
        const isOpen = ranges.length > 0;

        return (
          <div key={day} className="bg-white px-4 py-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Toggle
                  checked={isOpen}
                  onChange={(open) => toggleDay(day, open)}
                  label={`${WEEKDAY_LABELS[day]}: aberto ou fechado`}
                />
                <span className="text-sm font-medium text-slate-800">{WEEKDAY_LABELS[day]}</span>
              </div>

              {!isOpen && <span className="text-sm text-slate-400">Fechado</span>}
            </div>

            {isOpen && (
              <div className="mt-3 space-y-2 pl-14">
                {ranges.map((range, index) => (
                  <div key={index} className="flex flex-wrap items-center gap-2">
                    <Select
                      aria-label={`${WEEKDAY_LABELS[day]}: abre às`}
                      className="h-10 w-28"
                      value={range.start}
                      onChange={(event) => {
                        const start = event.target.value;
                        const next = [...ranges];
                        next[index] = {
                          start,
                          // Keep the interval valid while the owner drags the start forward.
                          end: start >= range.end ? nextEnd(start) : range.end,
                        };
                        update(day, next);
                      }}
                    >
                      {TIME_OPTIONS.map((time) => (
                        <option key={time} value={time}>
                          {time}
                        </option>
                      ))}
                    </Select>

                    <span className="text-sm text-slate-400">até</span>

                    <Select
                      aria-label={`${WEEKDAY_LABELS[day]}: fecha às`}
                      className="h-10 w-28"
                      value={range.end}
                      onChange={(event) => {
                        const next = [...ranges];
                        next[index] = { ...range, end: event.target.value };
                        update(day, next);
                      }}
                    >
                      {TIME_OPTIONS.filter((time) => time > range.start).map((time) => (
                        <option key={time} value={time}>
                          {time}
                        </option>
                      ))}
                    </Select>

                    {ranges.length > 1 && (
                      <button
                        type="button"
                        aria-label="Remover intervalo"
                        onClick={() => update(day, ranges.filter((_, i) => i !== index))}
                        className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                      >
                        <TrashIcon className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                ))}

                {ranges.length < 3 && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      const last = ranges[ranges.length - 1];
                      const start = last ? nextEnd(last.end) : '13:00';
                      update(day, [...ranges, { start, end: nextEnd(start) }]);
                    }}
                  >
                    <PlusIcon className="h-4 w-4" />
                    Adicionar intervalo
                  </Button>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
