'use client';

import { useCallback, useEffect, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { Alert, Button, Field, Input, Select, Spinner, Textarea, Toggle } from '@/components/ui';
import { apiGet, apiPost, errorMessage } from '@/lib/client/api';
import { formatCurrency, formatDuration, maskPhoneInput } from '@/lib/format';
import { formatDateLong, todayInTimeZone } from '@/lib/scheduling/time';
import type { Appointment, Professional, Service, Store } from '@/lib/types';
import { getVertical } from '@/lib/verticals';

/**
 * Manual booking — the customer who phoned or walked in.
 *
 * It offers the same free slots the public page computes, so the two can never
 * disagree, but adds an override for the owner who needs to squeeze someone in
 * outside the usual rules.
 */
export function ManualBookingModal({
  open,
  onClose,
  store,
  services,
  professionals,
  initialDate,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  store: Store;
  services: Service[];
  professionals: Professional[];
  initialDate: string;
  onCreated: (appointment: Appointment) => void;
}) {
  const terms = getVertical(store.vertical).terms;
  const extraFieldDefs = getVertical(store.vertical).extraBookingFields;
  const activeServices = services.filter((service) => service.active);
  const activeProfessionals = professionals.filter((pro) => pro.active);

  const [serviceId, setServiceId] = useState('');
  const [professionalId, setProfessionalId] = useState('');
  const [date, setDate] = useState(initialDate);
  const [startTime, setStartTime] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [extraFields, setExtraFields] = useState<Record<string, string>>({});
  const [force, setForce] = useState(false);
  const [notify, setNotify] = useState(true);

  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Reset to a clean form every time the modal opens.
  useEffect(() => {
    if (!open) return;
    setServiceId(activeServices[0]?.id ?? '');
    setProfessionalId(activeProfessionals[0]?.id ?? '');
    setDate(initialDate || todayInTimeZone(store.timezone));
    setStartTime('');
    setCustomerName('');
    setCustomerPhone('');
    setNotes('');
    setExtraFields({});
    setForce(false);
    setNotify(true);
    setError(null);
    // The service/professional lists are stable while the modal is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialDate, store.timezone]);

  const loadSlots = useCallback(async () => {
    if (!open || !serviceId || !professionalId || !date) {
      setSlots(null);
      return;
    }
    setSlots(null);
    setSlotsError(null);

    try {
      const data = await apiGet<{ slots: string[] }>(
        `/api/admin/stores/${store.id}/availability?serviceId=${serviceId}` +
          `&professionalId=${professionalId}&date=${date}`,
      );
      setSlots(data.slots);
    } catch (caught) {
      setSlotsError(errorMessage(caught));
      setSlots([]);
    }
  }, [open, serviceId, professionalId, date, store.id]);

  useEffect(() => {
    void loadSlots();
  }, [loadSlots]);

  const service = activeServices.find((item) => item.id === serviceId);

  // A professional who does not perform the chosen service must not stay selected.
  const eligibleProfessionals = activeProfessionals.filter(
    (pro) => pro.serviceIds.length === 0 || !serviceId || pro.serviceIds.includes(serviceId),
  );

  useEffect(() => {
    if (!eligibleProfessionals.some((pro) => pro.id === professionalId)) {
      setProfessionalId(eligibleProfessionals[0]?.id ?? '');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serviceId]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (!startTime) {
      setError('Escolha um horário.');
      return;
    }
    setSubmitting(true);

    try {
      const data = await apiPost<{ appointment: Appointment }>(
        `/api/admin/stores/${store.id}/appointments`,
        {
          serviceId,
          professionalId,
          date,
          startTime,
          customerName: customerName.trim(),
          customerPhone,
          notes: notes.trim(),
          extraFields,
          force,
          notify,
        },
      );
      onCreated(data.appointment);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
      void loadSlots(); // The slot may have just been taken.
    }
  }

  const canSubmit =
    serviceId && professionalId && date && startTime && customerName.trim().length >= 2;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Novo agendamento"
      description="Para o cliente que ligou ou chegou sem passar pelo link."
      size="lg"
    >
      <form id="manual-booking" onSubmit={handleSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={terms.service} htmlFor="mb-service" required>
            <Select
              id="mb-service"
              value={serviceId}
              onChange={(event) => setServiceId(event.target.value)}
              required
            >
              {activeServices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {formatDuration(item.durationMinutes)}
                  {item.price > 0 && ` · ${formatCurrency(item.price)}`}
                </option>
              ))}
            </Select>
          </Field>

          <Field label={terms.professional} htmlFor="mb-professional" required>
            <Select
              id="mb-professional"
              value={professionalId}
              onChange={(event) => setProfessionalId(event.target.value)}
              required
            >
              {eligibleProfessionals.map((pro) => (
                <option key={pro.id} value={pro.id}>
                  {pro.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label="Data" htmlFor="mb-date" required>
          <Input
            id="mb-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            required
          />
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            Horário <span className="text-red-500">*</span>
          </p>

          {slots === null ? (
            <div className="flex items-center gap-2 py-3 text-sm text-slate-500">
              <Spinner className="h-4 w-4" />
              Buscando horários livres…
            </div>
          ) : slotsError ? (
            <Alert tone="error">{slotsError}</Alert>
          ) : slots.length === 0 ? (
            <Alert tone="warning">
              Nenhum horário livre em {formatDateLong(date)} para esta combinação.
              {!force && ' Ative "encaixar fora do horário" para marcar mesmo assim.'}
            </Alert>
          ) : (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
              {slots.map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setStartTime(slot)}
                  className={`h-10 rounded-xl border text-sm font-semibold tabular-nums transition ${
                    startTime === slot
                      ? 'border-brand-600 bg-brand-600 text-white'
                      : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          )}

          {force && (
            <div className="mt-3">
              <Field label="Horário manual" htmlFor="mb-force-time" hint="Formato 24h, ex.: 19:30.">
                <Input
                  id="mb-force-time"
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Nome do cliente" htmlFor="mb-name" required>
            <Input
              id="mb-name"
              value={customerName}
              onChange={(event) => setCustomerName(event.target.value)}
              placeholder="Ana Souza"
              required
            />
          </Field>

          <Field label="WhatsApp" htmlFor="mb-phone" required hint="Usado para a confirmação.">
            <Input
              id="mb-phone"
              inputMode="tel"
              value={customerPhone}
              onChange={(event) => setCustomerPhone(maskPhoneInput(event.target.value))}
              placeholder="(11) 98888-7777"
              required
            />
          </Field>
        </div>

        {extraFieldDefs.map((field) => (
          <Field key={field.id} label={field.label} htmlFor={`mb-${field.id}`} required={field.required}>
            {field.type === 'textarea' ? (
              <Textarea
                id={`mb-${field.id}`}
                value={extraFields[field.id] ?? ''}
                onChange={(event) =>
                  setExtraFields((current) => ({ ...current, [field.id]: event.target.value }))
                }
                placeholder={field.placeholder}
              />
            ) : (
              <Input
                id={`mb-${field.id}`}
                value={extraFields[field.id] ?? ''}
                onChange={(event) =>
                  setExtraFields((current) => ({ ...current, [field.id]: event.target.value }))
                }
                placeholder={field.placeholder}
              />
            )}
          </Field>
        ))}

        <Field label="Observação" htmlFor="mb-notes">
          <Textarea
            id="mb-notes"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            placeholder="Alergia a amônia, chega 10 min antes…"
            className="min-h-16"
          />
        </Field>

        <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <label className="flex items-center gap-3">
            <Toggle checked={notify} onChange={setNotify} label="Enviar confirmação por WhatsApp" />
            <span className="text-sm text-slate-700">Enviar confirmação por WhatsApp</span>
          </label>

          <label className="flex items-start gap-3">
            <Toggle checked={force} onChange={setForce} label="Encaixar fora do horário" />
            <span className="text-sm text-slate-700">
              Encaixar fora do horário
              <span className="block text-xs text-slate-500">
                Ignora expediente e antecedência mínima. Conflito com outro agendamento continua
                bloqueado.
              </span>
            </span>
          </label>
        </div>

        {service && startTime && (
          <Alert tone="info">
            {service.name} · {formatDateLong(date)} às {startTime} ·{' '}
            {formatDuration(service.durationMinutes)}
          </Alert>
        )}

        {error && <Alert tone="error">{error}</Alert>}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Cancelar
          </Button>
          <Button type="submit" loading={submitting} disabled={!canSubmit}>
            Agendar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
