'use client';

import { useMemo, useState } from 'react';

import { ServiceFormModal } from '@/components/service-form-modal';
import { useStore } from '@/components/store-provider';
import { ConfirmDialog } from '@/components/ui/modal';
import { PencilIcon, PlusIcon, ScissorsIcon, TrashIcon } from '@/components/icons';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Toggle,
} from '@/components/ui';
import { apiDelete, apiPatch, errorMessage } from '@/lib/client/api';
import { formatCurrency, formatDuration } from '@/lib/format';
import type { Service } from '@/lib/types';

/** Service catalogue: name, duration and price — what the whole agenda is built on. */
export default function ServicesPage() {
  const { store, services, setServices, vertical, reload } = useStore();

  const [editing, setEditing] = useState<Service | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Service | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const grouped = useMemo(() => {
    const groups = new Map<string, Service[]>();
    for (const service of services) {
      const key = service.category.trim() || 'Sem categoria';
      groups.set(key, [...(groups.get(key) ?? []), service]);
    }
    return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b, 'pt-BR'));
  }, [services]);

  async function toggleActive(service: Service, active: boolean) {
    setError(null);
    // Optimistic: the switch must feel instant behind a counter.
    setServices(services.map((item) => (item.id === service.id ? { ...item, active } : item)));

    try {
      await apiPatch(`/api/admin/stores/${store!.id}/services/${service.id}`, { active });
    } catch (caught) {
      setError(errorMessage(caught));
      setServices(services);
    }
  }

  async function handleRemove() {
    if (!removing) return;
    setBusy(true);
    setError(null);

    try {
      const result = await apiDelete<{ deleted: boolean; message?: string }>(
        `/api/admin/stores/${store!.id}/services/${removing.id}`,
      );
      if (result.deleted) {
        setServices(services.filter((item) => item.id !== removing.id));
      } else {
        setNotice(result.message ?? null);
        await reload();
      }
      setRemoving(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeader
        title={vertical.terms.servicePlural}
        description="Duração e preço definem os horários que aparecem no seu link."
        action={
          <Button onClick={() => setCreating(true)}>
            <PlusIcon className="h-4 w-4" />
            Novo
          </Button>
        }
      />

      {notice && (
        <div className="mb-4">
          <Alert tone="warning">{notice}</Alert>
        </div>
      )}
      {error && (
        <div className="mb-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}

      {services.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ScissorsIcon className="mx-auto h-10 w-10" />}
            title={`Nenhum ${vertical.terms.service} cadastrado`}
            message={`Cadastre o que você oferece, com duração e preço. É a partir daqui que o sistema calcula os horários livres.`}
            action={
              <Button onClick={() => setCreating(true)}>
                <PlusIcon className="h-4 w-4" />
                Cadastrar {vertical.terms.service}
              </Button>
            }
          />
        </Card>
      ) : (
        <div className="space-y-5">
          {grouped.map(([category, items]) => (
            <section key={category}>
              <h2 className="mb-2 text-sm font-semibold text-slate-600">{category}</h2>
              <Card className="divide-y divide-slate-200">
                {items.map((service) => (
                  <div key={service.id} className="flex items-center gap-3 px-4 py-3.5">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-semibold text-slate-900">{service.name}</p>
                        {!service.active && <Badge tone="slate">Inativo</Badge>}
                      </div>
                      <p className="mt-0.5 text-sm text-slate-500">
                        {formatDuration(service.durationMinutes)}
                        {service.price > 0 && ` · ${formatCurrency(service.price)}`}
                      </p>
                      {service.description && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-500">
                          {service.description}
                        </p>
                      )}
                    </div>

                    <Toggle
                      checked={service.active}
                      onChange={(value) => void toggleActive(service, value)}
                      label={`Ativar ${service.name}`}
                    />

                    <button
                      type="button"
                      onClick={() => setEditing(service)}
                      aria-label={`Editar ${service.name}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                    >
                      <PencilIcon className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setRemoving(service)}
                      aria-label={`Excluir ${service.name}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <TrashIcon className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </Card>
            </section>
          ))}
        </div>
      )}

      {store && (
        <ServiceFormModal
          open={creating || editing !== null}
          service={editing}
          storeId={store.id}
          termService={vertical.terms.service}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={(saved) => {
            setServices(
              services.some((item) => item.id === saved.id)
                ? services.map((item) => (item.id === saved.id ? saved : item))
                : [...services, saved],
            );
            setCreating(false);
            setEditing(null);
          }}
        />
      )}

      <ConfirmDialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        onConfirm={() => void handleRemove()}
        loading={busy}
        title="Excluir serviço"
        message={`"${removing?.name}" será removido. Se houver agendamentos futuros, ele será apenas desativado para não quebrar a sua agenda.`}
        confirmLabel="Excluir"
      />
    </>
  );
}
