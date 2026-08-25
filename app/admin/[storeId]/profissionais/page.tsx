'use client';

import { useState } from 'react';

import { ProfessionalFormModal } from '@/components/professional-form-modal';
import { useStore } from '@/components/store-provider';
import { ConfirmDialog } from '@/components/ui/modal';
import { PencilIcon, PlusIcon, TrashIcon, UsersIcon } from '@/components/icons';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, Toggle } from '@/components/ui';
import { apiDelete, apiPatch, errorMessage } from '@/lib/client/api';
import { initials } from '@/lib/format';
import type { Professional } from '@/lib/types';

/** The team: who works, when, and which services they perform. */
export default function ProfessionalsPage() {
  const { store, services, professionals, setProfessionals, vertical, reload } = useStore();

  const [editing, setEditing] = useState<Professional | null>(null);
  const [creating, setCreating] = useState(false);
  const [removing, setRemoving] = useState<Professional | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function toggleActive(professional: Professional, active: boolean) {
    setError(null);
    setProfessionals(
      professionals.map((item) => (item.id === professional.id ? { ...item, active } : item)),
    );

    try {
      await apiPatch(`/api/admin/stores/${store!.id}/professionals/${professional.id}`, { active });
    } catch (caught) {
      setError(errorMessage(caught));
      setProfessionals(professionals);
    }
  }

  async function handleRemove() {
    if (!removing) return;
    setBusy(true);
    setError(null);

    try {
      const result = await apiDelete<{ deleted: boolean; message?: string }>(
        `/api/admin/stores/${store!.id}/professionals/${removing.id}`,
      );
      if (result.deleted) {
        setProfessionals(professionals.filter((item) => item.id !== removing.id));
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

  function serviceNames(professional: Professional): string {
    if (professional.serviceIds.length === 0) return `Todos os ${vertical.terms.services}`;
    const names = professional.serviceIds
      .map((id) => services.find((service) => service.id === id)?.name)
      .filter(Boolean);
    return names.length > 0 ? names.join(', ') : 'Nenhum serviço selecionado';
  }

  return (
    <>
      <PageHeader
        title={vertical.terms.professionals}
        description={`Quem atende, com quais ${vertical.terms.services} e em quais horários.`}
        action={
          <Button onClick={() => setCreating(true)} disabled={services.length === 0}>
            <PlusIcon className="h-4 w-4" />
            Novo
          </Button>
        }
      />

      {services.length === 0 && (
        <div className="mb-4">
          <Alert tone="warning">
            Cadastre pelo menos um {vertical.terms.service} antes de montar sua equipe.
          </Alert>
        </div>
      )}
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

      {professionals.length === 0 ? (
        <Card>
          <EmptyState
            icon={<UsersIcon className="mx-auto h-10 w-10" />}
            title={`Nenhum ${vertical.terms.professional} cadastrado`}
            message={`Cada ${vertical.terms.professional} tem a própria agenda. Se você atende sozinho, cadastre a si mesmo.`}
            action={
              <Button onClick={() => setCreating(true)} disabled={services.length === 0}>
                <PlusIcon className="h-4 w-4" />
                Cadastrar
              </Button>
            }
          />
        </Card>
      ) : (
        <Card className="divide-y divide-slate-200">
          {professionals.map((professional) => (
            <div key={professional.id} className="flex items-center gap-3 px-4 py-3.5">
              {professional.photoUrl ? (
                <img
                  src={professional.photoUrl}
                  alt=""
                  className="h-11 w-11 shrink-0 rounded-full object-cover"
                />
              ) : (
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-700">
                  {initials(professional.name)}
                </span>
              )}

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-slate-900">{professional.name}</p>
                  {!professional.active && <Badge tone="slate">Inativo</Badge>}
                  {professional.workingHours && <Badge tone="blue">Horário próprio</Badge>}
                </div>
                <p className="mt-0.5 line-clamp-1 text-sm text-slate-500">
                  {serviceNames(professional)}
                </p>
              </div>

              <Toggle
                checked={professional.active}
                onChange={(value) => void toggleActive(professional, value)}
                label={`Ativar ${professional.name}`}
              />

              <button
                type="button"
                onClick={() => setEditing(professional)}
                aria-label={`Editar ${professional.name}`}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
              >
                <PencilIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setRemoving(professional)}
                aria-label={`Excluir ${professional.name}`}
                className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            </div>
          ))}
        </Card>
      )}

      {store && (
        <ProfessionalFormModal
          open={creating || editing !== null}
          professional={editing}
          store={store}
          services={services}
          termProfessional={vertical.terms.professional}
          onClose={() => {
            setCreating(false);
            setEditing(null);
          }}
          onSaved={(saved) => {
            setProfessionals(
              professionals.some((item) => item.id === saved.id)
                ? professionals.map((item) => (item.id === saved.id ? saved : item))
                : [...professionals, saved],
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
        title="Excluir profissional"
        message={`"${removing?.name}" será removido. Se houver agendamentos futuros, será apenas desativado para preservar a agenda.`}
        confirmLabel="Excluir"
      />
    </>
  );
}
