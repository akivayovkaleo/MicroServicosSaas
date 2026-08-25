'use client';

import { useEffect, useState } from 'react';

import { Modal } from '@/components/ui/modal';
import { Alert, Button, Field, Input, Textarea } from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import { saveService } from '@/lib/client/data';
import { formatCurrency } from '@/lib/format';
import { depositAmount } from '@/lib/payments';
import type { Service } from '@/lib/types';

/** Create/edit form for a service. Duration is picked, never free-typed. */

const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];

/** Percentuais de sinal que um salão realmente usa. */
const DEPOSITS = [0, 20, 30, 50, 100];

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
  const [depositPercent, setDepositPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(service?.name ?? '');
    setDescription(service?.description ?? '');
    setCategory(service?.category ?? '');
    setDurationMinutes(service?.durationMinutes ?? 60);
    setPrice(service ? String(service.price) : '');
    setDepositPercent(service?.depositPercent ?? 0);
    setError(null);
  }, [open, service]);

  const priceValue = Number(price.replace(',', '.')) || 0;
  const deposit = depositAmount({ price: priceValue, depositPercent });

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setSaving(true);

    const payload = {
      name: name.trim(),
      description: description.trim(),
      category: category.trim(),
      durationMinutes,
      price: priceValue,
      active: service?.active ?? true,
      order: service?.order ?? 0,
      depositPercent,
    };

    try {
      onSaved(await saveService(storeId, { ...payload, id: service?.id }));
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

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-sm font-medium text-slate-700">Sinal para reservar</p>
          <p className="mt-0.5 text-xs text-slate-500">
            Quanto o cliente paga na hora de agendar. É o que faz o horário ser levado a sério —
            quem pagou aparece.
          </p>

          <div className="mt-3 grid grid-cols-5 gap-2">
            {DEPOSITS.map((percent) => (
              <button
                key={percent}
                type="button"
                onClick={() => setDepositPercent(percent)}
                className={`h-10 rounded-xl border text-sm font-semibold transition ${
                  depositPercent === percent
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
                }`}
              >
                {percent === 0 ? 'Sem' : `${percent}%`}
              </button>
            ))}
          </div>

          <p className="mt-2 text-xs text-slate-600">
            {deposit > 0 ? (
              <>
                O cliente paga <strong>{formatCurrency(deposit)}</strong> para reservar e{' '}
                <strong>{formatCurrency(Math.max(0, priceValue - deposit))}</strong> no atendimento.
              </>
            ) : (
              'O cliente reserva sem pagar nada antecipado.'
            )}
          </p>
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
