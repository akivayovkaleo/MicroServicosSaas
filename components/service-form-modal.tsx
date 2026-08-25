'use client';

import { useEffect, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { Alert, Button, Field, Input, Textarea } from '@/components/ui';
import { apiPatch, apiPost, errorMessage } from '@/lib/client/api';
import type { Service } from '@/lib/types';

/** Create/edit form for a service. Duration is picked, never free-typed. */

const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];

export function ServiceFormModal({
  open,
  service,
  storeId,
  termService,
  onClose,
  onSaved,
}: {
  open: boolean;
  service: Service | null;
  storeId: string;
  termService: string;
  onClose: () => void;
  onSaved: (service: Service) => void;
}) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(60);
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(service?.name ?? '');
    setDescription(service?.description ?? '');
    setCategory(service?.category ?? '');
    setDurationMinutes(service?.durationMinutes ?? 60);
    setPrice(service ? String(service.price) : '');
    setError(null);
  }, [open, service]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      durationMinutes,
      price: Number(price.replace(',', '.')) || 0,
      active: service?.active ?? true,
      order: service?.order ?? 0,
    };

    try {
      const data = service
        ? await apiPatch<{ service: Service }>(
            `/api/admin/stores/${storeId}/services/${service.id}`,
            payload,
          )
        : await apiPost<{ service: Service }>(`/api/admin/stores/${storeId}/services`, payload);
      onSaved(data.service);
    } catch (caught) {
      setError(errorMessage(caught));
      setSaving(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={service ? `Editar ${termService}` : `Novo ${termService}`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Nome" htmlFor="sf-name" required>
          <Input
            id="sf-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Corte feminino"
            required
            minLength={2}
          />
        </Field>

        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">
            Duração <span className="text-red-500">*</span>
          </p>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {DURATIONS.map((minutes) => (
              <button
                key={minutes}
                type="button"
                onClick={() => setDurationMinutes(minutes)}
                className={`h-10 rounded-xl border text-sm font-semibold transition ${
                  durationMinutes === minutes
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
                }`}
              >
                {minutes < 60 ? `${minutes}m` : `${minutes / 60}h`.replace('.5h', 'h30')}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            É a duração que reserva a agenda do profissional.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Preço" htmlFor="sf-price" hint="Deixe 0 para não exibir preço.">
            <div className="flex items-center rounded-xl border border-slate-300 bg-white pl-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30">
              <span className="text-sm text-slate-400">R$</span>
              <input
                id="sf-price"
                inputMode="decimal"
                value={price}
                onChange={(event) => setPrice(event.target.value.replace(/[^\d.,]/g, ''))}
                placeholder="90,00"
                className="h-11 w-full bg-transparent px-2 text-slate-900 focus:outline-none"
              />
            </div>
          </Field>

          <Field label="Categoria" htmlFor="sf-category" hint="Agrupa a lista. Ex.: Cabelo, Unhas.">
            <Input
              id="sf-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
              placeholder="Cabelo"
            />
          </Field>
        </div>

        <Field label="Descrição" htmlFor="sf-description" hint="Aparece no seu link público.">
          <Textarea
            id="sf-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Inclui lavagem e finalização."
            className="min-h-16"
          />
        </Field>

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
