import type { BusinessHours } from './types';

export const DEFAULT_TIMEZONE = 'America/Sao_Paulo';
export const DEFAULT_PRIMARY_COLOR = '#7C3AED';

/** Monday–Friday 09:00–18:00, Saturday 09:00–13:00, closed on Sunday. */
export function DEFAULT_BUSINESS_HOURS(): BusinessHours {
  const weekday = [{ start: '09:00', end: '18:00' }];
  return {
    dom: [],
    seg: [...weekday],
    ter: [...weekday],
    qua: [...weekday],
    qui: [...weekday],
    sex: [...weekday],
    sab: [{ start: '09:00', end: '13:00' }],
  };
}

export const COLOR_PRESETS = [
  { name: 'Violeta', value: '#7C3AED' },
  { name: 'Rosa', value: '#DB2777' },
  { name: 'Âmbar', value: '#D97706' },
  { name: 'Esmeralda', value: '#059669' },
  { name: 'Azul', value: '#2563EB' },
  { name: 'Grafite', value: '#334155' },
];

/** Timezones a Brazilian shop realistically picks. */
export const TIMEZONE_OPTIONS = [
  { value: 'America/Sao_Paulo', label: 'Brasília (GMT-3)' },
  { value: 'America/Manaus', label: 'Manaus (GMT-4)' },
  { value: 'America/Cuiaba', label: 'Cuiabá (GMT-4)' },
  { value: 'America/Belem', label: 'Belém (GMT-3)' },
  { value: 'America/Fortaleza', label: 'Fortaleza (GMT-3)' },
  { value: 'America/Recife', label: 'Recife (GMT-3)' },
  { value: 'America/Rio_Branco', label: 'Rio Branco (GMT-5)' },
  { value: 'America/Noronha', label: 'Fernando de Noronha (GMT-2)' },
];
