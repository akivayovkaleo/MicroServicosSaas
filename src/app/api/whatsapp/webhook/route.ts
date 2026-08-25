import { NextResponse } from 'next/server';

import { db, isAdminConfigured } from '@/lib/server/firebase-admin';
import { FieldValue } from '@/lib/server/firebase-admin';
import { extractInboundMessages, verifyWebhookSignature } from '@/lib/whatsapp';

/**
 * WhatsApp Cloud API webhook.
 *
 * Today it does two jobs: it answers Meta's subscription challenge, and it
 * logs whatever arrives. The conversational booking bot is a later phase and
 * will read the same `whatsappInbound` collection — nothing here has to change
 * for it, which is why the endpoint exists now.
 */

export const dynamic = 'force-dynamic';

/** Meta's subscription handshake: echo hub.challenge when the token matches. */
export async function GET(request: Request): Promise<NextResponse> {
  const params = new URL(request.url).searchParams;
  const mode = params.get('hub.mode');
  const token = params.get('hub.verify_token');
  const challenge = params.get('hub.challenge') ?? '';

  const expected = process.env.WHATSAPP_VERIFY_TOKEN;
  if (!expected) {
    console.error('[whatsapp] WHATSAPP_VERIFY_TOKEN não configurado.');
    return new NextResponse('webhook not configured', { status: 500 });
  }

  if (mode === 'subscribe' && token === expected) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { 'Content-Type': 'text/plain' },
    });
  }

  return new NextResponse('forbidden', { status: 403 });
}

export async function POST(request: Request): Promise<NextResponse> {
  // The raw body is required verbatim to check the signature.
  const raw = await request.text();
  const signature = request.headers.get('x-hub-signature-256');

  if (process.env.WHATSAPP_APP_SECRET) {
    if (!verifyWebhookSignature(raw, signature)) {
      console.warn('[whatsapp] assinatura inválida no webhook.');
      return new NextResponse('invalid signature', { status: 401 });
    }
  } else {
    // Without an app secret there is nothing to verify against. Log loudly
    // rather than silently accepting anonymous traffic in production.
    console.warn('[whatsapp] WHATSAPP_APP_SECRET ausente: webhook sem verificação de assinatura.');
  }

  let payload: unknown;
  try {
    payload = JSON.parse(raw);
  } catch {
    return new NextResponse('bad request', { status: 400 });
  }

  const messages = extractInboundMessages(payload);
  for (const message of messages) {
    console.info('[whatsapp] mensagem recebida de', message.from, '-', message.text ?? message.type);
  }

  // Meta retries anything that is not a fast 200, so persistence failures are
  // swallowed on purpose: losing a log line beats a retry storm.
  if (messages.length > 0 && isAdminConfigured()) {
    try {
      const batch = db().batch();
      for (const message of messages) {
        const ref = db()
          .collection('whatsappInbound')
          .doc(message.messageId || db().collection('whatsappInbound').doc().id);
        batch.set(
          ref,
          { ...message, receivedAt: FieldValue.serverTimestamp(), handled: false },
          { merge: true },
        );
      }
      await batch.commit();
    } catch (error) {
      console.error('[whatsapp] falha ao registrar mensagem recebida:', error);
    }
  }

  return NextResponse.json({ received: true });
}
