import { createHmac } from 'node:crypto';
import { afterEach, describe, expect, it } from 'vitest';

import {
  confirmationParameters,
  extractInboundMessages,
  getWhatsAppConfig,
  normalizeRecipient,
  verifyWebhookSignature,
} from './whatsapp';

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe('normalizeRecipient', () => {
  it('adds the country code to a local number only', () => {
    expect(normalizeRecipient('(11) 98888-7777')).toBe('5511988887777');
    expect(normalizeRecipient('5511988887777')).toBe('5511988887777');
    expect(normalizeRecipient('')).toBe('');
  });
});

describe('getWhatsAppConfig', () => {
  it('is null until the credentials are present', () => {
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    expect(getWhatsAppConfig()).toBeNull();
  });

  it('defaults the api version and language', () => {
    process.env.WHATSAPP_PHONE_NUMBER_ID = '123';
    process.env.WHATSAPP_ACCESS_TOKEN = 'token';
    delete process.env.WHATSAPP_API_VERSION;
    delete process.env.WHATSAPP_TEMPLATE_LANGUAGE;

    const config = getWhatsAppConfig();
    expect(config?.apiVersion).toBe('v21.0');
    expect(config?.templateLanguage).toBe('pt_BR');
  });
});

describe('verifyWebhookSignature', () => {
  const body = JSON.stringify({ hello: 'world' });

  it('accepts a correctly signed body', () => {
    process.env.WHATSAPP_APP_SECRET = 'segredo';
    const signature = `sha256=${createHmac('sha256', 'segredo').update(body).digest('hex')}`;
    expect(verifyWebhookSignature(body, signature)).toBe(true);
  });

  it('rejects a tampered body', () => {
    process.env.WHATSAPP_APP_SECRET = 'segredo';
    const signature = `sha256=${createHmac('sha256', 'segredo').update(body).digest('hex')}`;
    expect(verifyWebhookSignature(`${body} `, signature)).toBe(false);
  });

  it('rejects a missing or malformed header', () => {
    process.env.WHATSAPP_APP_SECRET = 'segredo';
    expect(verifyWebhookSignature(body, null)).toBe(false);
    expect(verifyWebhookSignature(body, 'sha1=abc')).toBe(false);
    expect(verifyWebhookSignature(body, 'sha256=nothex')).toBe(false);
  });

  it('cannot verify without an app secret', () => {
    delete process.env.WHATSAPP_APP_SECRET;
    expect(verifyWebhookSignature(body, 'sha256=abc')).toBe(false);
  });
});

describe('extractInboundMessages', () => {
  it('flattens the Meta payload', () => {
    const payload = {
      object: 'whatsapp_business_account',
      entry: [
        {
          id: '1',
          changes: [
            {
              field: 'messages',
              value: {
                metadata: { phone_number_id: '999' },
                contacts: [{ profile: { name: 'Ana' }, wa_id: '5511988887777' }],
                messages: [
                  {
                    from: '5511988887777',
                    id: 'wamid.1',
                    timestamp: '1710000000',
                    type: 'text',
                    text: { body: 'Oi, quero agendar' },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    expect(extractInboundMessages(payload)).toEqual([
      {
        from: '5511988887777',
        messageId: 'wamid.1',
        timestamp: '1710000000',
        type: 'text',
        text: 'Oi, quero agendar',
        contactName: 'Ana',
        phoneNumberId: '999',
      },
    ]);
  });

  it('ignores status-only callbacks and junk', () => {
    expect(extractInboundMessages({ entry: [{ changes: [{ value: { statuses: [] } }] }] })).toEqual([]);
    expect(extractInboundMessages(null)).toEqual([]);
    expect(extractInboundMessages({})).toEqual([]);
  });
});

describe('confirmationParameters', () => {
  it('lines the template variables up in order', () => {
    expect(
      confirmationParameters({
        customerName: 'Ana',
        storeName: 'Studio Bela',
        serviceName: 'Corte',
        professionalName: 'Bia',
        date: '14/03/2025',
        time: '14:30',
      }),
    ).toEqual(['Ana', 'Studio Bela', 'Corte', '14/03/2025 às 14:30', 'Bia']);
  });
});
