'use client';

import { useEffect, useState } from 'react';

import { Alert, Button, Field, Input, Select } from '@/components/ui';
import { SparklesIcon } from '@/components/icons';
import { suggestCategory } from '@/lib/ai/advisor';
import { addTransaction } from '@/lib/finance/store';
import { CATEGORIES, CATEGORY_IDS, type CategoryId, type EntryKind, type Member } from '@/lib/finance/types';

/**
 * Formulário de lançamento.
 *
 * A categoria é sugerida a partir da descrição — o mesmo contrato que um
 * modelo de linguagem preencheria depois. A sugestão aparece como atalho, não
 * como imposição: quem lança tem sempre a palavra final.
 */
export function TransactionForm({
  spaceId,
  members,
  month,
  onSaved,
  onCancel,
}: {
  spaceId: string;
  members: Member[];
  month: string;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const today = new Date();
  const defaultDate = `${month}-${String(Math.min(today.getDate(), 28)).padStart(2, '0')}`;

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState<CategoryId>('alimentacao');
  const [kind, setKind] = useState<EntryKind>('despesa');
  const [date, setDate] = useState(defaultDate);
  const [memberId, setMemberId] = useState(members.length > 1 ? members[0].id : '');
  const [touchedCategory, setTouchedCategory] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const suggestion = description.trim().length >= 3 ? suggestCategory(description) : null;

  // Enquanto a pessoa não escolher a categoria, o palpite manda.
  useEffect(() => {
    if (!touchedCategory && suggestion) setCategoryId(suggestion.categoryId);
  }, [suggestion, touchedCategory]);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const value = Number(amount.replace(/\./g, '').replace(',', '.'));
    if (!Number.isFinite(value) || value <= 0) {
      setError('Informe um valor maior que zero.');
      return;
    }
    if (description.trim().length < 2) {
      setError('Descreva o lançamento.');
      return;
    }

    addTransaction(spaceId, {
      date,
      description: description.trim(),
      amount: value,
      kind,
      categoryId: kind === 'aporte' ? 'investimentos' : categoryId,
      memberId: memberId || null,
    });
    onSaved();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        {(['despesa', 'receita', 'aporte'] as const).map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => setKind(option)}
            className={`h-10 rounded-xl border text-sm font-semibold capitalize transition ${
              kind === option
                ? 'border-brand-600 bg-brand-600 text-white'
                : 'border-slate-300 bg-white text-slate-700 hover:border-brand-400'
            }`}
          >
            {option}
          </button>
        ))}
      </div>

      <Field label="Descrição" htmlFor="tx-desc" required>
        <Input
          id="tx-desc"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Mercado, aluguel, iFood…"
          autoFocus
          required
        />
      </Field>

      <Field label="Valor" htmlFor="tx-amount" required>
        <div className="flex items-center rounded-xl border border-slate-300 bg-white pl-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30">
          <span className="text-sm text-slate-400">R$</span>
          <input
            id="tx-amount"
            inputMode="decimal"
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^\d.,]/g, ''))}
            placeholder="0,00"
            className="h-11 w-full bg-transparent px-2 text-slate-900 focus:outline-none"
            required
          />
        </div>
      </Field>

      {kind !== 'aporte' && (
        <Field label="Categoria" htmlFor="tx-cat">
          <Select
            id="tx-cat"
            value={categoryId}
            onChange={(event) => {
              setTouchedCategory(true);
              setCategoryId(event.target.value as CategoryId);
            }}
          >
            {CATEGORY_IDS.map((id) => (
              <option key={id} value={id}>
                {CATEGORIES[id].label} — {CATEGORIES[id].villageLabel}
              </option>
            ))}
          </Select>
        </Field>
      )}

      {suggestion && !touchedCategory && kind !== 'aporte' && (
        <p className="flex items-center gap-1.5 text-xs text-brand-700">
          <SparklesIcon className="h-3.5 w-3.5" />
          Categoria sugerida por &quot;{suggestion.matched}&quot; ({Math.round(suggestion.confidence * 100)}
          % de confiança). Troque se não for isso.
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Data" htmlFor="tx-date">
          <Input
            id="tx-date"
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
          />
        </Field>

        {members.length > 1 && (
          <Field label="Quem pagou" htmlFor="tx-member">
            <Select
              id="tx-member"
              value={memberId}
              onChange={(event) => setMemberId(event.target.value)}
            >
              <option value="">Da casa</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.name}
                </option>
              ))}
            </Select>
          </Field>
        )}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="secondary" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="submit">Lançar</Button>
      </div>
    </form>
  );
}
