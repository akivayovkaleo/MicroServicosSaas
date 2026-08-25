'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';

import { AppointmentRow } from '@/components/appointment-row';
import { ManualBookingModal } from '@/components/manual-booking-modal';
import { ShareLinkCard } from '@/components/share-link-card';
import { useStore } from '@/components/store-provider';
import { CalendarIcon, ChevronLeftIcon, ChevronRightIcon, PlusIcon } from '@/components/icons';
import {
  Alert,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  SkeletonList,
} from '@/components/ui';
import { apiGet, errorMessage } from '@/lib/client/api';
import { formatCurrency } from '@/lib/format';
import {
  addDays,
  formatDateLong,
  startOfWeek,
  todayInTimeZone,
} from '@/lib/scheduling/time';
import type { Appointment } from '@/lib/types';
import { WEEKDAY_SHORT, WEEKDAY_KEYS } from '@/lib/types';

type View = 'dia' | 'semana';

/**
 * The agenda — the screen the owner keeps open all day.
 *
 * Deliberately a list, not a calendar grid: on a phone behind the counter, a
 * list of "who is next, and what do I tap when they arrive" beats a
 * time-grid layout.
 */
export default function AgendaPage() {
  const { store, services, professionals, vertical, reload } = useStore();
  const searchParams = useSearchParams();

  const timezone = store?.timezone ?? 'America/Sao_Paulo';
  const today = useMemo(() => todayInTimeZone(timezone), [timezone]);

  const [view, setView] = useState<View>('dia');
  const [date, setDate] = useState(today);
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [booking, setBooking] = useState(false);

  const isNewStore = searchParams.get('novo') === '1';

  const range = useMemo(() => {
    if (view === 'dia') return { from: date, to: date };
    const from = startOfWeek(date);
    return { from, to: addDays(from, 6) };
  }, [view, date]);

  const load = useCallback(async () => {
    if (!store) return;
    setError(null);
    setAppointments(null);

    try {
      const data = await apiGet<{ appointments: Appointment[] }>(
        `/api/admin/stores/${store.id}/appointments?from=${range.from}&to=${range.to}`,
      );
      setAppointments(data.appointments);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [store, range.from, range.to]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => (appointments ?? []).filter((item) => item.status !== 'cancelado'),
    [appointments],
  );

  const stats = useMemo(() => {
    const active = visible.length;
    const done = visible.filter((item) => item.status === 'concluido').length;
    const revenue = visible
      .filter((item) => item.status === 'concluido')
      .reduce((total, item) => total + item.servicePrice, 0);
    return { active, done, revenue };
  }, [visible]);

  const byDay = useMemo(() => {
    const groups = new Map<string, Appointment[]>();
    for (const appointment of visible) {
      const list = groups.get(appointment.date) ?? [];
      list.push(appointment);
      groups.set(appointment.date, list);
    }
    return groups;
  }, [visible]);

  const days = useMemo(() => {
    if (view === 'dia') return [date];
    return Array.from({ length: 7 }, (_, index) => addDays(range.from, index));
  }, [view, date, range.from]);

  function shift(direction: number) {
    setDate((current) => addDays(current, view === 'dia' ? direction : direction * 7));
  }

  const needsSetup = services.length === 0 || professionals.length === 0;

  /** Names only what is actually still missing, so the warning stays useful. */
  const setupMessage = (() => {
    if (services.length === 0 && professionals.length === 0) {
      return `Cadastre pelo menos um ${vertical.terms.service} e um ${vertical.terms.professional} para liberar seu link público.`;
    }
    if (services.length === 0) {
      return `Cadastre pelo menos um ${vertical.terms.service} para liberar seu link público.`;
    }
    return `Cadastre pelo menos um ${vertical.terms.professional} para liberar seu link público.`;
  })();

  return (
    <>
      <PageHeader
        title="Agenda"
        description={
          view === 'dia'
            ? formatDateLong(date)
            : `${formatDateLong(range.from)} — ${formatDateLong(range.to)}`
        }
        action={
          <Button onClick={() => setBooking(true)} disabled={needsSetup}>
            <PlusIcon className="h-4 w-4" />
            Novo agendamento
          </Button>
        }
      />

      {isNewStore && (
        <div className="mb-4">
          <Alert tone="success">
            Estabelecimento criado! {needsSetup ? setupMessage : 'Compartilhe seu link para começar a receber agendamentos.'}
          </Alert>
        </div>
      )}

      {needsSetup && (
        <div className="mb-4">
          <Alert tone="warning">{setupMessage}</Alert>
        </div>
      )}

      <div className="mb-4">
        <ShareLinkCard slug={store?.slug ?? ''} />
      </div>

      {/* Period controls */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => shift(-1)}
            aria-label="Período anterior"
            className="rounded-xl border border-slate-300 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronLeftIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setDate(today)}
            className="h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => shift(1)}
            aria-label="Próximo período"
            className="rounded-xl border border-slate-300 bg-white p-2.5 text-slate-600 transition hover:bg-slate-50"
          >
            <ChevronRightIcon className="h-4 w-4" />
          </button>

          <input
            type="date"
            value={date}
            onChange={(event) => event.target.value && setDate(event.target.value)}
            aria-label="Escolher data"
            className="ml-1 h-10 rounded-xl border border-slate-300 bg-white px-3 text-sm text-slate-700"
          />
        </div>

        <div className="flex rounded-xl border border-slate-300 bg-white p-1">
          {(['dia', 'semana'] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setView(option)}
              className={`h-8 rounded-lg px-3 text-sm font-semibold capitalize transition ${
                view === option ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50'
              }`}
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      {/* Day summary */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        <Card className="px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Agendamentos</p>
          <p className="mt-0.5 text-xl font-bold text-slate-900">{stats.active}</p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Concluídos</p>
          <p className="mt-0.5 text-xl font-bold text-slate-900">{stats.done}</p>
        </Card>
        <Card className="px-4 py-3">
          <p className="text-xs font-medium text-slate-500">Faturado</p>
          <p className="mt-0.5 text-xl font-bold text-emerald-600">
            {formatCurrency(stats.revenue)}
          </p>
        </Card>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : appointments === null ? (
        <Card>
          <SkeletonList rows={4} />
        </Card>
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarIcon className="mx-auto h-10 w-10" />}
            title="Nenhum agendamento neste período"
            message={
              needsSetup
                ? setupMessage
                : 'Compartilhe seu link de agendamento ou marque um horário manualmente.'
            }
            action={
              !needsSetup && (
                <Button onClick={() => setBooking(true)}>
                  <PlusIcon className="h-4 w-4" />
                  Novo agendamento
                </Button>
              )
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {days.map((day) => {
            const items = byDay.get(day) ?? [];
            if (view === 'semana' && items.length === 0) return null;

            return (
              <section key={day}>
                {view === 'semana' && (
                  <h2 className="mb-2 flex items-baseline gap-2 text-sm font-semibold text-slate-700">
                    <span className="rounded-md bg-slate-200 px-1.5 py-0.5 text-xs uppercase text-slate-600">
                      {WEEKDAY_SHORT[WEEKDAY_KEYS[new Date(`${day}T12:00:00Z`).getUTCDay()]]}
                    </span>
                    {formatDateLong(day)}
                    <span className="font-normal text-slate-400">
                      · {items.length} {items.length === 1 ? 'horário' : 'horários'}
                    </span>
                  </h2>
                )}

                <Card className="divide-y divide-slate-200">
                  {items.map((appointment) => (
                    <AppointmentRow
                      key={appointment.id}
                      appointment={appointment}
                      storeId={store!.id}
                      onChanged={(updated) =>
                        setAppointments((current) =>
                          (current ?? []).map((item) =>
                            item.id === updated.id ? updated : item,
                          ),
                        )
                      }
                      onDeleted={(id) =>
                        setAppointments((current) =>
                          (current ?? []).filter((item) => item.id !== id),
                        )
                      }
                    />
                  ))}
                </Card>
              </section>
            );
          })}
        </div>
      )}

      {store && (
        <ManualBookingModal
          open={booking}
          onClose={() => setBooking(false)}
          store={store}
          services={services}
          professionals={professionals}
          initialDate={date}
          onCreated={() => {
            setBooking(false);
            void load();
            void reload();
          }}
        />
      )}
    </>
  );
}
