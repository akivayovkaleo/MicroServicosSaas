'use client';

import { useState } from 'react';

import { ConfirmDialog } from '@/components/ui/modal';
import { Badge, Button, Spinner } from '@/components/ui';
import { CheckIcon, PhoneIcon, TrashIcon, WhatsAppIcon, XIcon } from '@/components/icons';
import { errorMessage } from '@/lib/client/api';
import { deleteAppointment, setAppointmentStatus } from '@/lib/client/data';
import { formatCurrency, formatPhoneBR, toE164 } from '@/lib/format';
import { remainingAmount } from '@/lib/payments';
import {
  APPOINTMENT_STATUS_LABELS,
  type Appointment,
  type AppointmentStatus,
} from '@/lib/types';

/**
 * One line of the agenda, with the three taps that run a shop day:
 * concluded, no-show, cancelled.
 */

const TONES: Record<AppointmentStatus, 'slate' | 'green' | 'amber' | 'red' | 'blue' | 'brand'> = {
  agendado: 'blue',
  confirmado: 'brand',
  concluido: 'green',
  cancelado: 'slate',
  no_show: 'amber',
};

export function AppointmentRow({
  appointment,
  storeId,
  onChanged,
  onDeleted,
}: {
  appointment: Appointment;
  storeId: string;
  onChanged: (appointment: Appointment) => void;
  onDeleted: (id: string) => void;
}) {
  const [busy, setBusy] = useState<AppointmentStatus | 'delete' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const isClosed = ['concluido', 'cancelado', 'no_show'].includes(appointment.status);

  async function setStatus(status: AppointmentStatus) {
    setBusy(status);
    setError(null);

    try {
      onChanged(await setAppointmentStatus(storeId, appointment.id, status));
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy('delete');
    setError(null);

    try {
      await deleteAppointment(storeId, appointment.id);
      onDeleted(appointment.id);
    } catch (caught) {
      setError(errorMessage(caught));
      setBusy(null);
      setConfirmingDelete(false);
    }
  }

  const whatsappHref = appointment.customerPhone
    ? `https://wa.me/${toE164(appointment.customerPhone)}`
    : null;

  return (
    <div className="px-4 py-3.5">
      <div className="flex items-start gap-3">
        <div className="w-14 shrink-0 text-center">
          <p className="text-base font-bold tabular-nums text-slate-900">{appointment.startTime}</p>
          <p className="text-xs tabular-nums text-slate-400">{appointment.endTime}</p>
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">{appointment.customerName}</p>
            <Badge tone={TONES[appointment.status]}>
              {APPOINTMENT_STATUS_LABELS[appointment.status]}
            </Badge>
            {appointment.source === 'link_publico' && (
              <span className="text-xs text-slate-400">via link</span>
            )}
          </div>

          <p className="mt-0.5 truncate text-sm text-slate-600">
            {appointment.serviceName}
            {appointment.professionalName && ` · ${appointment.professionalName}`}
            {appointment.servicePrice > 0 && ` · ${formatCurrency(appointment.servicePrice)}`}
          </p>

          {appointment.payment?.status === 'pago' && (
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800">
              <CheckIcon className="h-3.5 w-3.5" />
              {appointment.payment.kind === 'total'
                ? `Pago integralmente (${formatCurrency(appointment.payment.amount)})`
                : `Sinal de ${formatCurrency(appointment.payment.amount)} pago · falta ${formatCurrency(
                    remainingAmount(appointment.payment, appointment.servicePrice),
                  )}`}
            </p>
          )}

          {appointment.customerPhone && (
            <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1">
                <PhoneIcon className="h-3.5 w-3.5" />
                {formatPhoneBR(appointment.customerPhone)}
              </span>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                >
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                  Chamar no WhatsApp
                </a>
              )}
            </div>
          )}

          {Object.entries(appointment.extraFields).length > 0 && (
            <dl className="mt-1 space-y-0.5 text-xs text-slate-500">
              {Object.entries(appointment.extraFields).map(([key, value]) => (
                <div key={key} className="flex gap-1">
                  <dt className="font-medium capitalize">{key}:</dt>
                  <dd className="truncate">{value}</dd>
                </div>
              ))}
            </dl>
          )}

          {appointment.notes && (
            <p className="mt-1 rounded-lg bg-slate-50 px-2 py-1 text-xs text-slate-600">
              {appointment.notes}
            </p>
          )}

          {error && <p className="mt-1.5 text-xs text-red-600">{error}</p>}
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {busy && <Spinner className="h-4 w-4 text-slate-400" />}
          <button
            type="button"
            onClick={() => setConfirmingDelete(true)}
            disabled={busy !== null}
            aria-label={`Excluir agendamento de ${appointment.customerName}`}
            className="rounded-lg p-2 text-slate-300 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
          >
            <TrashIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 pl-0 sm:pl-[4.25rem]">
        {!isClosed && (
          <>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void setStatus('concluido')}
              disabled={busy !== null}
              className="!text-emerald-700 hover:!bg-emerald-50"
            >
              <CheckIcon className="h-4 w-4" />
              Concluído
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void setStatus('no_show')}
              disabled={busy !== null}
              className="!text-amber-700 hover:!bg-amber-50"
            >
              Não veio
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void setStatus('cancelado')}
              disabled={busy !== null}
              className="!text-red-700 hover:!bg-red-50"
            >
              <XIcon className="h-4 w-4" />
              Cancelar
            </Button>
          </>
        )}

        {isClosed && (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => void setStatus('agendado')}
            disabled={busy !== null}
          >
            Reabrir
          </Button>
        )}

      </div>

      <ConfirmDialog
        open={confirmingDelete}
        onClose={() => setConfirmingDelete(false)}
        onConfirm={() => void remove()}
        loading={busy === 'delete'}
        title="Excluir agendamento"
        message={`O agendamento de ${appointment.customerName} às ${appointment.startTime} será removido definitivamente. Para manter o histórico, prefira marcar como cancelado.`}
        confirmLabel="Excluir"
      />
    </div>
  );
}
