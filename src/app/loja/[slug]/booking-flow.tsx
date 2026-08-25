'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { Checkout, type CheckoutResult } from './checkout';
import { CheckIcon, ChevronLeftIcon, ClockIcon } from '@/components/icons';
import { Spinner } from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import {
  fetchPublicAvailability,
  submitPublicBooking,
  type PublicBookingResult,
} from '@/lib/client/data';
import {
  contrastText,
  formatCurrency,
  formatDuration,
  initials,
  isValidPhoneBR,
  maskPhoneInput,
} from '@/lib/format';
import { depositAmount, requiresDeposit } from '@/lib/payments';
import type { DayAvailability, PublicStorePayload } from '@/lib/public-types';
import { addDays, formatDateLong, todayInTimeZone, weekdayIndexOfDate } from '@/lib/scheduling/time';
import { WEEKDAY_KEYS, WEEKDAY_SHORT } from '@/lib/types';

/**
 * Assistente de agendamento.
 *
 * Uma decisão por tela, resumo do que já foi escolhido e um voltar que nunca
 * perde as respostas anteriores — isso é preenchido no celular, quase sempre
 * com uma mão só. Quando o serviço exige sinal, entra um quinto passo de
 * pagamento antes de a reserva existir.
 */

const ANY = 'any';
const STRIP_DAYS = 14;

type Step = 0 | 1 | 2 | 3 | 4;

export function BookingFlow({
  payload,
  initialServiceId,
  onExit,
  onBooked,
}: {
  payload: PublicStorePayload;
  initialServiceId?: string;
  /** Volta para a landing page. */
  onExit: () => void;
  onBooked: (result: PublicBookingResult) => void;
}) {
  const { store, services, professionals, terms, extraFields: extraFieldDefs } = payload;

  const today = useMemo(() => todayInTimeZone(store.timezone), [store.timezone]);

  const [step, setStep] = useState<Step>(initialServiceId ? 1 : 0);
  const [serviceId, setServiceId] = useState(initialServiceId ?? '');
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

  const service = services.find((item) => item.id === serviceId);
  const needsDeposit = service ? requiresDeposit(service) : false;

  const brandStyle = {
    '--brand': store.primaryColor,
    '--brand-contrast': contrastText(store.primaryColor),
  } as React.CSSProperties;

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
      setStrip(
        await fetchPublicAvailability({
          slug: store.slug,
          serviceId,
          professionalId,
          date: stripFrom,
          days: STRIP_DAYS,
        }),
      );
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
   * Cai em um dia que tem vaga.
   *
   * "Hoje" muitas vezes já fechou ou está lotado, e quem abre o link e lê "sem
   * horários livres" costuma fechar a aba. Então o primeiro dia com vaga é
   * escolhido sozinho — até o cliente escolher um, e aí a escolha dele manda.
   */
  useEffect(() => {
    if (!strip || dateTouched) return;
    if ((strip.find((day) => day.date === date)?.slots.length ?? 0) > 0) return;

    const firstFree = strip.find((day) => day.slots.length > 0);
    if (firstFree && firstFree.date !== date) setDate(firstFree.date);
  }, [strip, date, dateTouched]);

  useEffect(() => {
    setStartTime('');
  }, [date, professionalId, serviceId]);

  async function submit(payment: CheckoutResult | null) {
    setError(null);
    setSubmitting(true);

    try {
      const result = await submitPublicBooking({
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
        payment,
      });
      onBooked(result);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
      void loadStrip(); // o horário pode ter sido tomado nesse meio-tempo
    }
  }

  const missingExtra = extraFieldDefs.some(
    (field) => field.required && !(extra[field.id] ?? '').trim(),
  );
  const canProceed =
    name.trim().length >= 2 && isValidPhoneBR(phone) && Boolean(startTime) && !missingExtra;

  const stepTitles = [
    terms.servicePlural,
    terms.professionalStep,
    'Escolha o horário',
    'Seus dados',
    'Pagamento',
  ];

  function goBack() {
    if (step === 0) {
      onExit();
      return;
    }
    // Sem sinal não existe passo de pagamento; voltar de lá é voltar aos dados.
    setStep((current) => (current - 1) as Step);
  }

  return (
    <div style={brandStyle} className="min-h-screen bg-slate-50 pb-28">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={goBack}
            aria-label="Voltar"
            className="-ml-2 rounded-lg p-2 text-slate-500 transition hover:bg-slate-100"
          >
            <ChevronLeftIcon className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{store.name}</p>
            <p className="truncate text-xs text-slate-500">{stepTitles[step]}</p>
          </div>
        </div>

        <div className="mx-auto flex max-w-2xl gap-1.5 px-4 pb-3" aria-hidden="true">
          {stepTitles.slice(0, needsDeposit ? 5 : 4).map((title, index) => (
            <div
              key={title}
              className="h-1.5 flex-1 rounded-full transition"
              style={{
                backgroundColor: index <= step ? store.primaryColor : 'var(--color-slate-200)',
              }}
            />
          ))}
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-4 pt-5">
        <h2 className="mb-3 text-lg font-bold text-slate-900">{stepTitles[step]}</h2>

        {/* -------------------------------------------------- 1. serviço */}
        {step === 0 && (
          <div className="space-y-4">
            {groupByCategory(services).map(([category, items]) => (
              <section key={category}>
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
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <ClockIcon className="h-3.5 w-3.5" />
                            {formatDuration(item.durationMinutes)}
                          </span>
                          {depositAmount(item) > 0 && (
                            <span
                              className="rounded-full px-2 py-0.5 font-medium"
                              style={{
                                backgroundColor: `${store.primaryColor}15`,
                                color: store.primaryColor,
                              }}
                            >
                              Sinal {formatCurrency(depositAmount(item))}
                            </span>
                          )}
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
            ))}
          </div>
        )}

        {/* --------------------------------------------- 2. profissional */}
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

        {/* ------------------------------------------------- 3. horário */}
        {step === 2 && (
          <div>
            <DayStrip
              days={strip}
              from={stripFrom}
              selected={date}
              color={store.primaryColor}
              today={today}
              horizonDays={store.bookingHorizonDays}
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
                    {slots.map((slot) => (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => {
                          setStartTime(slot);
                          setStep(3);
                        }}
                        className="h-12 rounded-xl border text-sm font-bold tabular-nums transition active:scale-95"
                        style={
                          startTime === slot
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
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        )}

        {/* --------------------------------------------------- 4. dados */}
        {step === 3 && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (!canProceed) return;
              if (needsDeposit) setStep(4);
              else void submit(null);
            }}
            className="space-y-4"
          >
            <Summary
              service={service?.name ?? ''}
              date={formatDateLong(date)}
              time={startTime}
              professional={
                professionalId === ANY
                  ? terms.anyProfessional
                  : (eligible.find((pro) => pro.id === professionalId)?.name ?? '')
              }
            />

            <TextField
              label="Seu nome"
              required
              value={name}
              onChange={setName}
              placeholder="Como podemos te chamar?"
              autoComplete="name"
            />
            <TextField
              label="WhatsApp"
              required
              value={phone}
              onChange={(value) => setPhone(maskPhoneInput(value))}
              placeholder="(11) 98888-7777"
              autoComplete="tel"
              inputMode="tel"
              hint="É por aqui que você recebe a confirmação e o lembrete."
            />
            <TextField
              label="E-mail"
              value={email}
              onChange={setEmail}
              placeholder="voce@exemplo.com"
              autoComplete="email"
              type="email"
              optional
            />

            {extraFieldDefs.map((field) => (
              <TextField
                key={field.id}
                label={field.label}
                required={field.required}
                value={extra[field.id] ?? ''}
                onChange={(value) => setExtra((current) => ({ ...current, [field.id]: value }))}
                placeholder={field.placeholder}
                multiline={field.type === 'textarea'}
              />
            ))}

            <TextField
              label="Alguma observação?"
              value={notes}
              onChange={setNotes}
              placeholder="Algo que o profissional precisa saber"
              multiline
              optional
            />

            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </form>
        )}

        {/* ----------------------------------------------- 5. pagamento */}
        {step === 4 && service && (
          <>
            <Checkout
              store={store}
              service={service}
              submitting={submitting}
              onBack={() => setStep(3)}
              onConfirm={(result) => void submit(result)}
            />
            {error && (
              <div className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}
          </>
        )}
      </div>

      {/* Barra de ação fixa, só no passo dos dados. */}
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
              onClick={() => {
                if (!canProceed) return;
                if (needsDeposit) setStep(4);
                else void submit(null);
              }}
              disabled={!canProceed || submitting}
              className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl px-6 text-sm font-bold transition disabled:opacity-50"
              style={{
                backgroundColor: store.primaryColor,
                color: contrastText(store.primaryColor),
              }}
            >
              {submitting ? <Spinner className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
              {needsDeposit ? 'Ir para o pagamento' : 'Confirmar'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Summary({
  service,
  date,
  time,
  professional,
}: {
  service: string;
  date: string;
  time: string;
  professional: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-sm font-semibold text-slate-900">{service}</p>
      <p className="mt-0.5 text-sm text-slate-600">
        {date} às {time}
      </p>
      <p className="mt-0.5 text-sm text-slate-500">{professional}</p>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  required,
  optional,
  hint,
  multiline,
  ...rest
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  optional?: boolean;
  hint?: string;
  multiline?: boolean;
  type?: string;
  autoComplete?: string;
  inputMode?: 'tel' | 'text' | 'email';
}) {
  const shared =
    'w-full rounded-xl border border-slate-300 bg-white px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10';

  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-medium text-slate-700">
        {label}
        {required && <span className="text-red-500"> *</span>}
        {optional && <span className="font-normal text-slate-400"> (opcional)</span>}
      </span>

      {multiline ? (
        <textarea
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          className={`${shared} min-h-20 py-3`}
        />
      ) : (
        <input
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required={required}
          className={`${shared} h-12`}
          {...rest}
        />
      )}

      {hint && <span className="mt-1 block text-xs text-slate-500">{hint}</span>}
    </label>
  );
}

function groupByCategory(
  services: PublicStorePayload['services'],
): Array<[string, PublicStorePayload['services']]> {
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

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => onShift(-1)}
          disabled={from <= today}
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
