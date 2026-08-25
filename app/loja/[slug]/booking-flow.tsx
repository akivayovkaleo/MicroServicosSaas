'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { ConfirmationScreen } from './confirmation-screen';
import { StoreHeader } from './store-header';
import { CheckIcon, ChevronLeftIcon, ClockIcon } from '@/components/icons';
import { Spinner } from '@/components/ui';
import { publicFetch, errorMessage } from '@/lib/client/api';
import type { PublicStorePayload } from '@/lib/server/public-store';
import { contrastText, formatCurrency, formatDuration, initials, isValidPhoneBR, maskPhoneInput } from '@/lib/format';
import { addDays, formatDateLong, todayInTimeZone, weekdayIndexOfDate } from '@/lib/scheduling/time';
import { WEEKDAY_KEYS, WEEKDAY_SHORT } from '@/lib/types';

/**
 * The four-step booking wizard.
 *
 * One decision per screen, a sticky summary of what has been chosen, and a
 * back button that never loses the previous answers — this is filled in on a
 * phone, usually one-handed, often while the customer is doing something else.
 */

const ANY = 'any';
const STRIP_DAYS = 14;

interface DayAvailability {
  date: string;
  slots: string[];
  bySlot: Record<string, string[]>;
}

interface BookingResult {
  appointment: {
    id: string;
    date: string;
    startTime: string;
    endTime: string;
    serviceName: string;
    professionalName: string;
    customerName: string;
  };
  whatsappSent: boolean;
}

type Step = 0 | 1 | 2 | 3;

export function BookingFlow({ payload }: { payload: PublicStorePayload }) {
  const { store, services, professionals, terms, extraFields: extraFieldDefs } = payload;

  const today = useMemo(() => todayInTimeZone(store.timezone), [store.timezone]);

  const [step, setStep] = useState<Step>(0);
  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState(ANY);
  const [date, setDate] = useState(today);
  const [startTime, setStartTime] = useState('');

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [extra, setExtra] = useState<Record<string, string>>({});

  const [dateTouched, setDateTouched] = useState(false);
  const [strip, setStrip] = useState<DayAvailability[] | null>(null);
  const [stripError, setStripError] = useState<string | null>(null);
  const [stripFrom, setStripFrom] = useState(today);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BookingResult | null>(null);

  const service = services.find((item) => item.id === serviceId);
  const brandStyle = {
    '--brand': store.primaryColor,
    '--brand-contrast': contrastText(store.primaryColor),
  } as React.CSSProperties;

  // Only professionals who perform the chosen service are offered.
  const eligible = useMemo(
    () =>
      professionals.filter(
        (pro) => pro.serviceIds.length === 0 || !serviceId || pro.serviceIds.includes(serviceId),
      ),
    [professionals, serviceId],
  );

  const loadStrip = useCallback(async () => {
    if (!serviceId) return;
    setStrip(null);
    setStripError(null);

    try {
      const data = await publicFetch<{ days: DayAvailability[] }>(
        `/api/public/availability?slug=${encodeURIComponent(store.slug)}` +
          `&serviceId=${serviceId}&professionalId=${professionalId}` +
          `&date=${stripFrom}&days=${STRIP_DAYS}`,
      );
      setStrip(data.days);
    } catch (caught) {
      setStripError(errorMessage(caught));
    }
  }, [serviceId, professionalId, stripFrom, store.slug]);

  useEffect(() => {
    if (step === 2) void loadStrip();
  }, [step, loadStrip]);

  const dayInfo = strip?.find((day) => day.date === date);
  const slots = dayInfo?.slots ?? [];

  /*
   * Land on a day that has room.
   *
   * "Today" is very often already closed or fully booked, and a customer who
   * opens the link and reads "sem horários livres" mostly closes the tab. So
   * the first day with availability is selected automatically — but only until
   * the customer picks a day themselves, after which their choice stands.
   */
  useEffect(() => {
    if (!strip || dateTouched) return;
    if ((strip.find((day) => day.date === date)?.slots.length ?? 0) > 0) return;

    const firstFree = strip.find((day) => day.slots.length > 0);
    if (firstFree && firstFree.date !== date) setDate(firstFree.date);
  }, [strip, date, dateTouched]);

  // A chosen time must not survive a change of day or professional.
  useEffect(() => {
    setStartTime('');
  }, [date, professionalId, serviceId]);

  async function submit() {
    setError(null);
    setSubmitting(true);

    try {
      const data = await publicFetch<BookingResult>('/api/public/book', {
        method: 'POST',
        body: JSON.stringify({
          slug: store.slug,
          serviceId,
          professionalId,
          date,
          startTime,
          customerName: name.trim(),
          customerPhone: phone,
          customerEmail: email.trim(),
          notes: notes.trim(),
          extraFields: extra,
        }),
      });
      setResult(data);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
      // The slot may have gone in the meantime; refresh what is left.
      void loadStrip();
    }
  }

  if (result) {
    return (
      <div style={brandStyle}>
        <ConfirmationScreen store={store} terms={terms} result={result} />
      </div>
    );
  }

  const missingExtra = extraFieldDefs.some(
    (field) => field.required && !(extra[field.id] ?? '').trim(),
  );
  const canConfirm =
    name.trim().length >= 2 && isValidPhoneBR(phone) && Boolean(startTime) && !missingExtra;

  const stepTitles = [
    terms.servicePlural,
    terms.professionalStep,
    'Escolha o horário',
    'Seus dados',
  ];

  return (
    <div style={brandStyle} className="min-h-screen bg-slate-50 pb-28">
      <StoreHeader store={store} terms={terms} compact={step > 0} />

      <div className="mx-auto max-w-2xl px-4">
        {/* Progress */}
        <div className="flex gap-1.5 py-4" aria-hidden="true">
          {stepTitles.map((title, index) => (
            <div
              key={title}
              className="h-1.5 flex-1 rounded-full transition"
              style={{
                backgroundColor: index <= step ? store.primaryColor : 'var(--color-slate-200)',
              }}
            />
          ))}
        </div>

        <div className="mb-3 flex items-center gap-2">
          {step > 0 && (
            <button
              type="button"
              onClick={() => setStep((current) => (current - 1) as Step)}
              className="-ml-2 rounded-lg p-2 text-slate-500 transition hover:bg-slate-200"
              aria-label="Voltar"
            >
              <ChevronLeftIcon className="h-5 w-5" />
            </button>
          )}
          <h2 className="text-lg font-bold text-slate-900">{stepTitles[step]}</h2>
        </div>

        {/* Step 1 — service */}
        {step === 0 && (
          <div className="space-y-2">
            {services.length === 0 ? (
              <p className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">
                Este estabelecimento ainda não publicou {terms.services} para agendamento online.
              </p>
            ) : (
              groupByCategory(services).map(([category, items]) => (
                <section key={category} className="mb-4">
                  {category && (
                    <h3 className="mb-2 px-1 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      {category}
                    </h3>
                  )}
                  <div className="space-y-2">
                    {items.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setServiceId(item.id);
                          setProfessionalId(ANY);
                          setDateTouched(false);
                          setStep(1);
                        }}
                        className="flex w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-left transition hover:border-slate-300 hover:shadow-sm active:scale-[0.995]"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900">{item.name}</p>
                          {item.description && (
                            <p className="mt-0.5 line-clamp-2 text-sm text-slate-500">
                              {item.description}
                            </p>
                          )}
                          <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                            <ClockIcon className="h-3.5 w-3.5" />
                            {formatDuration(item.durationMinutes)}
                          </p>
                        </div>
                        {item.price > 0 && (
                          <span className="shrink-0 text-sm font-bold text-slate-900">
                            {formatCurrency(item.price)}
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </section>
              ))
            )}
          </div>
        )}

        {/* Step 2 — professional */}
        {step === 1 && (
          <div className="space-y-2">
            {eligible.length > 1 && (
              <SelectableRow
                selected={professionalId === ANY}
                color={store.primaryColor}
                onClick={() => {
                  setProfessionalId(ANY);
                  setDateTouched(false);
                  setStep(2);
                }}
                title={terms.anyProfessional}
                subtitle="Mostra todos os horários livres da equipe."
                avatar={<span className="text-lg">✨</span>}
              />
            )}

            {eligible.map((pro) => (
              <SelectableRow
                key={pro.id}
                selected={professionalId === pro.id}
                color={store.primaryColor}
                onClick={() => {
                  setProfessionalId(pro.id);
                  setDateTouched(false);
                  setStep(2);
                }}
                title={pro.name}
                avatar={
                  pro.photoUrl ? (
                    <img src={pro.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-sm font-bold text-slate-600">{initials(pro.name)}</span>
                  )
                }
              />
            ))}

            {eligible.length === 0 && (
              <p className="rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">
                Nenhum {terms.professional} disponível para este {terms.service} no momento.
              </p>
            )}
          </div>
        )}

        {/* Step 3 — day and time */}
        {step === 2 && (
          <div>
            <DayStrip
              days={strip}
              from={stripFrom}
              selected={date}
              color={store.primaryColor}
              horizonDays={store.bookingHorizonDays}
              today={today}
              onSelect={(next) => {
                setDateTouched(true);
                setDate(next);
              }}
              onShift={(direction) =>
                setStripFrom((current) => {
                  const next = addDays(current, direction * STRIP_DAYS);
                  return next < today ? today : next;
                })
              }
            />

            <div className="mt-5">
              {stripError ? (
                <div className="rounded-2xl border border-red-200 bg-red-50 px-5 py-6 text-center">
                  <p className="text-sm text-red-700">{stripError}</p>
                  <button
                    type="button"
                    onClick={() => void loadStrip()}
                    className="mt-3 rounded-xl border border-red-300 bg-white px-3 py-2 text-sm font-semibold text-red-700"
                  >
                    Tentar novamente
                  </button>
                </div>
              ) : strip === null ? (
                <div className="flex items-center justify-center gap-2 py-10 text-sm text-slate-500">
                  <Spinner className="h-4 w-4" />
                  Buscando horários livres…
                </div>
              ) : slots.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center">
                  <p className="font-semibold text-slate-800">Sem horários livres neste dia</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {strip.some((day) => day.slots.length > 0)
                      ? 'Escolha outra data acima — os dias com vaga aparecem em destaque.'
                      : 'Não há vagas nas próximas semanas. Avance no calendário ou fale com o estabelecimento.'}
                  </p>
                </div>
              ) : (
                <>
                  <p className="mb-2 text-sm text-slate-600">{formatDateLong(date)}</p>
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {slots.map((slot) => {
                      const active = startTime === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => {
                            setStartTime(slot);
                            setStep(3);
                          }}
                          className="h-12 rounded-xl border text-sm font-bold tabular-nums transition active:scale-95"
                          style={
                            active
                              ? {
                                  backgroundColor: store.primaryColor,
                                  borderColor: store.primaryColor,
                                  color: contrastText(store.primaryColor),
                                }
                              : { backgroundColor: '#fff', borderColor: 'var(--color-slate-200)' }
                          }
                        >
                          {slot}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* Step 4 — contact details */}
        {step === 3 && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (canConfirm) void submit();
            }}
            className="space-y-4"
          >
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-semibold text-slate-900">{service?.name}</p>
              <p className="mt-0.5 text-sm text-slate-600">
                {formatDateLong(date)} às {startTime}
              </p>
              <p className="mt-0.5 text-sm text-slate-500">
                {professionalId === ANY
                  ? terms.anyProfessional
                  : eligible.find((pro) => pro.id === professionalId)?.name}
              </p>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Seu nome <span className="text-red-500">*</span>
              </span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Como podemos te chamar?"
                required
                autoComplete="name"
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                WhatsApp <span className="text-red-500">*</span>
              </span>
              <input
                value={phone}
                onChange={(event) => setPhone(maskPhoneInput(event.target.value))}
                placeholder="(11) 98888-7777"
                inputMode="tel"
                autoComplete="tel"
                required
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
              <span className="mt-1 block text-xs text-slate-500">
                É por aqui que você recebe a confirmação e o lembrete.
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                E-mail <span className="font-normal text-slate-400">(opcional)</span>
              </span>
              <input
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                type="email"
                autoComplete="email"
                placeholder="voce@exemplo.com"
                className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </label>

            {extraFieldDefs.map((field) => (
              <label key={field.id} className="block">
                <span className="mb-1.5 block text-sm font-medium text-slate-700">
                  {field.label}
                  {field.required && <span className="text-red-500"> *</span>}
                </span>
                {field.type === 'textarea' ? (
                  <textarea
                    value={extra[field.id] ?? ''}
                    onChange={(event) =>
                      setExtra((current) => ({ ...current, [field.id]: event.target.value }))
                    }
                    placeholder={field.placeholder}
                    required={field.required}
                    className="min-h-20 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                ) : (
                  <input
                    value={extra[field.id] ?? ''}
                    onChange={(event) =>
                      setExtra((current) => ({ ...current, [field.id]: event.target.value }))
                    }
                    placeholder={field.placeholder}
                    required={field.required}
                    className="h-12 w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
                  />
                )}
              </label>
            ))}

            <label className="block">
              <span className="mb-1.5 block text-sm font-medium text-slate-700">
                Alguma observação? <span className="font-normal text-slate-400">(opcional)</span>
              </span>
              <textarea
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Algo que o profissional precisa saber"
                className="min-h-20 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10"
              />
            </label>

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </form>
        )}
      </div>

      {/* Sticky action bar */}
      {step === 3 && (
        <div className="fixed inset-x-0 bottom-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur">
          <div className="mx-auto flex max-w-2xl items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-slate-500">{service?.name}</p>
              <p className="truncate text-sm font-bold text-slate-900">
                {formatDateLong(date)} · {startTime}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void submit()}
              disabled={!canConfirm || submitting}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl px-6 text-sm font-bold transition disabled:opacity-50"
              style={{
                backgroundColor: store.primaryColor,
                color: contrastText(store.primaryColor),
              }}
            >
              {submitting ? <Spinner className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
              Confirmar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function groupByCategory(services: PublicStorePayload['services']) {
  const groups = new Map<string, PublicStorePayload['services']>();
  for (const service of services) {
    const key = service.category.trim();
    groups.set(key, [...(groups.get(key) ?? []), service]);
  }
  return [...groups.entries()];
}

function SelectableRow({
  selected,
  color,
  onClick,
  title,
  subtitle,
  avatar,
}: {
  selected: boolean;
  color: string;
  onClick: () => void;
  title: string;
  subtitle?: string;
  avatar: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-2xl border bg-white px-4 py-3.5 text-left transition hover:shadow-sm active:scale-[0.995]"
      style={{ borderColor: selected ? color : 'var(--color-slate-200)' }}
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full bg-slate-100">
        {avatar}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-slate-900">{title}</span>
        {subtitle && <span className="mt-0.5 block text-sm text-slate-500">{subtitle}</span>}
      </span>
      {selected && <CheckIcon className="h-5 w-5 shrink-0" style={{ color }} />}
    </button>
  );
}

function DayStrip({
  days,
  from,
  selected,
  color,
  today,
  horizonDays,
  onSelect,
  onShift,
}: {
  days: DayAvailability[] | null;
  from: string;
  selected: string;
  color: string;
  today: string;
  horizonDays: number;
  onSelect: (date: string) => void;
  onShift: (direction: number) => void;
}) {
  const dates = Array.from({ length: STRIP_DAYS }, (_, index) => addDays(from, index));
  const canGoBack = from > today;

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onShift(-1)}
          disabled={!canGoBack}
          className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-200 disabled:opacity-30"
          aria-label="Semanas anteriores"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
        <p className="text-sm font-medium text-slate-600">Escolha o dia</p>
        <button
          type="button"
          onClick={() => onShift(1)}
          className="rotate-180 rounded-lg p-2 text-slate-500 transition hover:bg-slate-200"
          aria-label="Próximas semanas"
        >
          <ChevronLeftIcon className="h-4 w-4" />
        </button>
      </div>

      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {dates.map((item) => {
          const info = days?.find((day) => day.date === item);
          const loading = days === null;
          const free = (info?.slots.length ?? 0) > 0;
          const beyondHorizon = daysAhead(today, item) > horizonDays;
          const disabled = !loading && (!free || beyondHorizon);
          const active = selected === item;
          const [, month, day] = item.split('-');

          return (
            <button
              key={item}
              type="button"
              onClick={() => onSelect(item)}
              disabled={disabled}
              className="flex h-[68px] w-14 shrink-0 flex-col items-center justify-center rounded-xl border transition disabled:opacity-35"
              style={
                active
                  ? { backgroundColor: color, borderColor: color, color: contrastText(color) }
                  : { backgroundColor: '#fff', borderColor: 'var(--color-slate-200)' }
              }
            >
              <span className="text-[10px] font-semibold uppercase opacity-70">
                {WEEKDAY_SHORT[WEEKDAY_KEYS[weekdayIndexOfDate(item)]]}
              </span>
              <span className="text-lg font-bold tabular-nums leading-tight">{day}</span>
              <span className="text-[10px] tabular-nums opacity-60">{month}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function daysAhead(from: string, to: string): number {
  const [fy, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}
