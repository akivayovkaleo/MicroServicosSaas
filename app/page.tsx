import Link from 'next/link';

import { CalendarIcon, CheckIcon, ClockIcon, LinkIcon, UsersIcon, WhatsAppIcon } from '@/components/icons';
import { availableVerticals } from '@/lib/verticals';

/** Landing page — what a shop owner sees before signing up. */

const FEATURES = [
  {
    icon: LinkIcon,
    title: 'Seu próprio link',
    description:
      'Cada estabelecimento tem um endereço exclusivo para mandar no WhatsApp, no Instagram ou colar na porta.',
  },
  {
    icon: ClockIcon,
    title: 'Só horários que existem',
    description:
      'A disponibilidade sai da agenda real de cada profissional, do horário de funcionamento e da duração do serviço.',
  },
  {
    icon: WhatsAppIcon,
    title: 'Confirmação automática',
    description:
      'O cliente recebe a confirmação na hora e um lembrete antes do horário, pela API oficial do WhatsApp.',
  },
  {
    icon: UsersIcon,
    title: 'Cliente não precisa de conta',
    description:
      'Escolhe o serviço, o profissional e o horário, põe nome e telefone. Pronto — em menos de um minuto.',
  },
  {
    icon: CalendarIcon,
    title: 'Agenda do dia no bolso',
    description:
      'Veja quem vem hoje, marque como concluído, cancele ou registre falta com um toque.',
  },
  {
    icon: CheckIcon,
    title: 'Sem dupla marcação',
    description:
      'Dois clientes tentando o mesmo horário ao mesmo tempo: só um consegue. O sistema garante.',
  },
];

export default function HomePage() {
  const verticals = availableVerticals();

  return (
    <div className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-4 py-5">
        <div className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">
            A
          </span>
          <span className="text-xl font-bold tracking-tight text-slate-900">Agenda</span>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href="/login"
            className="rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 transition hover:bg-slate-100"
          >
            Entrar
          </Link>
          <Link
            href="/cadastro"
            className="rounded-xl bg-brand-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand-700"
          >
            Criar conta
          </Link>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-3xl px-4 pb-14 pt-10 text-center sm:pt-16">
          <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
            Para {verticals.map((vertical) => vertical.label.toLowerCase()).join(' e ')}
          </p>

          <h1 className="text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl">
            Sua agenda cheia,
            <br />
            <span className="text-brand-600">sem o vai e volta no WhatsApp.</span>
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-lg text-slate-600">
            Seu cliente abre o link, vê os horários realmente livres e marca sozinho. Você abre o
            painel e vê o dia inteiro organizado.
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/cadastro"
              className="inline-flex h-13 w-full items-center justify-center rounded-xl bg-brand-600 px-8 text-base font-bold text-white shadow-sm transition hover:bg-brand-700 sm:w-auto"
            >
              Começar agora
            </Link>
            <Link
              href="/login"
              className="inline-flex h-13 w-full items-center justify-center rounded-xl border border-slate-300 px-8 text-base font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
            >
              Já tenho conta
            </Link>
          </div>

          <p className="mt-4 text-sm text-slate-500">
            Configure em minutos. Seu cliente não precisa instalar nada.
          </p>
        </section>

        <section className="border-y border-slate-200 bg-slate-50 py-14">
          <div className="mx-auto max-w-5xl px-4">
            <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900">
              Tudo que um agendamento de verdade precisa
            </h2>

            <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feature) => (
                <div key={feature.title} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                    <feature.icon className="h-5 w-5" />
                  </span>
                  <h3 className="font-semibold text-slate-900">{feature.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                    {feature.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className="text-center text-2xl font-bold tracking-tight text-slate-900">
            Como funciona
          </h2>

          <ol className="mt-8 space-y-5">
            {[
              {
                title: 'Cadastre seu estabelecimento',
                description:
                  'Nome, horário de funcionamento e a cor da sua marca. Você já sai com o link pronto.',
              },
              {
                title: 'Adicione serviços e equipe',
                description:
                  'Duração e preço de cada serviço, e quem executa o quê. É daí que saem os horários livres.',
              },
              {
                title: 'Compartilhe seu link',
                description:
                  'No WhatsApp, na bio do Instagram, no Google. Os agendamentos caem direto na sua agenda.',
              },
            ].map((step, index) => (
              <li key={step.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white">
                  {index + 1}
                </span>
                <div>
                  <h3 className="font-semibold text-slate-900">{step.title}</h3>
                  <p className="mt-0.5 text-sm text-slate-600">{step.description}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-10 text-center">
            <Link
              href="/cadastro"
              className="inline-flex h-13 items-center justify-center rounded-xl bg-brand-600 px-8 text-base font-bold text-white shadow-sm transition hover:bg-brand-700"
            >
              Criar minha agenda
            </Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-8">
        <div className="mx-auto max-w-5xl px-4 text-center text-sm text-slate-500">
          <p>Agenda — plataforma de agendamento online para prestadores de serviço.</p>
        </div>
      </footer>
    </div>
  );
}
