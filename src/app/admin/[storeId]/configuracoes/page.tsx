'use client';

import { useEffect, useState } from 'react';

import { BusinessHoursEditor } from '@/components/business-hours-editor';
import { ImageUploadField } from '@/components/image-upload-field';
import { useStore } from '@/components/store-provider';
import {
  Alert,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  PageHeader,
  Select,
} from '@/components/ui';
import { errorMessage } from '@/lib/client/api';
import { updateStore } from '@/lib/client/data';
import { COLOR_PRESETS, TIMEZONE_OPTIONS } from '@/lib/defaults';
import { isValidSlug, maskPhoneInput, slugify } from '@/lib/format';
import type { BusinessHours, Store } from '@/lib/types';

/** Everything about the store the owner can change after onboarding. */
export default function SettingsPage() {
  const { store, setStore, vertical } = useStore();

  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [address, setAddress] = useState('');
  const [phone, setPhone] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [timezone, setTimezone] = useState('America/Sao_Paulo');
  const [primaryColor, setPrimaryColor] = useState('#7C3AED');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [coverPhotoUrl, setCoverPhotoUrl] = useState<string | null>(null);
  const [businessHours, setBusinessHours] = useState<BusinessHours | null>(null);
  const [minLeadTimeMinutes, setMinLeadTimeMinutes] = useState(60);
  const [bookingHorizonDays, setBookingHorizonDays] = useState(60);
  const [slotIntervalMinutes, setSlotIntervalMinutes] = useState(15);

  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!store) return;
    setName(store.name);
    setSlug(store.slug);
    setAddress(store.address);
    setPhone(store.phone);
    setWhatsapp(store.whatsapp);
    setTimezone(store.timezone);
    setPrimaryColor(store.primaryColor);
    setLogoUrl(store.logoUrl);
    setCoverPhotoUrl(store.coverPhotoUrl);
    setBusinessHours(store.businessHours);
    setMinLeadTimeMinutes(store.minLeadTimeMinutes);
    setBookingHorizonDays(store.bookingHorizonDays);
    setSlotIntervalMinutes(store.slotIntervalMinutes);
  }, [store]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!store || !businessHours) return;

    setError(null);
    setSaving(true);

    try {
      const updated = await updateStore(store.id, {
        name: name.trim(),
        slug,
        address: address.trim(),
        phone,
        whatsapp,
        timezone,
        primaryColor,
        logoUrl,
        coverPhotoUrl,
        businessHours,
        minLeadTimeMinutes,
        bookingHorizonDays,
        slotIntervalMinutes,
      });
      setStore(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setSaving(false);
    }
  }

  if (!store || !businessHours) return null;

  return (
    <form onSubmit={handleSubmit}>
      <PageHeader
        title="Configurações"
        description={`${vertical.label} · ${store.plan === 'trial' ? 'período de testes' : store.plan}`}
        action={
          <Button type="submit" loading={saving} disabled={!isValidSlug(slug)}>
            Salvar alterações
          </Button>
        }
      />

      <div className="space-y-5">
        <Card>
          <CardHeader title="Identificação" description="Como sua loja aparece no link público." />
          <div className="space-y-4 p-5">
            <Field label="Nome do estabelecimento" htmlFor="st-name" required>
              <Input
                id="st-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
                minLength={2}
              />
            </Field>

            <Field
              label="Link de agendamento"
              htmlFor="st-slug"
              required
              error={slug && !isValidSlug(slug) ? 'Use letras, números e hífens (3 a 48).' : null}
              hint="Se você mudar o link, o endereço antigo deixa de funcionar."
            >
              <div className="flex items-center rounded-xl border border-slate-300 bg-white pl-3 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-500/30">
                <span className="shrink-0 text-sm text-slate-400">/loja/</span>
                <input
                  id="st-slug"
                  value={slug}
                  onChange={(event) => setSlug(slugify(event.target.value))}
                  className="h-11 w-full bg-transparent px-1 text-slate-900 focus:outline-none"
                />
              </div>
            </Field>

            <Field label="Endereço" htmlFor="st-address">
              <Input
                id="st-address"
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder="Rua das Flores, 123 — Centro"
              />
            </Field>

            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Telefone" htmlFor="st-phone">
                <Input
                  id="st-phone"
                  inputMode="tel"
                  value={phone}
                  onChange={(event) => setPhone(maskPhoneInput(event.target.value))}
                />
              </Field>
              <Field label="WhatsApp" htmlFor="st-whatsapp">
                <Input
                  id="st-whatsapp"
                  inputMode="tel"
                  value={whatsapp}
                  onChange={(event) => setWhatsapp(maskPhoneInput(event.target.value))}
                />
              </Field>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title="Aparência" description="Logo, capa e cor do seu link público." />
          <div className="space-y-5 p-5">
            <ImageUploadField
              label="Logo"
              kind="logo"
              storeId={store.id}
              value={logoUrl}
              onChange={setLogoUrl}
              hint="Quadrada fica melhor. JPG, PNG ou WebP até 4 MB."
            />

            <ImageUploadField
              label="Foto de capa"
              kind="cover"
              storeId={store.id}
              value={coverPhotoUrl}
              onChange={setCoverPhotoUrl}
              aspect="wide"
              hint="Aparece no topo da sua página de agendamento."
            />

            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Cor principal</p>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((preset) => (
                  <button
                    key={preset.value}
                    type="button"
                    onClick={() => setPrimaryColor(preset.value)}
                    aria-label={preset.name}
                    aria-pressed={primaryColor === preset.value}
                    className={`h-10 w-10 rounded-xl transition ${
                      primaryColor === preset.value
                        ? 'ring-2 ring-slate-900 ring-offset-2'
                        : 'ring-1 ring-slate-200'
                    }`}
                    style={{ backgroundColor: preset.value }}
                  />
                ))}
                <input
                  type="color"
                  value={primaryColor}
                  onChange={(event) => setPrimaryColor(event.target.value.toUpperCase())}
                  aria-label="Cor personalizada"
                  className="h-10 w-14 cursor-pointer rounded-xl border border-slate-200 bg-white p-1"
                />
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Horário de funcionamento"
            description="Define os horários que o cliente vê no seu link."
          />
          <div className="space-y-4 p-5">
            <Field label="Fuso horário" htmlFor="st-timezone">
              <Select
                id="st-timezone"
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

            <BusinessHoursEditor value={businessHours} onChange={setBusinessHours} />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Regras de agendamento"
            description="Como o link público oferece horários."
          />
          <div className="grid gap-4 p-5 sm:grid-cols-3">
            <Field
              label="Antecedência mínima"
              htmlFor="st-lead"
              hint="Tempo mínimo entre agora e o horário marcado."
            >
              <Select
                id="st-lead"
                value={String(minLeadTimeMinutes)}
                onChange={(event) => setMinLeadTimeMinutes(Number(event.target.value))}
              >
                <option value="0">Sem antecedência</option>
                <option value="30">30 minutos</option>
                <option value="60">1 hora</option>
                <option value="120">2 horas</option>
                <option value="240">4 horas</option>
                <option value="720">12 horas</option>
                <option value="1440">1 dia</option>
                <option value="2880">2 dias</option>
              </Select>
            </Field>

            <Field
              label="Intervalo entre horários"
              htmlFor="st-slot"
              hint="De quanto em quanto tempo os horários aparecem."
            >
              <Select
                id="st-slot"
                value={String(slotIntervalMinutes)}
                onChange={(event) => setSlotIntervalMinutes(Number(event.target.value))}
              >
                <option value="10">10 minutos</option>
                <option value="15">15 minutos</option>
                <option value="20">20 minutos</option>
                <option value="30">30 minutos</option>
                <option value="60">1 hora</option>
              </Select>
            </Field>

            <Field
              label="Agendar até"
              htmlFor="st-horizon"
              hint="Quanto tempo à frente o cliente pode marcar."
            >
              <Select
                id="st-horizon"
                value={String(bookingHorizonDays)}
                onChange={(event) => setBookingHorizonDays(Number(event.target.value))}
              >
                <option value="7">7 dias</option>
                <option value="15">15 dias</option>
                <option value="30">30 dias</option>
                <option value="60">60 dias</option>
                <option value="90">90 dias</option>
                <option value="180">180 dias</option>
              </Select>
            </Field>
          </div>
        </Card>

        {error && <Alert tone="error">{error}</Alert>}
        {saved && <Alert tone="success">Alterações salvas.</Alert>}

        <div className="flex justify-end pb-2">
          <Button type="submit" size="lg" loading={saving} disabled={!isValidSlug(slug)}>
            Salvar alterações
          </Button>
        </div>
      </div>
    </form>
  );
}
