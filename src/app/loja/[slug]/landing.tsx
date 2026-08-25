'use client';

import {
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  MapPinIcon,
  PhoneIcon,
  SparklesIcon,
  UsersIcon,
  WhatsAppIcon,
} from '@/components/icons';
import { contrastText, formatCurrency, formatDuration, initials, toE164 } from '@/lib/format';
import { depositAmount } from '@/lib/payments';
import type { PublicStorePayload } from '@/lib/public-types';
import { WEEKDAY_KEYS, WEEKDAY_LABELS } from '@/lib/types';
import { weekdayIndexOfDate } from '@/lib/scheduling/time';

/**
 * Página de vendas do estabelecimento.
 *
 * O link é o que o dono cola na bio do Instagram e manda no WhatsApp, então
 * ele precisa fazer o trabalho de uma landing page — mostrar o lugar, os
 * preços e a equipe — e não apenas abrir um formulário. Agendar é a ação, mas
 * convencer vem antes.
 */
export function Landing({
  payload,
  onBook,
  today,
}: {
  payload: PublicStorePayload;
  /** Abre o agendamento, opcionalmente já com um serviço escolhido. */
  onBook: (serviceId?: string) => void;
  today: string;
}) {
  const { store, services, professionals, terms } = payload;
  const brand = store.primaryColor;
  const onBrand = contrastText(brand);

  const cheapest = services.reduce(
    (min, service) => (service.price > 0 && service.price < min ? service.price : min),
    Number.POSITIVE_INFINITY,
  );

  const todayKey = WEEKDAY_KEYS[weekdayIndexOfDate(today)];
  const todayHours = store.businessHours[todayKey] ?? [];
  const openToday = todayHours.length > 0;

  const categories = groupByCategory(services);

  return (
    <div className="pb-28 sm:pb-16">
      {/* ---------------------------------------------------------- capa */}
      <header className="relative">
        <div className="relative h-44 overflow-hidden sm:h-72" style={{ backgroundColor: brand }}>
          {store.coverPhotoUrl ? (
            <img
              src={store.coverPhotoUrl}
              alt=""
              className="h-full w-full object-cover"
              fetchPriority="high"
            />
          ) : (
            <div
              className="h-full w-full"
              style={{
                backgroundImage: `radial-gradient(circle at 20% 20%, ${brand}, transparent 60%), radial-gradient(circle at 80% 60%, ${brand}dd, ${brand})`,
              }}
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-slate-900/45 to-transparent" />
        </div>

        <div className="mx-auto max-w-3xl px-4">
          <div className="relative z-10 -mt-12 flex items-end gap-4">
            <span className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-slate-50 bg-white shadow-lg">
              {store.logoUrl ? (
                <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
              ) : (
                <span
                  className="flex h-full w-full items-center justify-center text-2xl font-bold"
                  style={{ backgroundColor: brand, color: onBrand }}
                >
                  {initials(store.name)}
                </span>
              )}
            </span>
          </div>

          <div className="mt-4">
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {store.name}
            </h1>

            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-slate-600">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
                  openToday ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${openToday ? 'bg-emerald-600' : 'bg-slate-400'}`}
                />
                {openToday ? `Hoje ${todayHours.map((r) => `${r.start}–${r.end}`).join(', ')}` : 'Fechado hoje'}
              </span>

              {store.address && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPinIcon className="h-4 w-4 text-slate-400" />
                  {store.address}
                </span>
              )}
            </div>

            <div className="mt-5 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => onBook()}
                className="inline-flex h-13 items-center justify-center gap-2 rounded-xl px-8 text-base font-bold shadow-sm transition hover:brightness-110 active:scale-[0.99]"
                style={{ backgroundColor: brand, color: onBrand }}
              >
                <CalendarIcon className="h-5 w-5" />
                {terms.bookCta}
              </button>

              {store.whatsapp && (
                <a
                  href={`https://wa.me/${toE164(store.whatsapp)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-13 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-6 text-base font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  <WhatsAppIcon className="h-5 w-5 text-emerald-600" />
                  Falar no WhatsApp
                </a>
              )}
            </div>

            {Number.isFinite(cheapest) && (
              <p className="mt-3 text-sm text-slate-500">
                {terms.services.charAt(0).toUpperCase() + terms.services.slice(1)} a partir de{' '}
                <strong className="text-slate-700">{formatCurrency(cheapest)}</strong> · agendamento
                em menos de 1 minuto, sem cadastro
              </p>
            )}
          </div>
        </div>
      </header>

      {/* -------------------------------------------------- por que agendar */}
      <section className="mx-auto mt-8 max-w-3xl px-4">
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            { icon: CheckIcon, title: 'Confirmação na hora', text: 'Você já sai com o horário garantido.' },
            { icon: WhatsAppIcon, title: 'Lembrete no WhatsApp', text: 'Avisamos antes para você não esquecer.' },
            { icon: SparklesIcon, title: 'Sem cadastro', text: 'Só nome e telefone. Nada de senha.' },
          ].map((item) => (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-4">
              <span
                className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${brand}15`, color: brand }}
              >
                <item.icon className="h-5 w-5" />
              </span>
              <p className="text-sm font-semibold text-slate-900">{item.title}</p>
              <p className="mt-0.5 text-sm text-slate-500">{item.text}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------- serviços */}
      <section id="servicos" className="mx-auto mt-10 max-w-3xl px-4">
        <h2 className="text-xl font-bold tracking-tight text-slate-900">
          {terms.servicePlural}
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Escolha o que você quer e veja os horários livres na hora.
        </p>

        {services.length === 0 ? (
          <p className="mt-4 rounded-2xl border border-slate-200 bg-white px-5 py-8 text-center text-sm text-slate-500">
            Este estabelecimento ainda não publicou {terms.services} para agendamento online.
          </p>
        ) : (
          <div className="mt-4 space-y-6">
            {categories.map(([category, items]) => (
              <div key={category}>
                {category && (
                  <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    {category}
                  </h3>
                )}
                <div className="space-y-2">
                  {items.map((service) => {
                    const deposit = depositAmount(service);
                    return (
                      <div
                        key={service.id}
                        className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5 transition hover:border-slate-300 hover:shadow-sm"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-slate-900">{service.name}</p>
                          {service.description && (
                            <p className="mt-0.5 text-sm text-slate-500">{service.description}</p>
                          )}
                          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1">
                              <ClockIcon className="h-3.5 w-3.5" />
                              {formatDuration(service.durationMinutes)}
                            </span>
                            {deposit > 0 && (
                              <span
                                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium"
                                style={{ backgroundColor: `${brand}15`, color: brand }}
                              >
                                Sinal de {formatCurrency(deposit)} para reservar
                              </span>
                            )}
                          </p>
                        </div>

                        <div className="flex items-center gap-3">
                          {service.price > 0 && (
                            <span className="text-base font-bold text-slate-900">
                              {formatCurrency(service.price)}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => onBook(service.id)}
                            className="h-10 shrink-0 rounded-xl px-4 text-sm font-bold transition hover:brightness-110"
                            style={{ backgroundColor: brand, color: onBrand }}
                          >
                            Agendar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* --------------------------------------------------------- equipe */}
      {professionals.length > 0 && (
        <section className="mx-auto mt-10 max-w-3xl px-4">
          <h2 className="text-xl font-bold tracking-tight text-slate-900">
            {terms.professionals}
          </h2>

          <div className="no-scrollbar mt-4 -mx-4 flex gap-3 overflow-x-auto px-4 pb-1">
            {professionals.map((professional) => (
              <div
                key={professional.id}
                className="w-32 shrink-0 rounded-2xl border border-slate-200 bg-white p-3 text-center"
              >
                <span className="mx-auto mb-2 flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-slate-100">
                  {professional.photoUrl ? (
                    <img src={professional.photoUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <span className="text-lg font-bold text-slate-500">
                      {initials(professional.name)}
                    </span>
                  )}
                </span>
                <p className="truncate text-sm font-semibold text-slate-900">
                  {professional.name}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ----------------------------------------------- horários e local */}
      <section className="mx-auto mt-10 max-w-3xl px-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <ClockIcon className="h-5 w-5 text-slate-400" />
              Horário de funcionamento
            </h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              {WEEKDAY_KEYS.map((key) => {
                const ranges = store.businessHours[key] ?? [];
                const isToday = key === todayKey;
                return (
                  <div
                    key={key}
                    className={`flex justify-between gap-4 ${isToday ? 'font-semibold text-slate-900' : 'text-slate-600'}`}
                  >
                    <dt>{WEEKDAY_LABELS[key]}</dt>
                    <dd className="tabular-nums">
                      {ranges.length === 0
                        ? 'Fechado'
                        : ranges.map((range) => `${range.start}–${range.end}`).join(', ')}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="flex items-center gap-2 font-semibold text-slate-900">
              <MapPinIcon className="h-5 w-5 text-slate-400" />
              Onde fica
            </h2>

            {store.address ? (
              <>
                <p className="mt-3 text-sm text-slate-600">{store.address}</p>
                <a
                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(store.address)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-3 inline-flex h-10 items-center justify-center rounded-xl border border-slate-300 px-4 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Como chegar
                </a>
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">Endereço não informado.</p>
            )}

            {store.phone && (
              <a
                href={`tel:${store.phone.replace(/\D/g, '')}`}
                className="mt-3 flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
              >
                <PhoneIcon className="h-4 w-4 text-slate-400" />
                {store.phone}
              </a>
            )}
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- chamada final */}
      <section className="mx-auto mt-10 max-w-3xl px-4">
        <div
          className="rounded-3xl px-6 py-8 text-center"
          style={{ backgroundColor: brand, color: onBrand }}
        >
          <UsersIcon className="mx-auto h-8 w-8 opacity-80" />
          <h2 className="mt-3 text-2xl font-bold">Pronto para marcar?</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm opacity-90">
            Escolha o horário que cabe no seu dia. Leva menos de um minuto e você não precisa
            criar conta.
          </p>
          <button
            type="button"
            onClick={() => onBook()}
            className="mt-5 inline-flex h-12 items-center justify-center rounded-xl bg-white px-8 text-base font-bold text-slate-900 shadow transition hover:bg-slate-100"
          >
            {terms.bookCta}
          </button>
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          {store.name} · agendamento online
        </p>
      </section>

      {/* ------------------------------------------- barra fixa no celular */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:hidden">
        <button
          type="button"
          onClick={() => onBook()}
          className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-base font-bold"
          style={{ backgroundColor: brand, color: onBrand }}
        >
          <CalendarIcon className="h-5 w-5" />
          {terms.bookCta}
        </button>
      </div>
    </div>
  );
}

function groupByCategory(
  services: PublicStorePayload['services'],
): Array<[string, PublicStorePayload['services']]> {
  const groups = new Map<string, PublicStorePayload['services']>();
  for (const service of services) {
    const key = service.category.trim();
    groups.set(key, [...(groups.get(key) ?? []), service]);
  }
  return [...groups.entries()];
}
