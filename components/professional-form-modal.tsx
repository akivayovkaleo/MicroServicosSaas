'use client';

import { useEffect, useState } from 'react';

import { BusinessHoursEditor } from '@/components/business-hours-editor';
import { ImageUploadField } from '@/components/image-upload-field';
import { Modal } from '@/components/ui/modal';
import { Alert, Button, Field, Input, Toggle } from '@/components/ui';
import { apiPatch, apiPost, errorMessage } from '@/lib/client/api';
import type { BusinessHours, Professional, Service, Store } from '@/lib/types';

/**
 * Create/edit form for a professional.
 *
 * The service checkboxes and the optional personal schedule are what make the
 * "any professional" option on the public page actually correct.
 */
export function ProfessionalFormModal({
  open,
  professional,
  store,
  services,
  termProfessional,
  onClose,
  onSaved,
}: {
  open: boolean;
  professional: Professional | null;
  store: Store;
  services: Service[];
  termProfessional: string;
  onClose: () => void;
  onSaved: (professional: Professional) => void;
}) {
  const [name, setName] = useState('');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [serviceIds, setServiceIds] = useState<string[]>([]);
  const [customHours, setCustomHours] = useState(false);
  const [workingHours, setWorkingHours] = useState<BusinessHours>(store.businessHours);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(professional?.name ?? '');
    setPhotoUrl(professional?.photoUrl ?? null);
    setServiceIds(professional?.serviceIds ?? services.map((service) => service.id));
    setCustomHours(Boolean(professional?.workingHours));
    setWorkingHours(professional?.workingHours ?? store.businessHours);
    setError(null);
  }, [open, professional, services, store.businessHours]);

  function toggleService(serviceId: string) {
    setServiceIds((current) =>
      current.includes(serviceId)
        ? current.filter((id) => id !== serviceId)
        : [...current, serviceId],
    );
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (serviceIds.length === 0) {
      setError('Selecione pelo menos um serviço que este profissional executa.');
      return;
    }
    setSaving(true);

    const payload = {
      name: name.trim(),
      photoUrl,
      // Everything selected means "does everything", stored as-is so a service
      // added later still needs an explicit decision.
      serviceIds,
      workingHours: customHours ? workingHours : null,
      active: professional?.active ?? true,
      order: professional?.order ?? 0,
    };

    try {
      const data = professional
        ? await apiPatch<{ professional: Professional }>(
            `/api/admin/stores/${store.id}/professionals/${professional.id}`,
            payload,
          )
        : await apiPost<{ professional: Professional }>(
            `/api/admin/stores/${store.id}/professionals`,
            payload,
          );
      onSaved(data.professional);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={professional ? `Editar ${termProfessional}` : `Novo ${termProfessional}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nome" htmlFor="pf-name" required>
          <Input
            id="pf-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Bianca Rocha"
            required
            minLength={2}
          />
        </Field>

        <ImageUploadField
          label="Foto"
          kind="professional"
          storeId={store.id}
          value={photoUrl}
          onChange={setPhotoUrl}
          hint="Aparece no seu link público. Opcional."
          aspect="square"
        />

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            Serviços que executa <span className="text-red-500">*</span>
          </p>
          <div className="max-h-52 space-y-1 overflow-y-auto rounded-xl border border-slate-200 p-2">
            {services.map((service) => (
              <label
                key={service.id}
                className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={serviceIds.includes(service.id)}
                  onChange={() => toggleService(service.id)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span className="text-sm text-slate-700">{service.name}</span>
              </label>
            ))}
          </div>
          <div className="mt-2 flex gap-3 text-xs">
            <button
              type="button"
              onClick={() => setServiceIds(services.map((service) => service.id))}
              className="font-medium text-brand-700 hover:underline"
            >
              Selecionar todos
            </button>
            <button
              type="button"
              onClick={() => setServiceIds([])}
              className="font-medium text-slate-500 hover:underline"
            >
              Limpar
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <label className="flex items-start gap-3">
            <Toggle
              checked={customHours}
              onChange={setCustomHours}
              label="Horário próprio"
            />
            <span>
              <span className="block text-sm font-medium text-slate-800">Horário próprio</span>
              <span className="mt-0.5 block text-xs text-slate-500">
                Por padrão segue o horário do estabelecimento. Ative para quem trabalha só em
                alguns dias ou turnos.
              </span>
            </span>
          </label>

          {customHours && (
            <div className="mt-4">
              <BusinessHoursEditor value={workingHours} onChange={setWorkingHours} />
              <p className="mt-2 text-xs text-slate-500">
                Sempre limitado ao horário do estabelecimento — ninguém é agendado com a loja
                fechada.
              </p>
            </div>
          )}
        </div>

        {error && <Alert tone="error">{error}</Alert>}

        <div className="flex justify-end gap-2 pt-1">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button type="submit" loading={saving} disabled={name.trim().length < 2}>
            Salvar
          </Button>
        </div>
      </form>
    </Modal>
  );
}
