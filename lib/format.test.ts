import { describe, expect, it } from 'vitest';

import {
  contrastText,
  formatCurrency,
  formatDuration,
  isValidSlug,
  maskPhoneInput,
  slugify,
  toE164,
} from './format';

describe('formatDuration', () => {
  it('reads like a human would say it', () => {
    expect(formatDuration(30)).toBe('30 min');
    expect(formatDuration(60)).toBe('1h');
    expect(formatDuration(90)).toBe('1h30');
    expect(formatDuration(125)).toBe('2h05');
  });
});

describe('formatCurrency', () => {
  it('formats Brazilian reais', () => {
    expect(formatCurrency(90).replace(/ /g, ' ')).toBe('R$ 90,00');
  });
});

describe('slugify', () => {
  it('strips accents and punctuation', () => {
    expect(slugify('Salão da Ana & Cia')).toBe('salao-da-ana-cia');
    expect(slugify('  Studio  Beleza  ')).toBe('studio-beleza');
  });

  it('produces slugs that pass validation', () => {
    expect(isValidSlug(slugify('Espaço Bem Estar'))).toBe(true);
    expect(isValidSlug('a')).toBe(false);
    expect(isValidSlug('-ana')).toBe(false);
  });
});

describe('maskPhoneInput', () => {
  it('masks progressively', () => {
    expect(maskPhoneInput('11')).toBe('11');
    expect(maskPhoneInput('1198')).toBe('(11) 98');
    expect(maskPhoneInput('11988887777')).toBe('(11) 98888-7777');
    expect(maskPhoneInput('1133334444')).toBe('(11) 3333-4444');
  });
});

describe('toE164', () => {
  it('adds the Brazilian country code once', () => {
    expect(toE164('(11) 98888-7777')).toBe('5511988887777');
    expect(toE164('5511988887777')).toBe('5511988887777');
  });

  it('returns empty for empty input', () => {
    expect(toE164('')).toBe('');
  });
});

describe('contrastText', () => {
  it('keeps text readable on any brand colour', () => {
    expect(contrastText('#7C3AED')).toBe('#ffffff');
    expect(contrastText('#FDE68A')).toBe('#111827');
  });
});
