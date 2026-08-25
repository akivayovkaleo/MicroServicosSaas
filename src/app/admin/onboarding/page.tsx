'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';

import { BusinessHoursEditor } from '@/components/business-hours-editor';
import { CheckIcon, ChevronLeftIcon } from '@/components/icons';
import { Alert, Button, Card, Field, Input, Select, Toggle } from '@/components/ui';
import { useAuth } from '@/components/auth-provider';
import { errorMessage } from '@/lib/client/api';
import { checkSlug, createStore } from '@/lib/client/data';
import { COLOR_PRESETS, DEFAULT_BUSINESS_HOURS, TIMEZONE_OPTIONS } from '@/lib/defaults';
import { isValidSlug, maskPhoneInput, slugify } from '@/lib/format';
import type { BusinessHours, Store, Vertical } from '@/lib/types';
import { availableVerticals } from '@/lib/verticals';

/**
 * Store onboarding.
 *
 * Split into four short steps because the whole thing is usually filled in on
 * a phone: the owner should never face a wall of twenty fields.
 */

const STEPS = ['Tipo de negócio', 'Identificação', 'Horários', 'Aparência'] as const;

export default function OnboardingPage() {
  const router = useRouter();
  const { user } = useAuth();
  const verticals = useMemo(() => availableVerticals(), []);

  const [step, setStep] = useState(0);
  const [vertical, setVertical] = useState<Vertical>(verticals[0]?.id ?? 'salao');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ available: boolean; reason: string | null } | null>(
    null,
  );
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [businessHours, setBusinessHours] = useState<BusinessHours>(DEFAULT_BUSINESS_HOURS);
  const [primaryColor, setPrimaryColor] = useState(COLOR_PRESETS[0].value);
  const [seedSampleServices, setSeedSampleServices] = useState(true);

  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // The link mirrors the name until the owner edits it by hand.
  useEffect(() => {
    if (!slugTouched) setSlug(slugify(name));
  }, [name, slugTouched]);

  // Availability check, debounced so typing does not hammer the API.
  useEffect(() => {
    if (!isValidSlug(slug)) {
      setSlugStatus(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const data = await checkSlug(slug);
        if (!cancelled) setSlugStatus(data);
      } catch {
        if (!cancelled) setSlugStatus(null);
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug]);

  const canAdvance = (() => {
    if (step === 0) return Boolean(vertical);
    if (step === 1) return name.trim().length >= 2 && isValidSlug(slug) && slugStatus?.available !== false;
    if (step === 2) return Object.values(businessHours).some((ranges) => ranges.length > 0);
    return true;
  })();

  async function handleSubmit() {
    setError(null);
    setSubmitting(true);

    try {
      const store = await createStore({
        name: name.trim(),
        slug,
        vertical,
        address: address.trim(),
        phone,
        whatsapp: whatsapp || phone,
        timezone,
        primaryColor,
        businessHours,
        seedSampleServices,
        ownerUid: user?.uid ?? '',
      });
      router.replace(`/admin/${store.id}?novo=1`);
    } catch (caught) {
      setError(errorMessage(caught));
      setSubmitting(false);
      setStep(1); // The only recoverable failure here is a taken link.
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Vamos configurar seu estabelecimento
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          Passo {step + 1} de {STEPS.length} · {STEPS[step]}
        </p>

        <div className="mt-4 flex gap-1.5" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={STEPS.length}>
          {STEPS.map((label, index) => (
            <div
              key={label}
              className={`h-1.5 flex-1 rounded-full transition ${
                index <= step ? 'bg-brand-600' : 'bg-slate-200'
              }`}
            />
          ))}
        </div>
      </header>

      <Card className="p-5 sm:p-6">
        {step === 0 && (
          <div className="space-y-3">
            <p className="text-sm text-slate-600">
              Isso define a linguagem do sistema e do seu link público.
            </p>
            {verticals.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => setVertical(option.id)}
                className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                  vertical === option.id
                    ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20'
                    : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span
                  className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${
                    vertical === option.id ? 'border-brand-600 bg-brand-600' : 'border-slate-300'
                  }`}
                >
                  {vertical === option.id && <CheckIcon className="h-3 w-3 text-white" />}
                </span>
                <span>
                  <span className="block font-semibold text-slate-900">{option.label}</span>
                  <span className="mt-0.5 block text-sm text-slate-500">{option.description}</span>
                </span>
              </button>
            ))}
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <Field label="Nome do estabelecimento" htmlFor="name" required>
              <Input
                id="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Studio Bela Hair"
                autoFocus
              />
            </Field>

            <Field
              label="Seu link de agendamento"
              htmlFor="slug"
              required
              error={
                slug && !isValidSlug(slug)
                  ? 'Use de 3 a 48 caracteres: letras, números e hífens.'
                  : slugStatus && !slugStatus.available
                    ? slugStatus.reason
                    : null
              }
              hint={
                slugStatus?.available
                  ? '✓ Link disponível'
                  : 'É este endereço que você vai enviar para os clientes.'
              }
            >
              <div className="flex items-center rounded-xl border border-slate-300 bg-white pl-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30">
                <span className="shrink-0 text-sm text-slate-400">/loja/</span>
                <input
                  id="slug"
                  value={slug}
                  onChange={(event) => {
                    setSlugTouched(true);
                    setSlug(slugify(event.target.value));
                  }}
                  placeholder="studio-bela-hair"
                  className="h-11 w-full bg-transparent px-1 text-slate-900 placeholder:text-slate-400 focus:outline-none"
                />
              </div>
            </Field>

            <Field label="Endereço" htmlFor="address" hint="Aparece no seu link público.">
              <Input
                id="address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Rua das Flores, 123 — Centro"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Telefone" htmlFor="phone">
                <Input
                  id="phone"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => setPhone(maskPhoneInput(event.target.value))}
                  placeholder="(11) 3333-4444"
                />
              </Field>

              <Field label="WhatsApp" htmlFor="whatsapp" hint="Usado nas mensagens automáticas.">
                <Input
                  id="whatsapp"
                  inputMode="tel"
                  value={whatsapp}
                  onChange={(event) => setWhatsapp(maskPhoneInput(event.target.value))}
                  placeholder="(11) 98888-7777"
                />
              </Field>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <Field label="Fuso horário" htmlFor="timezone">
              <Select
                id="timezone"
                value={timezone}
                onChange={(event) => setTimezone(event.target.value)}
              >
                {TIMEZONE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </Field>

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Horário de funcionamento</p>
              <BusinessHoursEditor value={businessHours} onChange={setBusinessHours} />
              <p className="mt-2 text-xs text-slate-500">
                Os horários livres no seu link são calculados a partir daqui.
              </p>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Cor principal</p>
              <div className="flex flex-wrap gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setPrimaryColor(preset.value)}
                    aria-label={preset.name}
                    aria-pressed={primaryColor === preset.value}
                    className={`h-11 w-11 rounded-xl transition ${
                      primaryColor === preset.value
                        ? 'ring-2 ring-slate-900 ring-offset-2'
                        : 'ring-1 ring-slate-200'
                    }`}
                    style={{ backgroundColor: preset.value }}
                  />
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-500">
                Você pode trocar a cor, o logo e a foto de capa depois, em Configurações.
              </p>
            </div>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 p-4">
              <Toggle
                checked={seedSampleServices}
                onChange={setSeedSampleServices}
                label="Criar serviços de exemplo"
              />
              <span>
                <span className="block text-sm font-medium text-slate-800">
                  Começar com serviços de exemplo
                </span>
                <span className="mt-0.5 block text-sm text-slate-500">
                  Cria alguns serviços comuns para você editar em vez de começar do zero.
                </span>
              </span>
            </label>

            {error && <Alert tone="error">{error}</Alert>}
          </div>
        )}
      </Card>

      <div className="mt-5 flex items-center justify-between gap-3">
        <Button
          variant="ghost"
          onClick={() => setStep((current) => Math.max(0, current - 1))}
          disabled={step === 0 || submitting}
        >
          <ChevronLeftIcon className="h-4 w-4" />
          Voltar
        </Button>

        {step < STEPS.length - 1 ? (
          <Button size="lg" disabled={!canAdvance} onClick={() => setStep((current) => current + 1)}>
            Continuar
          </Button>
        ) : (
          <Button size="lg" loading={submitting} onClick={() => void handleSubmit()}>
            Criar minha agenda
          </Button>
        )}
      </div>
    </main>
  );
}
