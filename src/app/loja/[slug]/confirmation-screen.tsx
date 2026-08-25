'use client';

import { CalendarIcon, CheckIcon, MapPinIcon, WhatsAppIcon } from '@/components/icons';
import type { PublicBookingResult } from '@/lib/client/data';
import type { PublicStore } from '@/lib/public-types';
import { contrastText, formatCurrency, toE164 } from '@/lib/format';
import { remainingAmount } from '@/lib/payments';
import { formatDateLong } from '@/lib/scheduling/time';

/**
 * Post-booking screen.
 *
 * It gives the customer the two things they want next — proof of the booking
 * and a way to add it to their calendar — and tells them honestly whether the
 * WhatsApp confirmation actually went out.
 */
export function ConfirmationScreen({
  store,
  terms,
  result,
  onRestart,
}: {
  store: PublicStore;
  terms: { appointment: string; locationNoun: string };
  result: PublicBookingResult;
  onRestart: () => void;
}) {
  const { appointment } = result;
  const payment = appointment.payment;
  const remaining = remainingAmount(payment, appointment.servicePrice);

  // A data: URL keeps this working with no server round trip and no library.
  const calendarUrl = buildIcsDataUrl({
    title: `${appointment.serviceName} — ${store.name}`,
    date: appointment.date,
    startTime: appointment.startTime,
    endTime: appointment.endTime,
    location: store.address,
    description: `Com ${appointment.professionalName}.`,
  });

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <span
          className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full"
          style={{
            backgroundColor: store.primaryColor,
            color: contrastText(store.primaryColor),
          }}
        >
          <CheckIcon className="h-8 w-8" />
        </span>

        <h1 className="text-xl font-bold text-slate-900">
          {appointment.customerName.split(' ')[0]}, está marcado!
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Seu {terms.appointment} em {store.name} foi confirmado.
        </p>

        <dl className="mt-6 space-y-3 rounded-2xl bg-slate-50 p-4 text-left">
          <Row label="Serviço" value={appointment.serviceName} />
          <Row label="Profissional" value={appointment.professionalName} />
          <Row label="Data" value={formatDateLong(appointment.date)} />
          <Row label="Horário" value={`${appointment.startTime} — ${appointment.endTime}`} />
          {store.address && <Row label="Onde" value={store.address} />}
        </dl>

        {payment?.status === 'pago' && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-left">
            <p className="flex items-center gap-2 text-sm font-semibold text-emerald-900">
              <CheckIcon className="h-4 w-4" />
              {payment.kind === 'total' ? 'Pagamento confirmado' : 'Sinal confirmado'}
            </p>
            <p className="mt-1 text-sm text-emerald-800">
              {payment.kind === 'total'
                ? `Você pagou ${formatCurrency(payment.amount)}. No dia é só chegar.`
                : `Você pagou ${formatCurrency(payment.amount)} para reservar. Faltam ${formatCurrency(remaining)} no atendimento.`}
            </p>
            <p className="mt-1.5 text-xs text-emerald-700">Comprovante: {payment.reference}</p>
          </div>
        )}

        <div className="mt-5 space-y-2">
          <a
            href={calendarUrl}
            download={`agendamento-${appointment.date}.ics`}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition"
            style={{
              backgroundColor: store.primaryColor,
              color: contrastText(store.primaryColor),
            }}
          >
            <CalendarIcon className="h-4 w-4" />
            Adicionar à agenda
          </a>

          {store.whatsapp && (
            <a
              href={`https://wa.me/${toE164(store.whatsapp)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <WhatsAppIcon className="h-4 w-4 text-emerald-600" />
              Falar com {store.name}
            </a>
          )}

          {store.address && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`}
              target="_blank"
              rel="noreferrer"
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              <MapPinIcon className="h-4 w-4 text-slate-400" />
              Como chegar
            </a>
          )}
        </div>

        <p className="mt-5 text-xs text-slate-500">
          {result.whatsappSent
            ? 'Enviamos a confirmação no seu WhatsApp. Você receberá um lembrete antes do horário.'
            : 'Guarde os dados acima. Se precisar remarcar, entre em contato com o estabelecimento.'}
        </p>
      </div>

      <button
        type="button"
        onClick={onRestart}
        className="mt-5 text-center text-sm text-slate-500 transition hover:text-slate-800"
      >
        Fazer outro agendamento
      </button>
    </main>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="shrink-0 text-sm text-slate-500">{label}</dt>
      <dd className="text-right text-sm font-semibold text-slate-900">{value}</dd>
    </div>
  );
}

/**
 * Minimal .ics file as a data URL.
 *
 * The times are written as local ("floating") values with no timezone, which
 * is what a phone calendar interprets in the device's own timezone — the right
 * behaviour for a customer standing in the same city as the shop.
 */
function buildIcsDataUrl(event: {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
}): string {
  const stamp = (time: string) => `${event.date.replace(/-/g, '')}T${time.replace(':', '')}00`;
  const escape = (value: string) => value.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Agenda//Agendamento//PT-BR',
    'BEGIN:VEVENT',
    `UID:${stamp(event.startTime)}-${Math.random().toString(36).slice(2)}@agenda`,
    `DTSTART:${stamp(event.startTime)}`,
    `DTEND:${stamp(event.endTime)}`,
    `SUMMARY:${escape(event.title)}`,
    event.location ? `LOCATION:${escape(event.location)}` : '',
    `DESCRIPTION:${escape(event.description)}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ].filter(Boolean);

  return `data:text/calendar;charset=utf-8,${encodeURIComponent(lines.join('\r\n'))}`;
}
