'use client';

import { useRef, useState } from 'react';

import { ImageIcon, TrashIcon } from '@/components/icons';
import { Spinner } from '@/components/ui';
import { apiUpload, errorMessage } from '@/lib/client/api';
import { isDemoMode } from '@/lib/demo/config';
import { cn } from '@/lib/format';

/**
 * Image picker with preview and upload to Firebase Storage.
 *
 * The file is downscaled in the browser before it leaves the device: a 6 MB
 * photo straight from a phone camera would otherwise blow the request limit
 * and make the public page slow to paint — and the public page is the demo.
 */

const MAX_EDGE = 1200;
/** No modo demo a imagem vira data URL no localStorage, que é apertado. */
const DEMO_MAX_EDGE = 640;
const QUALITY = 0.82;

async function downscale(file: File, maxEdge = MAX_EDGE): Promise<Blob> {
  // Arquivo já pequeno vai como está — reencodar só perderia qualidade.
  if (file.size < 300 * 1024 && maxEdge === MAX_EDGE) return file;

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;

  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const context = canvas.getContext('2d');
  if (!context) return file;

  context.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', QUALITY),
  );
  return blob && blob.size < file.size ? blob : file;
}

export function ImageUploadField({
  label,
  hint,
  kind,
  storeId,
  value,
  onChange,
  aspect = 'square',
}: {
  label: string;
  hint?: string;
  kind: 'logo' | 'cover' | 'professional';
  storeId: string;
  value: string | null;
  onChange: (url: string | null) => void;
  aspect?: 'square' | 'wide';
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File) {
    setError(null);
    setUploading(true);

    try {
      // Sem servidor, a imagem vira data URL e mora no próprio registro.
      if (isDemoMode()) {
        const blob = await downscale(file, DEMO_MAX_EDGE);
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
          reader.readAsDataURL(blob);
        });
        onChange(dataUrl);
        return;
      }

      const blob = await downscale(file);
      const form = new FormData();
      form.append('file', new File([blob], file.name, { type: blob.type || file.type }));
      form.append('kind', kind);

      const data = await apiUpload<{ url: string }>(
        `/api/admin/stores/${storeId}/upload`,
        form,
      );
      onChange(data.url);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  }

  return (
    <div className="space-y-1.5">
      <p className="block text-sm font-medium text-slate-700">{label}</p>

      <div className="flex items-center gap-3">
        <div
          className={cn(
            'relative shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100',
            aspect === 'wide' ? 'h-20 w-36' : 'h-20 w-20',
          )}
        >
          {value ? (
            <img src={value} alt="" className="h-full w-full object-cover" />
          ) : (
            <span className="flex h-full w-full items-center justify-center text-slate-300">
              <ImageIcon className="h-7 w-7" />
            </span>
          )}

          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center bg-white/70">
              <Spinner className="h-5 w-5 text-brand-600" />
            </span>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={uploading}
            className="h-9 rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {value ? 'Trocar imagem' : 'Enviar imagem'}
          </button>

          {value && (
            <button
              type="button"
              onClick={() => onChange(null)}
              disabled={uploading}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-sm font-medium text-slate-500 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
            >
              <TrashIcon className="h-4 w-4" />
              Remover
            </button>
          )}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void handleFile(file);
        }}
      />

      {error ? (
        <p className="text-sm text-red-600">{error}</p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}
