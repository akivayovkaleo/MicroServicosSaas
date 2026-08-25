/**
 * Testes de integração ponta a ponta.
 *
 * Exercitam o produto inteiro — HTTP, Firestore, autenticação e transações —
 * contra o servidor de desenvolvimento e os emuladores do Firebase. É aqui que
 * se verifica o que os testes unitários não alcançam: isolamento entre lojas,
 * dupla marcação sob concorrência real e o ciclo completo de um agendamento.
 *
 * Como rodar (três terminais):
 *
 *   1. npx firebase-tools emulators:start --only firestore,auth --project demo-agenda
 *   2. npm run dev -- -p 3100
 *   3. npm run test:e2e
 *
 * O .env.local precisa apontar para os emuladores (bloco 6 do .env.example).
 * Nada aqui toca um projeto Firebase real.
 *
 * Variáveis: E2E_BASE_URL (http://127.0.0.1:3100), E2E_AUTH_URL (http://127.0.0.1:9099)
 */

const BASE = process.env.E2E_BASE_URL ?? 'http://127.0.0.1:3100';
const AUTH = `${process.env.E2E_AUTH_URL ?? 'http://127.0.0.1:9099'}/identitytoolkit.googleapis.com/v1`;

let pass = 0;
let fail = 0;

function check(name, ok, detail = '') {
  if (ok) {
    pass += 1;
    console.log(`  \u2713 ${name}`);
  } else {
    fail += 1;
    console.log(`  \u2717 ${name} ${detail}`);
  }
}

async function api(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(BASE + path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    // Non-JSON responses are reported through `text`.
  }
  return { status: response.status, json, text };
}

/** Creates an account straight in the Auth emulator and returns its ID token. */
async function signUp(email) {
  const response = await fetch(`${AUTH}/accounts:signUp?key=fake-api-key`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'senha123', returnSecureToken: true }),
  });
  const data = await response.json();
  if (!data.idToken) throw new Error(`signUp falhou: ${JSON.stringify(data)}`);
  return data.idToken;
}

const hours = (ranges) => ({
  dom: [],
  seg: ranges,
  ter: ranges,
  qua: ranges,
  qui: ranges,
  sex: ranges,
  sab: ranges,
});

const WEEK = [{ start: '09:00', end: '18:00' }];

/** A weekday far enough ahead that the lead time never trims the day. */
function futureWeekday(daysAhead = 10) {
  const date = new Date(Date.now() + daysAhead * 86_400_000);
  while (date.getUTCDay() === 0) date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

/** Fluxo completo: cadastro, loja, catálogo, link público, painel. */
async function fluxoPrincipal() {

  console.log('\n== Autenticação e criação de loja ==');
  const token = await signUp(`dona-${Date.now()}@teste.com`);
  check('emulador de auth emite token', Boolean(token));

  const noAuth = await api('/api/admin/stores');
  check('rota admin exige token', noAuth.status === 401, `(${noAuth.status})`);

  const slug = `studio-teste-${Date.now().toString(36)}`;
  const created = await api('/api/admin/stores', {
    method: 'POST', token,
    body: {
      name: 'Studio Teste', slug, vertical: 'salao',
      address: 'Rua A, 1', phone: '(11) 3333-4444', whatsapp: '(11) 98888-7777',
      timezone: 'America/Sao_Paulo', primaryColor: '#7C3AED',
      businessHours: hours(WEEK), seedSampleServices: false,
    },
  });
  check('loja criada', created.status === 201, JSON.stringify(created.json));
  const storeId = created.json?.store?.id;

  const dup = await api('/api/admin/stores', {
    method: 'POST', token,
    body: {
      name: 'Outro', slug, vertical: 'salao', businessHours: hours(WEEK),
      address: '', phone: '', whatsapp: '', timezone: 'America/Sao_Paulo',
      primaryColor: '#7C3AED', seedSampleServices: false,
    },
  });
  check('slug duplicado é rejeitado', dup.status === 409, `(${dup.status})`);

  console.log('\n== Isolamento entre lojas (multi-tenant) ==');
  const otherToken = await signUp(`outra-${Date.now()}@teste.com`);
  const intruso = await api(`/api/admin/stores/${storeId}`, { token: otherToken });
  check('outro dono não acessa a loja', intruso.status === 403, `(${intruso.status})`);
  const intrusoAgenda = await api(`/api/admin/stores/${storeId}/appointments`, { token: otherToken });
  check('outro dono não lê a agenda', intrusoAgenda.status === 403, `(${intrusoAgenda.status})`);

  console.log('\n== Serviços e profissionais ==');
  const corte = await api(`/api/admin/stores/${storeId}/services`, {
    method: 'POST', token,
    body: { name: 'Corte', durationMinutes: 60, price: 90, category: 'Cabelo', description: '', active: true, order: 0 },
  });
  check('serviço criado', corte.status === 201, JSON.stringify(corte.json));
  const serviceId = corte.json?.service?.id;

  const longo = await api(`/api/admin/stores/${storeId}/services`, {
    method: 'POST', token,
    body: { name: 'Coloração', durationMinutes: 120, price: 220, category: 'Cabelo', description: '', active: true, order: 1 },
  });
  const longServiceId = longo.json?.service?.id;

  const invalido = await api(`/api/admin/stores/${storeId}/services`, {
    method: 'POST', token,
    body: { name: 'X', durationMinutes: 3, price: -5, description: '', category: '', active: true, order: 0 },
  });
  check('validação rejeita serviço inválido', invalido.status === 400, `(${invalido.status})`);

  const ana = await api(`/api/admin/stores/${storeId}/professionals`, {
    method: 'POST', token,
    body: { name: 'Ana', serviceIds: [serviceId, longServiceId], photoUrl: null, active: true, workingHours: null, order: 0 },
  });
  check('profissional criado', ana.status === 201, JSON.stringify(ana.json));
  const anaId = ana.json?.professional?.id;

  // Bia só trabalha de manhã, e não faz coloração.
  const bia = await api(`/api/admin/stores/${storeId}/professionals`, {
    method: 'POST', token,
    body: {
      name: 'Bia', serviceIds: [serviceId], photoUrl: null, active: true, order: 1,
      workingHours: hours([{ start: '09:00', end: '12:00' }]),
    },
  });
  const biaId = bia.json?.professional?.id;

  console.log('\n== Página pública ==');
  const pub = await api(`/api/public/store/${slug}`);
  check('loja pública responde', pub.status === 200);
  check('expõe 2 serviços e 2 profissionais',
    pub.json?.services?.length === 2 && pub.json?.professionals?.length === 2);
  check('não expõe ownerUid', pub.json?.store?.ownerUid === undefined);
  check('não expõe plan', pub.json?.store?.plan === undefined);
  check('traz o dicionário da vertical', pub.json?.terms?.anyProfessional?.includes('profissional'));

  const inexistente = await api('/api/public/store/nao-existe-mesmo');
  check('slug inexistente dá 404', inexistente.status === 404, `(${inexistente.status})`);

  console.log('\n== Motor de disponibilidade ==');
  const date = futureWeekday();
  const av = await api(`/api/public/availability?slug=${slug}&serviceId=${serviceId}&professionalId=any&date=${date}&days=3`);
  check('disponibilidade responde', av.status === 200, JSON.stringify(av.json).slice(0, 200));
  const day0 = av.json?.days?.[0];
  check('primeiro horário é 09:00', day0?.slots?.[0] === '09:00', `(${day0?.slots?.[0]})`);
  check('último horário de 60min é 17:00', day0?.slots?.at(-1) === '17:00', `(${day0?.slots?.at(-1)})`);
  check('ambos livres às 09:00', (day0?.bySlot?.['09:00'] ?? []).length === 2);
  check('só Ana às 14:00 (Bia só de manhã)',
    (day0?.bySlot?.['14:00'] ?? []).length === 1 && day0.bySlot['14:00'][0] === anaId);

  const avBia = await api(`/api/public/availability?slug=${slug}&serviceId=${longServiceId}&professionalId=${biaId}&date=${date}`);
  check('Bia não oferece serviço que não executa', (avBia.json?.days?.[0]?.slots ?? []).length === 0);

  // Domingo: loja fechada.
  const sunday = (() => { const d = new Date(date + 'T12:00:00Z'); while (d.getUTCDay() !== 0) d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0,10); })();
  const avSunday = await api(`/api/public/availability?slug=${slug}&serviceId=${serviceId}&professionalId=any&date=${sunday}`);
  check('domingo fechado não oferece horário', (avSunday.json?.days?.[0]?.slots ?? []).length === 0);

  console.log('\n== Agendamento pelo link público ==');
  const booked = await api('/api/public/book', {
    method: 'POST',
    body: {
      slug, serviceId, professionalId: anaId, date, startTime: '10:00',
      customerName: 'Carla Dias', customerPhone: '(11) 97777-6666',
      customerEmail: '', notes: 'primeira vez', extraFields: {},
    },
  });
  check('agendamento criado', booked.status === 201, JSON.stringify(booked.json));
  check('horário final calculado pela duração', booked.json?.appointment?.endTime === '11:00',
    `(${booked.json?.appointment?.endTime})`);

  const after = await api(`/api/public/availability?slug=${slug}&serviceId=${serviceId}&professionalId=${anaId}&date=${date}`);
  const anaSlots = after.json?.days?.[0]?.slots ?? [];
  check('10:00 sumiu da agenda da Ana', !anaSlots.includes('10:00'));
  check('09:30 sumiu (sobreporia o agendamento)', !anaSlots.includes('09:30'));
  check('09:00 continua livre (termina às 10:00)', anaSlots.includes('09:00'));
  check('11:00 continua livre', anaSlots.includes('11:00'));

  const afterAny = await api(`/api/public/availability?slug=${slug}&serviceId=${serviceId}&professionalId=any&date=${date}`);
  check('10:00 ainda aparece com "qualquer profissional" (Bia livre)',
    (afterAny.json?.days?.[0]?.bySlot?.['10:00'] ?? []).length === 1);

  const conflito = await api('/api/public/book', {
    method: 'POST',
    body: { slug, serviceId, professionalId: anaId, date, startTime: '10:00',
      customerName: 'Outra Pessoa', customerPhone: '(11) 96666-5555', customerEmail: '', notes: '', extraFields: {} },
  });
  check('horário ocupado é recusado', conflito.status === 409, `(${conflito.status})`);

  const passado = await api('/api/public/book', {
    method: 'POST',
    body: { slug, serviceId, professionalId: anaId, date: '2020-01-06', startTime: '10:00',
      customerName: 'Zé', customerPhone: '(11) 96666-5555', customerEmail: '', notes: '', extraFields: {} },
  });
  check('data no passado é recusada', passado.status === 409, `(${passado.status})`);

  const semTelefone = await api('/api/public/book', {
    method: 'POST',
    body: { slug, serviceId, professionalId: anaId, date, startTime: '15:00',
      customerName: 'Zé', customerPhone: '123', customerEmail: '', notes: '', extraFields: {} },
  });
  check('telefone inválido é recusado', semTelefone.status === 400, `(${semTelefone.status})`);

  console.log('\n== Corrida por dupla marcação ==');
  const race = await Promise.all(
    Array.from({ length: 6 }, (_, i) =>
      api('/api/public/book', {
        method: 'POST',
        body: { slug, serviceId, professionalId: anaId, date, startTime: '14:00',
          customerName: `Cliente ${i}`, customerPhone: '(11) 95555-000' + i,
          customerEmail: '', notes: '', extraFields: {} },
      }),
    ),
  );
  const wins = race.filter((r) => r.status === 201).length;
  check(`apenas 1 de 6 tentativas simultâneas vence (foi ${wins})`, wins === 1,
    JSON.stringify(race.map((r) => r.status)));

  console.log('\n== "Qualquer profissional" distribui ==');
  const anySlot = await api('/api/public/book', {
    method: 'POST',
    body: { slug, serviceId, professionalId: 'any', date, startTime: '11:00',
      customerName: 'Dora', customerPhone: '(11) 94444-3333', customerEmail: '', notes: '', extraFields: {} },
  });
  check('agendamento com "qualquer um" escolhe alguém livre', anySlot.status === 201,
    JSON.stringify(anySlot.json));

  console.log('\n== Painel: agenda, status e clientes ==');
  const agenda = await api(`/api/admin/stores/${storeId}/appointments?from=${date}&to=${date}`, { token });
  check('agenda do dia lista os agendamentos', (agenda.json?.appointments ?? []).length >= 3,
    `(${agenda.json?.appointments?.length})`);

  const first = agenda.json.appointments[0];
  const concluido = await api(`/api/admin/stores/${storeId}/appointments/${first.id}`, {
    method: 'PATCH', token, body: { status: 'concluido' },
  });
  check('marcar como concluído', concluido.json?.appointment?.status === 'concluido');

  const clientes = await api(`/api/admin/stores/${storeId}/customers`, { token });
  check('clientes agregam estatísticas', (clientes.json?.customers ?? []).length >= 3);
  const carla = clientes.json.customers.find((c) => c.name === 'Carla Dias');
  check('cliente reconhecido pelo telefone', Boolean(carla));

  // Reagendar a mesma cliente não pode criar um cadastro duplicado.
  await api('/api/public/book', {
    method: 'POST',
    body: { slug, serviceId, professionalId: anaId, date, startTime: '16:00',
      customerName: 'Carla Dias', customerPhone: '11977776666', customerEmail: '', notes: '', extraFields: {} },
  });
  const clientes2 = await api(`/api/admin/stores/${storeId}/customers`, { token });
  const carlas = clientes2.json.customers.filter((c) => c.name === 'Carla Dias').length;
  check('mesmo telefone não duplica o cliente', carlas === 1, `(${carlas})`);

  console.log('\n== Cancelar libera o horário ==');
  const cancelado = await api(`/api/admin/stores/${storeId}/appointments/${first.id}`, {
    method: 'PATCH', token, body: { status: 'cancelado' },
  });
  check('marcar como cancelado', cancelado.json?.appointment?.status === 'cancelado');
  const liberado = await api(`/api/public/availability?slug=${slug}&serviceId=${serviceId}&professionalId=${anaId}&date=${date}`);
  check('horário cancelado volta a ficar livre',
    (liberado.json?.days?.[0]?.slots ?? []).includes(first.startTime), `(${first.startTime})`);

  console.log('\n== Exclusão vira desativação com agenda futura ==');
  const del = await api(`/api/admin/stores/${storeId}/services/${serviceId}`, { method: 'DELETE', token });
  check('serviço com agendamento futuro é desativado, não excluído',
    del.json?.deleted === false && del.json?.deactivated === true, JSON.stringify(del.json));

  console.log('\n== Webhook do WhatsApp ==');
  const verify = await fetch(`${BASE}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=errado&hub.challenge=123`);
  check('webhook rejeita token de verificação errado', verify.status === 403 || verify.status === 500, `(${verify.status})`);
  const post = await api('/api/whatsapp/webhook', { method: 'POST', body: { entry: [] } });
  check('webhook aceita POST', post.status === 200, `(${post.status})`);

  console.log('\n== Cron de lembretes ==');
  const cron = await fetch(`${BASE}/api/cron/reminders`);
  check('cron roda em desenvolvimento', cron.status === 200, `(${cron.status})`);
}

/** Encaixe manual pelo painel, que pode furar o expediente mas não o conflito. */
async function encaixeManual() {
  console.log('\n===== Encaixe manual pelo painel =====');
  const token = (await (await fetch(`${AUTH}/accounts:signUp?key=fake`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `force${Date.now()}@t.com`, password: 'senha123', returnSecureToken: true }) })).json()).idToken;

  const W = [{ start: '09:00', end: '12:00' }];
  const hours = { dom: [], seg: W, ter: W, qua: W, qui: W, sex: W, sab: W };
  const slug = `force-${Date.now().toString(36)}`;
  const store = (await api('/api/admin/stores', { method: 'POST', token, body: {
    name: 'Loja Force', slug, vertical: 'salao', address: '', phone: '', whatsapp: '',
    timezone: 'America/Sao_Paulo', primaryColor: '#7C3AED', businessHours: hours, seedSampleServices: false } })).json.store;
  const svc = (await api(`/api/admin/stores/${store.id}/services`, { method: 'POST', token, body: {
    name: 'Corte', durationMinutes: 60, price: 90, category: '', description: '', active: true, order: 0 } })).json.service;
  const pro = (await api(`/api/admin/stores/${store.id}/professionals`, { method: 'POST', token, body: {
    name: 'Ana', serviceIds: [svc.id], photoUrl: null, active: true, workingHours: null, order: 0 } })).json.professional;

  const d = new Date(Date.now() + 5 * 86400000);
  while (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  const date = d.toISOString().slice(0, 10);

  const body = (extra) => ({ serviceId: svc.id, professionalId: pro.id, date, startTime: '20:00',
    customerName: 'Encaixe', customerPhone: '(11) 91111-2222', customerEmail: '', notes: '',
    extraFields: {}, notify: false, ...extra });

  console.log('\n== Encaixe fora do expediente ==');
  const semForce = await api(`/api/admin/stores/${store.id}/appointments`, { method: 'POST', token, body: body({ force: false }) });
  check('sem force, fora do expediente é recusado', semForce.status === 409, `(${semForce.status})`);

  const comForce = await api(`/api/admin/stores/${store.id}/appointments`, { method: 'POST', token, body: body({ force: true }) });
  check('com force, encaixa às 20:00', comForce.status === 201, JSON.stringify(comForce.json));
  check('duração respeitada no encaixe', comForce.json?.appointment?.endTime === '21:00', `(${comForce.json?.appointment?.endTime})`);

  console.log('\n== Force nunca sobrepõe outro agendamento ==');
  const sobreposto = await api(`/api/admin/stores/${store.id}/appointments`, { method: 'POST', token,
    body: body({ force: true, startTime: '20:30', customerName: 'Outro', customerPhone: '(11) 93333-4444' }) });
  check('force ainda bloqueia conflito de horário', sobreposto.status === 409, `(${sobreposto.status})`);

  console.log('\n== Force com "qualquer profissional" ==');
  const anyForce = await api(`/api/admin/stores/${store.id}/appointments`, { method: 'POST', token,
    body: body({ force: true, professionalId: 'any', startTime: '22:00', customerName: 'Tarde', customerPhone: '(11) 95555-6666' }) });
  check('force com "any" escolhe um profissional', anyForce.status === 201, JSON.stringify(anyForce.json));
  check('profissional atribuído', anyForce.json?.appointment?.professionalName === 'Ana',
    `(${anyForce.json?.appointment?.professionalName})`);

  console.log('\n== O link público continua respeitando as regras ==');
  const publico = await api('/api/public/book', { method: 'POST', body: {
    slug, serviceId: svc.id, professionalId: pro.id, date, startTime: '20:00',
    customerName: 'Cliente', customerPhone: '(11) 97777-8888', customerEmail: '', notes: '', extraFields: {} } });
  check('link público não aceita fora do expediente', publico.status === 409, `(${publico.status})`);
}


/** Sinal e pagamento: o valor é do servidor, nunca do navegador. */
async function pagamentoDeSinal() {
  console.log('\n===== Sinal e checkout =====');
  const ptoken = (await (await fetch(`${AUTH}/accounts:signUp?key=fake`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: `pg${Date.now()}@t.com`, password: 'senha123', returnSecureToken: true }) })).json()).idToken;

  const W = [{ start: '09:00', end: '18:00' }];
  const hours = { dom: [], seg: W, ter: W, qua: W, qui: W, sex: W, sab: W };
  const slug = `sinal-${Date.now().toString(36)}`;
  const store = (await api('/api/admin/stores', { method: 'POST', token: ptoken, body: {
    name: 'Salão Sinal', slug, vertical: 'salao', address: '', phone: '', whatsapp: '',
    timezone: 'America/Sao_Paulo', primaryColor: '#7C3AED', businessHours: hours, seedSampleServices: false } })).json.store;

  // Serviço de R$ 200 com sinal de 30% = R$ 60.
  const svc = (await api(`/api/admin/stores/${store.id}/services`, { method: 'POST', token: ptoken, body: {
    name: 'Coloração', durationMinutes: 60, price: 200, category: '', description: '',
    active: true, order: 0, depositPercent: 30 } })).json.service;
  check('serviço aceita percentual de sinal', svc?.depositPercent === 30, JSON.stringify(svc));

  const pro = (await api(`/api/admin/stores/${store.id}/professionals`, { method: 'POST', token: ptoken, body: {
    name: 'Ana', serviceIds: [svc.id], photoUrl: null, active: true, workingHours: null, order: 0 } })).json.professional;

  const d = new Date(Date.now() + 6 * 86400000);
  while (d.getUTCDay() === 0) d.setUTCDate(d.getUTCDate() + 1);
  const date = d.toISOString().slice(0, 10);
  const book = (extra) => ({ slug, serviceId: svc.id, professionalId: pro.id, date,
    customerName: 'Cliente', customerEmail: '', notes: '', extraFields: {}, ...extra });

  console.log('\n== Sinal chega ao servidor ==');
  const comSinal = await api('/api/public/book', { method: 'POST', body: book({
    startTime: '09:00', customerPhone: '(11) 91111-1111', payment: { method: 'pix', kind: 'sinal' } }) });
  check('agendamento criado com sinal', comSinal.status === 201, JSON.stringify(comSinal.json));
  check('pagamento gravado', comSinal.json?.appointment?.payment !== null);
  check('valor do sinal = 30% de 200', comSinal.json?.appointment?.payment?.amount === 60,
    `(${comSinal.json?.appointment?.payment?.amount})`);
  check('status pago', comSinal.json?.appointment?.payment?.status === 'pago');
  check('total registrado', comSinal.json?.appointment?.payment?.total === 200);

  console.log('\n== Valor total ==');
  const total = await api('/api/public/book', { method: 'POST', body: book({
    startTime: '10:00', customerPhone: '(11) 92222-2222', payment: { method: 'cartao', kind: 'total' } }) });
  check('paga o valor cheio', total.json?.appointment?.payment?.amount === 200, `(${total.json?.appointment?.payment?.amount})`);
  check('método registrado', total.json?.appointment?.payment?.method === 'cartao');

  console.log('\n== Sem pagamento ==');
  const semPg = await api('/api/public/book', { method: 'POST', body: book({
    startTime: '11:00', customerPhone: '(11) 93333-3333' }) });
  check('agendamento sem sinal fica sem pagamento', semPg.json?.appointment?.payment === null);

  console.log('\n== Valor não pode vir do navegador ==');
  // Tenta forjar um sinal de R$ 0,01; o servidor recalcula a partir do serviço.
  const forjado = await api('/api/public/book', { method: 'POST', body: book({
    startTime: '13:00', customerPhone: '(11) 94444-4444',
    payment: { method: 'pix', kind: 'sinal', amount: 0.01, total: 0.01 } }) });
  check('valor forjado é ignorado, recalculado em 60', forjado.json?.appointment?.payment?.amount === 60,
    `(${forjado.json?.appointment?.payment?.amount})`);

  console.log('\n== O painel enxerga o pagamento ==');
  const agenda = await api(
    `/api/admin/stores/${store.id}/appointments?from=${date}&to=${date}`,
    { token: ptoken },
  );
  const pagos = (agenda.json?.appointments ?? []).filter((a) => a.payment?.status === 'pago');
  check('agenda devolve os pagamentos gravados', pagos.length === 3, `(${pagos.length})`);
}

try {
  await fluxoPrincipal();
  await encaixeManual();
  await pagamentoDeSinal();
} catch (error) {
  console.error('\nERRO FATAL:', error);
  process.exit(1);
}

console.log(`\n${pass} passaram, ${fail} falharam\n`);
process.exit(fail === 0 ? 0 : 1);
