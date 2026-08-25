import { describe, expect, it } from 'vitest';

import {
  amountForKind,
  buildPixPayload,
  clampPercent,
  crc16,
  depositAmount,
  remainingAmount,
  requiresDeposit,
} from './payments';

const corte = { price: 90, depositPercent: 30 };

describe('depositAmount', () => {
  it('calcula o percentual sobre o preço', () => {
    expect(depositAmount(corte)).toBe(27);
    expect(depositAmount({ price: 89.9, depositPercent: 50 })).toBe(44.95);
  });

  it('arredonda ao centavo em vez de deixar dízima', () => {
    expect(depositAmount({ price: 100, depositPercent: 33 })).toBe(33);
    expect(depositAmount({ price: 49.99, depositPercent: 30 })).toBe(15);
  });

  it('não cobra sinal de serviço grátis ou sem percentual', () => {
    expect(depositAmount({ price: 0, depositPercent: 30 })).toBe(0);
    expect(depositAmount({ price: 90, depositPercent: 0 })).toBe(0);
    expect(requiresDeposit({ price: 90, depositPercent: 0 })).toBe(false);
    expect(requiresDeposit(corte)).toBe(true);
  });
});

describe('clampPercent', () => {
  it('mantém o percentual entre 0 e 100', () => {
    expect(clampPercent(-10)).toBe(0);
    expect(clampPercent(150)).toBe(100);
    expect(clampPercent(30.4)).toBe(30);
    expect(clampPercent(Number.NaN)).toBe(0);
  });
});

describe('amountForKind', () => {
  it('cobra o valor cheio ou só o sinal', () => {
    expect(amountForKind(corte, 'total')).toBe(90);
    expect(amountForKind(corte, 'sinal')).toBe(27);
    expect(amountForKind(corte, 'nenhum')).toBe(0);
  });
});

describe('remainingAmount', () => {
  const pago = (amount: number) =>
    ({ method: 'pix', kind: 'sinal', amount, total: 90, status: 'pago', paidAt: null, reference: 'x' }) as const;

  it('desconta o que já foi pago', () => {
    expect(remainingAmount(pago(27), 90)).toBe(63);
    expect(remainingAmount(pago(90), 90)).toBe(0);
  });

  it('cobra tudo quando não houve pagamento confirmado', () => {
    expect(remainingAmount(null, 90)).toBe(90);
    expect(remainingAmount({ ...pago(27), status: 'pendente' }, 90)).toBe(90);
  });
});

describe('crc16', () => {
  it('bate com o vetor canônico do CRC-16/CCITT-FALSE', () => {
    expect(crc16('123456789')).toBe('29B1');
  });

  it('muda quando qualquer byte do payload muda', () => {
    expect(crc16('000201')).not.toBe(crc16('000202'));
  });
});

/** Percorre um BR Code campo a campo, validando os tamanhos declarados. */
function parseEmv(payload: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let cursor = 0;

  while (cursor < payload.length) {
    const id = payload.slice(cursor, cursor + 2);
    const length = Number(payload.slice(cursor + 2, cursor + 4));
    expect(Number.isInteger(length)).toBe(true);

    const value = payload.slice(cursor + 4, cursor + 4 + length);
    expect(value).toHaveLength(length);

    fields[id] = value;
    cursor += 4 + length;
  }

  expect(cursor).toBe(payload.length); // nenhum campo estourou o payload
  return fields;
}

describe('buildPixPayload', () => {
  const payload = buildPixPayload({
    key: 'contato@studiobela.com',
    merchantName: 'Studio Bela Hair',
    merchantCity: 'São Paulo',
    amount: 27,
    txid: 'AG12345',
  });

  it('começa com o indicador de versão do BR Code', () => {
    expect(payload.startsWith('000201')).toBe(true);
  });

  it('tem uma estrutura EMV íntegra, campo a campo', () => {
    const fields = parseEmv(payload);
    expect(fields['00']).toBe('01'); // versão
    expect(fields['53']).toBe('986'); // BRL
    expect(fields['54']).toBe('27.00'); // valor
    expect(fields['58']).toBe('BR');
    expect(fields['26']).toContain('BR.GOV.BCB.PIX');
    expect(fields['26']).toContain('contato@studiobela.com');
  });

  it('fecha com um CRC consistente com o próprio conteúdo', () => {
    const semCrc = payload.slice(0, -4);
    expect(payload.slice(-4)).toBe(crc16(semCrc));
  });

  it('remove acentos do nome e da cidade, que o padrão não aceita', () => {
    expect(payload).toContain('SAO PAULO');
    expect(payload).not.toMatch(/[ãáéíóúç]/i);
  });
});
