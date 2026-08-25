'use client';

import { useCallback, useEffect, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { WhatsAppIcon } from '@/components/icons';
import { Alert, Badge, Button, Field, Spinner, Textarea, Toggle } from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import { fetchCustomerHistory, updateCustomer } from '@/lib/client/data';
import { formatCurrency, formatPhoneBR, toE164 } from '@/lib/format';
import { formatDateBR } from '@/lib/scheduling/time';
import { APPOINTMENT_STATUS_LABELS, type Appointment, type Customer } from '@/lib/types';

/** One customer: their contact details, the owner's private notes, and history. */
export function CustomerDetailModal({
  open,
  customer,
  storeId,
  onClose,
  onUpdated,
}: {
  open: boolean;
  customer: Customer;
  storeId: string;
  onClose: () => void;
  onUpdated: (customer: Customer) => void;
}) {
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [notes, setNotes] = useState(customer.notes);
  const [blocked, setBlocked] = useState(customer.blocked);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const load = useCallback(async () => {
    setError(null);
    setAppointments(null);

    try {
      const data = await fetchCustomerHistory(storeId, customer.id);
      setAppointments(data.appointments);
      setNotes(data.customer.notes);
      setBlocked(data.customer.blocked);
    } catch (caught) {
      setError(errorMessage(caught));
      setAppointments([]);
    }
  }, [storeId, customer.id]);

  useEffect(() => {
    if (open) void load();
  }, [open, load]);

  async function saveNotes() {
    setSaving(true);
    setError(null);

    try {
      onUpdated(await updateCustomer(storeId, customer.id, { notes: notes.trim(), blocked }));
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  const spent = (appointments ?? [])
    .filter((item) => item.status === 'concluido')
    .reduce((total, item) => total + item.servicePrice, 0);

  return (
    <Modal open={open} onClose={onClose} title={customer.name} size="lg">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-slate-600">{formatPhoneBR(customer.phone)}</p>
          {customer.email && <p className="text-sm text-slate-500">{customer.email}</p>}
          {customer.phone && (
            <a
              href={`https://wa.me/${toE164(customer.phone)}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white transition hover:bg-emerald-700"
            >
              <WhatsAppIcon className="h-4 w-4" />
              WhatsApp
            </a>
          )}
        </div>

        {spent > 0 && (
          <div className="rounded-xl bg-slate-50 px-4 py-3">
            <p className="text-xs font-medium text-slate-500">Total em atendimentos concluídos</p>
            <p className="text-lg font-bold text-slate-900">{formatCurrency(spent)}</p>
          </div>
        )}

        <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
          <Toggle checked={blocked} onChange={setBlocked} label="Marcar como inadimplente" />
          <span>
            <span className="block text-sm font-medium text-slate-800">
              Marcar como inadimplente
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              Aparece destacado na agenda. Use para quem falta sem avisar ou deixa conta em aberto.
            </span>
          </span>
        </label>

        <Field label="Anotações internas" htmlFor="cd-notes" hint="Só você vê isso.">
          <Textarea
            id="cd-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Prefere a Bianca, alergia a amônia, sempre atrasa 10 min…"
            className="min-h-20"
          />
        </Field>

        <div className="flex items-center gap-3">
          <Button size="sm" onClick={() => void saveNotes()} loading={saving}>
            Salvar alterações
          </Button>
          {saved && <span className="text-sm text-emerald-600">Salvo</span>}
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        <div>
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Histórico</h3>

          {appointments === null ? (
            <div className="flex items-center gap-2 py-4 text-sm text-slate-500">
              <Spinner className="h-4 w-4" />
              Carregando histórico…
            </div>
          ) : appointments.length === 0 ? (
            <p className="py-4 text-sm text-slate-500">Nenhum agendamento registrado ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200">
              {appointments.map((appointment) => (
                <li key={appointment.id} className="flex items-center gap-3 px-3 py-2.5">
                  <div className="w-24 shrink-0">
                    <p className="text-sm font-semibold tabular-nums text-slate-800">
                      {formatDateBR(appointment.date)}
                    </p>
                    <p className="text-xs tabular-nums text-slate-400">{appointment.startTime}</p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-700">{appointment.serviceName}</p>
                    <p className="truncate text-xs text-slate-500">
                      {appointment.professionalName}
                    </p>
                  </div>
                  <Badge
                    tone={
                      appointment.status === 'concluido'
                        ? 'green'
                        : appointment.status === 'no_show'
                          ? 'amber'
                          : appointment.status === 'cancelado'
                            ? 'slate'
                            : 'blue'
                    }
                  >
                    {APPOINTMENT_STATUS_LABELS[appointment.status]}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
