'use client';

import { MapPinIcon, PhoneIcon } from '@/components/icons';
import type { PublicStore } from '@/lib/server/public-store';
import { formatPhoneBR, initials } from '@/lib/format';
import { WEEKDAY_KEYS, WEEKDAY_SHORT } from '@/lib/types';

/** Branding header of the public page: cover, logo, address and opening hours. */
export function StoreHeader({
  store,
  terms,
  compact = false,
}: {
  store: PublicStore;
  terms: { bookCta: string };
  /** Past the first step the branding shrinks to give the wizard the screen. */
  compact?: boolean;
}) {
  return (
    <header>
      <div
        className={compact ? 'h-16 transition-all sm:h-20' : 'h-32 transition-all sm:h-44'}
        style={{ backgroundColor: store.primaryColor }}
      >
        {store.coverPhotoUrl && (
          <img
            src={store.coverPhotoUrl}
            alt=""
            className="h-full w-full object-cover"
            fetchPriority="high"
          />
        )}
      </div>

      <div className="mx-auto max-w-2xl px-4">
        <div className="relative z-10 -mt-10 flex items-end gap-3">
          <span className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-slate-50 bg-white shadow-sm">
            {store.logoUrl ? (
              <img src={store.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <span
                className="flex h-full w-full items-center justify-center text-xl font-bold text-white"
                style={{ backgroundColor: store.primaryColor }}
              >
                {initials(store.name)}
              </span>
            )}
          </span>
        </div>

        <div className="mt-3">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{store.name}</h1>

          <div className={`mt-1.5 flex-wrap gap-x-4 gap-y-1 text-sm text-slate-600 ${compact ? 'hidden' : 'flex'}`}>
            {store.address && (
              <span className="inline-flex items-center gap-1.5">
                <MapPinIcon className="h-4 w-4 text-slate-400" />
                {store.address}
              </span>
            )}
            {store.phone && (
              <a
                href={`tel:${store.phone.replace(/\D/g, '')}`}
                className="inline-flex items-center gap-1.5 hover:underline"
              >
                <PhoneIcon className="h-4 w-4 text-slate-400" />
                {formatPhoneBR(store.phone)}
              </a>
            )}
          </div>

          {!compact && <OpeningHours store={store} />}
        </div>

        {!compact && (
          <p className="mt-4 text-sm text-slate-500">
            {terms.bookCta} em poucos toques, sem cadastro.
          </p>
        )}
      </div>
    </header>
  );
}

function OpeningHours({ store }: { store: PublicStore }) {
  const rows = WEEKDAY_KEYS.map((key) => ({
    key,
    label: WEEKDAY_SHORT[key],
    ranges: store.businessHours[key] ?? [],
  }));

  if (rows.every((row) => row.ranges.length === 0)) return null;

  return (
    <details className="mt-2 text-sm">
      <summary className="cursor-pointer text-slate-500 hover:text-slate-800">
        Horário de funcionamento
      </summary>
      <dl className="mt-2 grid grid-cols-[3rem_1fr] gap-x-3 gap-y-1 rounded-xl bg-white p-3 text-slate-600 ring-1 ring-slate-200">
        {rows.map((row) => (
          <div key={row.key} className="contents">
            <dt className="font-medium text-slate-500">{row.label}</dt>
            <dd className="tabular-nums">
              {row.ranges.length === 0
                ? 'Fechado'
                : row.ranges.map((range) => `${range.start}–${range.end}`).join(', ')}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
