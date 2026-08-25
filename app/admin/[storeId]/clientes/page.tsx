'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';

import { CustomerDetailModal } from '@/components/customer-detail-modal';
import { useStore } from '@/components/store-provider';
import { PhoneIcon, UserIcon, WhatsAppIcon } from '@/components/icons';
import {
  Badge,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  SkeletonList,
} from '@/components/ui';
import { apiGet, errorMessage } from '@/lib/client/api';
import { formatPhoneBR, initials, onlyDigits, toE164 } from '@/lib/format';
import { formatDateBR } from '@/lib/scheduling/time';
import type { Customer } from '@/lib/types';

export interface CustomerWithStats extends Customer {
  stats: { total: number; completed: number; noShow: number; last: string | null };
}

/** The customer list, with visit history one tap away. */
export default function CustomersPage() {
  const { store, vertical } = useStore();

  const [customers, setCustomers] = useState<CustomerWithStats[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<CustomerWithStats | null>(null);

  const load = useCallback(async () => {
    if (!store) return;
    setError(null);
    setCustomers(null);

    try {
      const data = await apiGet<{ customers: CustomerWithStats[] }>(
        `/api/admin/stores/${store.id}/customers`,
      );
      setCustomers(data.customers);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }, [store]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    if (!customers) return null;
    const term = query.trim().toLowerCase();
    if (!term) return customers;

    const digits = onlyDigits(term);
    return customers.filter(
      (customer) =>
        customer.name.toLowerCase().includes(term) ||
        (digits.length >= 3 && onlyDigits(customer.phone).includes(digits)),
    );
  }, [customers, query]);

  return (
    <>
      <PageHeader
        title={vertical.terms.customers}
        description="Todo mundo que já agendou, com histórico de visitas."
      />

      <div className="mb-4">
        <Input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar por nome ou telefone…"
          aria-label="Buscar cliente"
        />
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => void load()} />
      ) : filtered === null ? (
        <Card>
          <SkeletonList rows={5} />
        </Card>
      ) : filtered.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UserIcon className="mx-auto h-10 w-10" />}
            title={query ? 'Nenhum cliente encontrado' : 'Nenhum cliente ainda'}
            message={
              query
                ? 'Tente outro nome ou telefone.'
                : 'Assim que alguém agendar pelo seu link ou pelo painel, aparece aqui.'
            }
          />
        </Card>
      ) : (
        <Card className="divide-y divide-slate-200">
          {filtered.map((customer) => (
            <button
              key={customer.id}
              type="button"
              onClick={() => setSelected(customer)}
              className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition hover:bg-slate-50"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold text-slate-600">
                {initials(customer.name)}
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-900">{customer.name}</p>
                  {customer.stats.noShow > 0 && (
                    <Badge tone="amber">
                      {customer.stats.noShow} falta{customer.stats.noShow > 1 ? 's' : ''}
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 flex items-center gap-1 text-sm text-slate-500">
                  <PhoneIcon className="h-3.5 w-3.5" />
                  {formatPhoneBR(customer.phone)}
                </p>
              </div>

              <div className="shrink-0 text-right">
                <p className="text-sm font-semibold text-slate-800">
                  {customer.stats.completed} visita{customer.stats.completed === 1 ? '' : 's'}
                </p>
                {customer.stats.last && (
                  <p className="text-xs text-slate-400">
                    última {formatDateBR(customer.stats.last.slice(0, 10))}
                  </p>
                )}
              </div>

              {customer.phone && (
                <a
                  href={`https://wa.me/${toE164(customer.phone)}`}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(event) => event.stopPropagation()}
                  aria-label={`Chamar ${customer.name} no WhatsApp`}
                  className="rounded-lg p-2 text-emerald-600 transition hover:bg-emerald-50"
                >
                  <WhatsAppIcon className="h-5 w-5" />
                </a>
              )}
            </button>
          ))}
        </Card>
      )}

      {store && selected && (
        <CustomerDetailModal
          open
          customer={selected}
          storeId={store.id}
          onClose={() => setSelected(null)}
          onUpdated={(updated) => {
            setCustomers(
              (current) =>
                current?.map((item) =>
                  item.id === updated.id ? { ...item, ...updated } : item,
                ) ?? null,
            );
            setSelected((current) => (current ? { ...current, ...updated } : current));
          }}
        />
      )}
    </>
  );
}
