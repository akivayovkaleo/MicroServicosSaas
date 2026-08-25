'use client';

import { useEffect, useState } from 'react';

import { CheckIcon, LinkIcon, WhatsAppIcon } from '@/components/icons';
import { Card } from '@/components/ui';

/**
 * The public link, front and centre.
 *
 * This is the thing the owner has to send to customers for the product to do
 * anything at all, so it gets a permanent home at the top of the agenda.
 */
export function ShareLinkCard({ slug }: { slug: string }) {
  const [origin, setOrigin] = useState('');
  const [copied, setCopied] = useState(false);

  // window is not available while rendering on the server.
  useEffect(() => setOrigin(window.location.origin), []);

  const path = `/loja/${slug}`;
  const fullUrl = origin ? `${origin}${path}` : path;

  async function copy() {
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (insecure context, permissions): select-to-copy still works.
      window.prompt('Copie seu link de agendamento:', fullUrl);
    }
  }

  const shareText = encodeURIComponent(`Agende seu horário pelo link: ${fullUrl}`);

  return (
    <Card className="px-4 py-3">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
          <LinkIcon className="h-5 w-5" />
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-slate-500">Seu link de agendamento</p>
          <a
            href={path}
            target="_blank"
            rel="noreferrer"
            className="block truncate text-sm font-semibold text-slate-900 hover:text-brand-700"
          >
            {fullUrl}
          </a>
        </div>
      </div>

      {/* Full-width buttons on the phone, inline once there is room. */}
      <div className="mt-3 flex gap-2 sm:mt-2 sm:justify-end">
        <button
          type="button"
          onClick={() => void copy()}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:h-9 sm:flex-none"
        >
          {copied ? (
            <>
              <CheckIcon className="h-4 w-4 text-emerald-600" />
              Copiado
            </>
          ) : (
            'Copiar'
          )}
        </button>

        <a
          href={`https://wa.me/?text=${shareText}`}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 text-sm font-semibold text-white transition hover:bg-emerald-700 sm:h-9 sm:flex-none"
        >
          <WhatsAppIcon className="h-4 w-4" />
          Compartilhar
        </a>
      </div>
    </Card>
  );
}
