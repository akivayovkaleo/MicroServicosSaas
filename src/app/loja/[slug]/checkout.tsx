'use client';

import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';

import { CheckIcon, ClockIcon } from '@/components/icons';
import { Spinner } from '@/components/ui';
import { contrastText, formatCurrency } from '@/lib/format';
import { amountForKind, buildPixPayload, depositAmount } from '@/lib/payments';
import type { PublicService, PublicStore } from '@/lib/public-types';
import type { PaymentKind, PaymentMethod } from '@/lib/types';

/**
 * Checkout do sinal.
 *
 * O Pix mostrado é um BR Code montado de verdade — campos EMV e CRC16 corretos
 * — então o QR é legível por qualquer app de banco. O que está simulado é a
 * liquidação: não há PSP por trás, e a confirmação acontece quando o cliente
 * diz que pagou. Trocar por um gateway real é substituir `confirm()` pelo
 * webhook do provedor; o resto da tela continua igual.
 */

const PIX_EXPIRY_SECONDS = 15 * 60;

export interface CheckoutResult {
  method: PaymentMethod;
  kind: PaymentKind;
}

export function Checkout({
  store,
  service,
  onConfirm,
  onBack,
  submitting,
}: {
  store: PublicStore;
  service: PublicService;
  onConfirm: (result: CheckoutResult) => void;
  onBack: () => void;
  submitting: boolean;
}) {
  const deposit = depositAmount(service);
  const [kind, setKind] = useState<PaymentKind>('sinal');
  const [method, setMethod] = useState<PaymentMethod | null>(null);

  const amount = amountForKind(service, kind);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <p className="text-sm text-slate-500">Você está reservando</p>
        <p className="mt-0.5 font-semibold text-slate-900">{service.name}</p>
        <p className="mt-2 text-sm text-slate-600">
          Valor do serviço: <strong>{formatCurrency(service.price)}</strong>
        </p>
      </div>

      {/* Quanto pagar agora */}
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Quanto pagar agora</p>
        <div className="space-y-2">
          <PayOption
            selected={kind === 'sinal'}
            color={store.primaryColor}
            onClick={() => setKind('sinal')}
            title={`Sinal de ${formatCurrency(deposit)}`}
            subtitle={`Paga ${formatCurrency(service.price - deposit)} no atendimento.`}
            badge="Recomendado"
          />
          <PayOption
            selected={kind === 'total'}
            color={store.primaryColor}
            onClick={() => setKind('total')}
            title={`Valor total ${formatCurrency(service.price)}`}
            subtitle="Chega e é só ser atendido, sem passar no caixa."
          />
        </div>
      </div>

      {/* Forma de pagamento */}
      <div>
        <p className="mb-2 text-sm font-medium text-slate-700">Forma de pagamento</p>
        <div className="grid grid-cols-2 gap-2">
          <MethodButton
            selected={method === 'pix'}
            color={store.primaryColor}
            onClick={() => setMethod('pix')}
            label="Pix"
            hint="Aprovação na hora"
          />
          <MethodButton
            selected={method === 'cartao'}
            color={store.primaryColor}
            onClick={() => setMethod('cartao')}
            label="Cartão"
            hint="Crédito"
          />
        </div>
      </div>

      {method === 'pix' && (
        <PixPanel
          store={store}
          amount={amount}
          onPaid={() => onConfirm({ method: 'pix', kind })}
          submitting={submitting}
        />
      )}

      {method === 'cartao' && (
        <CardPanel
          store={store}
          amount={amount}
          onPaid={() => onConfirm({ method: 'cartao', kind })}
          submitting={submitting}
        />
      )}

      <button
        type="button"
        onClick={onBack}
        disabled={submitting}
        className="w-full py-2 text-sm text-slate-500 transition hover:text-slate-800 disabled:opacity-50"
      >
        Voltar
      </button>
    </div>
  );
}

function PayOption({
  selected,
  color,
  onClick,
  title,
  subtitle,
  badge,
}: {
  selected: boolean;
  color: string;
  onClick: () => void;
  title: string;
  subtitle: string;
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl border bg-white px-4 py-3 text-left transition"
      style={{ borderColor: selected ? color : 'var(--color-slate-200)' }}
    >
      <span
        className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2"
        style={{
          borderColor: selected ? color : 'var(--color-slate-300)',
          backgroundColor: selected ? color : 'transparent',
        }}
      >
        {selected && <CheckIcon className="h-3 w-3" style={{ color: contrastText(color) }} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-slate-900">{title}</span>
          {badge && (
            <span
              className="rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide"
              style={{ backgroundColor: `${color}1a`, color }}
            >
              {badge}
            </span>
          )}
        </span>
        <span className="mt-0.5 block text-sm text-slate-500">{subtitle}</span>
      </span>
    </button>
  );
}

function MethodButton({
  selected,
  color,
  onClick,
  label,
  hint,
}: {
  selected: boolean;
  color: string;
  onClick: () => void;
  label: string;
  hint: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="rounded-xl border bg-white px-4 py-3 text-left transition"
      style={{ borderColor: selected ? color : 'var(--color-slate-200)' }}
    >
      <span className="block font-semibold text-slate-900">{label}</span>
      <span className="mt-0.5 block text-xs text-slate-500">{hint}</span>
    </button>
  );
}

function PixPanel({
  store,
  amount,
  onPaid,
  submitting,
}: {
  store: PublicStore;
  amount: number;
  onPaid: () => void;
  submitting: boolean;
}) {
  const [remaining, setRemaining] = useState(PIX_EXPIRY_SECONDS);
  const [copied, setCopied] = useState(false);
  const [qr, setQr] = useState<string | null>(null);

  // A chave real viria do PSP do estabelecimento; aqui deriva do slug.
  const payload = useMemo(
    () =>
      buildPixPayload({
        key: `${store.slug}@pix.exemplo.com.br`,
        merchantName: store.name,
        merchantCity: store.address.split('—').pop()?.trim() || 'Sao Paulo',
        amount,
        txid: store.slug.replace(/-/g, '').slice(0, 20).toUpperCase(),
      }),
    [store.slug, store.name, store.address, amount],
  );

  useEffect(() => {
    let active = true;
    QRCode.toString(payload, { type: 'svg', margin: 0, errorCorrectionLevel: 'M' })
      .then((svg) => {
        if (active) setQr(svg);
      })
      .catch(() => {
        if (active) setQr(null);
      });
    return () => {
      active = false;
    };
  }, [payload]);

  useEffect(() => {
    const timer = setInterval(() => {
      setRemaining((current) => (current > 0 ? current - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const expired = remaining === 0;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;

  async function copy() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copie o código Pix:', payload);
    }
  }

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex items-center justify-between">
        <p className="font-semibold text-slate-900">{formatCurrency(amount)} via Pix</p>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
            expired ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
          }`}
        >
          <ClockIcon className="h-3.5 w-3.5" />
          {expired ? 'Expirado' : `${minutes}:${String(seconds).padStart(2, '0')}`}
        </span>
      </div>

      <div className="mt-4 flex justify-center">
        <div className="h-44 w-44 rounded-xl bg-white p-2 ring-1 ring-slate-200">
          {qr ? (
            <div
              className={`h-full w-full [&>svg]:h-full [&>svg]:w-full ${expired ? 'opacity-20' : ''}`}
              // O SVG vem do gerador de QR local, não de entrada do usuário.
              dangerouslySetInnerHTML={{ __html: qr }}
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center">
              <Spinner className="h-5 w-5 text-slate-400" />
            </div>
          )}
        </div>
      </div>

      <p className="mt-3 text-center text-xs text-slate-500">
        Abra o app do banco, escolha Pix e aponte a câmera — ou use o código abaixo.
      </p>

      <button
        type="button"
        onClick={() => void copy()}
        disabled={expired}
        className="mt-3 w-full truncate rounded-xl border border-slate-300 bg-slate-50 px-3 py-2.5 text-xs text-slate-600 transition hover:bg-slate-100 disabled:opacity-50"
      >
        {copied ? '✓ Código copiado' : `${payload.slice(0, 42)}…  ·  copiar`}
      </button>

      {expired ? (
        <button
          type="button"
          onClick={() => setRemaining(PIX_EXPIRY_SECONDS)}
          className="mt-3 w-full rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm font-semibold text-slate-700"
        >
          Gerar novo código
        </button>
      ) : (
        <button
          type="button"
          onClick={onPaid}
          disabled={submitting}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition disabled:opacity-50"
          style={{
            backgroundColor: store.primaryColor,
            color: contrastText(store.primaryColor),
          }}
        >
          {submitting ? <Spinner className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
          Já paguei, confirmar reserva
        </button>
      )}

      <p className="mt-2 text-center text-[11px] text-slate-400">
        Ambiente de demonstração: nenhuma cobrança é feita de verdade.
      </p>
    </div>
  );
}

function CardPanel({
  store,
  amount,
  onPaid,
  submitting,
}: {
  store: PublicStore;
  amount: number;
  onPaid: () => void;
  submitting: boolean;
}) {
  const [number, setNumber] = useState('');
  const [name, setName] = useState('');
  const [expiry, setExpiry] = useState('');
  const [cvv, setCvv] = useState('');

  const digits = number.replace(/\D/g, '');
  const valid = digits.length >= 13 && name.trim().length >= 3 && expiry.length === 5 && cvv.length >= 3;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
      <p className="font-semibold text-slate-900">{formatCurrency(amount)} no cartão</p>

      <input
        value={number}
        onChange={(event) => {
          const raw = event.target.value.replace(/\D/g, '').slice(0, 16);
          setNumber(raw.replace(/(.{4})/g, '$1 ').trim());
        }}
        inputMode="numeric"
        placeholder="0000 0000 0000 0000"
        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
      />
      <input
        value={name}
        onChange={(event) => setName(event.target.value.toUpperCase())}
        placeholder="NOME COMO ESTÁ NO CARTÃO"
        className="h-12 w-full rounded-xl border border-slate-300 px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
      />
      <div className="grid grid-cols-2 gap-3">
        <input
          value={expiry}
          onChange={(event) => {
            const raw = event.target.value.replace(/\D/g, '').slice(0, 4);
            setExpiry(raw.length > 2 ? `${raw.slice(0, 2)}/${raw.slice(2)}` : raw);
          }}
          inputMode="numeric"
          placeholder="MM/AA"
          className="h-12 w-full rounded-xl border border-slate-300 px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
        <input
          value={cvv}
          onChange={(event) => setCvv(event.target.value.replace(/\D/g, '').slice(0, 4))}
          inputMode="numeric"
          placeholder="CVV"
          className="h-12 w-full rounded-xl border border-slate-300 px-4 text-slate-900 placeholder:text-slate-400 focus:border-slate-400 focus:outline-none"
        />
      </div>

      <button
        type="button"
        onClick={onPaid}
        disabled={!valid || submitting}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-bold transition disabled:opacity-50"
        style={{
          backgroundColor: store.primaryColor,
          color: contrastText(store.primaryColor),
        }}
      >
        {submitting ? <Spinner className="h-4 w-4" /> : <CheckIcon className="h-4 w-4" />}
        Pagar e confirmar
      </button>

      <p className="text-center text-[11px] text-slate-400">
        Ambiente de demonstração: use qualquer número, nenhuma cobrança é feita.
      </p>
    </div>
  );
}
