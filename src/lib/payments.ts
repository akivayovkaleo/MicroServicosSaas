import type { Payment, PaymentKind, PaymentMethod, Service } from './types';

/**
 * Regras de cobrança de sinal.
 *
 * Puro e sem I/O, como o motor de horários: a mesma conta vale no checkout do
 * link público, no painel e em qualquer gateway que entre no lugar do
 * simulado.
 */

/** Valor do sinal de um serviço, arredondado ao centavo. */
export function depositAmount(service: Pick<Service, 'price' | 'depositPercent'>): number {
  const percent = clampPercent(service.depositPercent);
  if (percent === 0 || service.price <= 0) return 0;
  return Math.round(service.price * percent) / 100;
}

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(100, Math.max(0, Math.round(value)));
}

export function requiresDeposit(service: Pick<Service, 'price' | 'depositPercent'>): boolean {
  return depositAmount(service) > 0;
}

/** O que o cliente paga agora, dada a opção escolhida. */
export function amountForKind(
  service: Pick<Service, 'price' | 'depositPercent'>,
  kind: PaymentKind,
): number {
  if (kind === 'total') return Math.max(0, service.price);
  if (kind === 'sinal') return depositAmount(service);
  return 0;
}

/** Quanto ainda será pago no balcão, no dia do atendimento. */
export function remainingAmount(payment: Payment | null, price: number): number {
  if (!payment || payment.status !== 'pago') return Math.max(0, price);
  return Math.max(0, Math.round((price - payment.amount) * 100) / 100);
}

/**
 * Chave Pix "copia e cola" no formato EMV do BR Code.
 *
 * Montada de verdade — com os campos, os tamanhos e o CRC16 que o padrão do
 * Banco Central exige — para que a tela de checkout mostre um código com a
 * cara e o tamanho do real. Sem PSP configurado ele não liquida nada; trocar
 * a simulação por um gateway é substituir esta função.
 */
export function buildPixPayload(input: {
  key: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txid: string;
}): string {
  const name = sanitize(input.merchantName, 25) || 'ESTABELECIMENTO';
  const city = sanitize(input.merchantCity, 15) || 'SAO PAULO';
  const txid = sanitize(input.txid, 25).replace(/[^A-Z0-9]/g, '') || '***';

  const merchantAccount =
    field('00', 'BR.GOV.BCB.PIX') + field('01', input.key.trim());

  const payload =
    field('00', '01') +
    field('26', merchantAccount) +
    field('52', '0000') +
    field('53', '986') +
    field('54', input.amount.toFixed(2)) +
    field('58', 'BR') +
    field('59', name) +
    field('60', city) +
    field('62', field('05', txid));

  const withCrcTag = `${payload}6304`;
  return withCrcTag + crc16(withCrcTag);
}

/** Campo EMV: id + tamanho em 2 dígitos + valor. */
function field(id: string, value: string): string {
  return id + String(value.length).padStart(2, '0') + value;
}

function sanitize(value: string, max: number): string {
  return value
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .trim()
    .slice(0, max);
}

/** CRC16/CCITT-FALSE, o algoritmo que o BR Code exige. */
export function crc16(payload: string): string {
  let crc = 0xffff;

  for (let index = 0; index < payload.length; index += 1) {
    crc ^= payload.charCodeAt(index) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }

  return crc.toString(16).toUpperCase().padStart(4, '0');
}

/** Referência legível para o cliente citar no caixa. */
export function paymentReference(method: PaymentMethod, seed = Date.now()): string {
  const prefix = method === 'pix' ? 'PIX' : method === 'cartao' ? 'CRD' : 'BAL';
  return `${prefix}${seed.toString(36).toUpperCase().slice(-8)}`;
}
