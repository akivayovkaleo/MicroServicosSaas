'use client';

import type { CategoryHealth, Weather } from '@/lib/finance/health';
import { CATEGORIES, type CategoryId } from '@/lib/finance/types';

/**
 * A cena da Vila.
 *
 * SVG puro, sem biblioteca de ilustração: cada edifício é uma categoria de
 * gasto e reage ao próprio orçamento — inteiro quando está no azul, em obras
 * quando aperta, em chamas quando estoura. O clima do céu resume o mês.
 *
 * A geometria é toda relativa ao viewBox, então a cena escala de um celular a
 * um monitor sem recorte.
 */

const SKY: Record<Weather, { from: string; to: string; ground: string; hill: string }> = {
  prospera: { from: '#7DD3FC', to: '#E0F2FE', ground: '#65A30D', hill: '#4D7C0F' },
  alerta: { from: '#94A3B8', to: '#E2E8F0', ground: '#6B7A52', hill: '#55603F' },
  crise: { from: '#334155', to: '#64748B', ground: '#57534E', hill: '#44403C' },
};

export interface BuildingPlacement {
  categoryId: CategoryId;
  x: number;
  /** Base do edifício no eixo Y. */
  y: number;
  scale: number;
  kind: 'castelo' | 'moinho' | 'taverna' | 'mina' | 'casa';
}

/** Onde cada edifício fica. Os quatro principais ganham forma própria. */
const LAYOUT: BuildingPlacement[] = [
  { categoryId: 'transporte', x: 690, y: 300, scale: 0.7, kind: 'casa' },
  { categoryId: 'educacao', x: 208, y: 296, scale: 0.62, kind: 'casa' },
  { categoryId: 'moradia', x: 96, y: 322, scale: 1, kind: 'castelo' },
  { categoryId: 'saude', x: 520, y: 300, scale: 0.66, kind: 'casa' },
  { categoryId: 'alimentacao', x: 292, y: 320, scale: 1, kind: 'moinho' },
  { categoryId: 'outros', x: 612, y: 292, scale: 0.58, kind: 'casa' },
  { categoryId: 'lazer', x: 424, y: 322, scale: 1, kind: 'taverna' },
  { categoryId: 'investimentos', x: 600, y: 330, scale: 1, kind: 'mina' },
];

export function VillageScene({
  weather,
  categories,
  goalsProgress,
  selected,
  onSelect,
}: {
  weather: Weather;
  categories: CategoryHealth[];
  /** 0 a 1: o quanto a mina de ouro cresceu. */
  goalsProgress: number;
  selected: CategoryId | null;
  onSelect: (categoryId: CategoryId) => void;
}) {
  const palette = SKY[weather];
  const byCategory = new Map(categories.map((category) => [category.categoryId, category]));

  return (
    <svg
      viewBox="0 0 800 420"
      className="h-full w-full"
      role="img"
      aria-label={`Vila em estado ${weather}`}
    >
      <defs>
        <linearGradient id="ceu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={palette.from} />
          <stop offset="100%" stopColor={palette.to} />
        </linearGradient>
        <radialGradient id="brilhoSol" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.9" />
          <stop offset="100%" stopColor="#FDE68A" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="ouro" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FDE68A" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
        <linearGradient id="fogo" x1="0" y1="1" x2="0" y2="0">
          <stop offset="0%" stopColor="#DC2626" />
          <stop offset="60%" stopColor="#F97316" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
      </defs>

      <rect width="800" height="420" fill="url(#ceu)" />

      {weather === 'prospera' && <Sol />}
      {weather === 'alerta' && <NuvensCarregadas />}
      {weather === 'crise' && <Tempestade />}

      {/* Colinas ao fundo */}
      <path d="M0 300 Q 120 250 260 288 T 520 276 T 800 296 V420 H0Z" fill={palette.hill} opacity="0.55" />
      <path d="M0 326 Q 180 292 360 320 T 800 318 V420 H0Z" fill={palette.ground} />

      {/* Estrada */}
      <path
        d="M0 400 Q 260 372 420 386 T 800 372"
        stroke={weather === 'crise' ? '#78716C' : '#D6D3D1'}
        strokeWidth="22"
        fill="none"
        opacity="0.7"
      />

      {weather === 'prospera' && <Vegetacao />}

      {/* Edifícios, do fundo para a frente */}
      {LAYOUT.map((placement) => {
        const health = byCategory.get(placement.categoryId);
        const state = health?.state ?? 'ok';

        return (
          <Edificio
            key={placement.categoryId}
            placement={placement}
            state={state}
            weather={weather}
            selected={selected === placement.categoryId}
            goalsProgress={goalsProgress}
            onSelect={onSelect}
          />
        );
      })}

      {weather === 'prospera' && <Aldeoes />}
    </svg>
  );
}

/* ------------------------------------------------------------------ céu */

function Sol() {
  return (
    <g>
      <circle cx="690" cy="82" r="90" fill="url(#brilhoSol)" />
      <circle cx="690" cy="82" r="34" fill="#FBBF24" />
      {Array.from({ length: 8 }).map((_, index) => {
        const angle = (index * Math.PI) / 4;
        return (
          <line
            key={index}
            x1={690 + Math.cos(angle) * 44}
            y1={82 + Math.sin(angle) * 44}
            x2={690 + Math.cos(angle) * 58}
            y2={82 + Math.sin(angle) * 58}
            stroke="#FBBF24"
            strokeWidth="5"
            strokeLinecap="round"
          />
        );
      })}
      <Passaro x={180} y={70} />
      <Passaro x={230} y={96} />
      <Passaro x={280} y={62} />
    </g>
  );
}

function Passaro({ x, y }: { x: number; y: number }) {
  return (
    <path
      d={`M${x} ${y} q 9 -8 18 0 q 9 -8 18 0`}
      stroke="#1E293B"
      strokeWidth="2.5"
      fill="none"
      strokeLinecap="round"
      opacity="0.45"
    />
  );
}

function Nuvem({ x, y, scale = 1, fill = '#FFFFFF', opacity = 0.9 }: { x: number; y: number; scale?: number; fill?: string; opacity?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity={opacity}>
      <ellipse cx="0" cy="0" rx="42" ry="24" fill={fill} />
      <ellipse cx="-34" cy="8" rx="28" ry="18" fill={fill} />
      <ellipse cx="34" cy="8" rx="30" ry="19" fill={fill} />
    </g>
  );
}

function NuvensCarregadas() {
  return (
    <g>
      <Nuvem x={640} y={80} scale={1.1} fill="#E2E8F0" />
      <Nuvem x={250} y={70} scale={0.9} fill="#F1F5F9" />
      <Nuvem x={430} y={110} scale={0.7} fill="#E2E8F0" opacity={0.75} />
    </g>
  );
}

function Tempestade() {
  return (
    <g>
      <Nuvem x={620} y={78} scale={1.2} fill="#1E293B" opacity={0.85} />
      <Nuvem x={300} y={66} scale={1} fill="#0F172A" opacity={0.8} />
      <Nuvem x={460} y={104} scale={0.8} fill="#1E293B" opacity={0.7} />

      {/* Chuva */}
      {Array.from({ length: 26 }).map((_, index) => {
        const x = 40 + index * 29;
        const y = 130 + ((index * 37) % 60);
        return (
          <line
            key={index}
            x1={x}
            y1={y}
            x2={x - 5}
            y2={y + 18}
            stroke="#CBD5E1"
            strokeWidth="2"
            opacity="0.5"
            strokeLinecap="round"
          />
        );
      })}
    </g>
  );
}

/* -------------------------------------------------------------- cenário */

function Vegetacao() {
  const arvores = [
    { x: 150, y: 352, s: 1 },
    { x: 360, y: 366, s: 0.8 },
    { x: 500, y: 350, s: 0.9 },
    { x: 740, y: 358, s: 1.05 },
    { x: 60, y: 372, s: 0.75 },
  ];

  return (
    <g>
      {arvores.map((arvore, index) => (
        <g key={index} transform={`translate(${arvore.x} ${arvore.y}) scale(${arvore.s})`}>
          <rect x="-4" y="-18" width="8" height="22" rx="3" fill="#78350F" />
          <circle cx="0" cy="-28" r="17" fill="#16A34A" />
          <circle cx="-11" cy="-20" r="12" fill="#22C55E" />
          <circle cx="11" cy="-21" r="12" fill="#15803D" />
          <circle cx="-6" cy="-33" r="3" fill="#FDA4AF" />
          <circle cx="8" cy="-28" r="2.5" fill="#FDA4AF" />
        </g>
      ))}
    </g>
  );
}

function Aldeoes() {
  const pessoas = [
    { x: 330, y: 392, cor: '#DB2777' },
    { x: 372, y: 398, cor: '#2563EB' },
    { x: 560, y: 388, cor: '#CA8A04' },
  ];

  return (
    <g>
      {pessoas.map((pessoa, index) => (
        <g key={index} transform={`translate(${pessoa.x} ${pessoa.y})`}>
          <circle cx="0" cy="-16" r="4.5" fill="#FCD9B6" />
          <path d="M-5 -11 h10 l-2 12 h-6 Z" fill={pessoa.cor} />
          <line x1="-2" y1="1" x2="-3" y2="7" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
          <line x1="2" y1="1" x2="3" y2="7" stroke="#334155" strokeWidth="2" strokeLinecap="round" />
        </g>
      ))}
    </g>
  );
}

/* ------------------------------------------------------------ edifícios */

function Edificio({
  placement,
  state,
  weather,
  selected,
  goalsProgress,
  onSelect,
}: {
  placement: BuildingPlacement;
  state: 'ok' | 'alerta' | 'estourado';
  weather: Weather;
  selected: boolean;
  goalsProgress: number;
  onSelect: (categoryId: CategoryId) => void;
}) {
  const category = CATEGORIES[placement.categoryId];
  const dim = weather === 'crise' && state === 'ok';

  return (
    <g
      transform={`translate(${placement.x} ${placement.y}) scale(${placement.scale})`}
      onClick={() => onSelect(placement.categoryId)}
      className="cursor-pointer"
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') onSelect(placement.categoryId);
      }}
      aria-label={`${category.villageLabel}: ${category.label}`}
      opacity={dim ? 0.82 : 1}
    >
      {selected && (
        <ellipse cx="0" cy="6" rx="72" ry="16" fill="#FFFFFF" opacity="0.35" />
      )}

      {placement.kind === 'castelo' && <Castelo state={state} />}
      {placement.kind === 'moinho' && <Moinho state={state} />}
      {placement.kind === 'taverna' && <Taverna state={state} />}
      {placement.kind === 'mina' && <Mina progress={goalsProgress} state={state} />}
      {placement.kind === 'casa' && <Casa cor={category.color} state={state} />}

      {state === 'alerta' && <Andaime />}
      {state === 'estourado' && <Incendio />}
    </g>
  );
}

/** Obras: o edifício não está em chamas, mas também não está inteiro. */
function Andaime() {
  return (
    <g opacity="0.75">
      <line x1="-34" y1="4" x2="-34" y2="-52" stroke="#A16207" strokeWidth="3" />
      <line x1="34" y1="4" x2="34" y2="-52" stroke="#A16207" strokeWidth="3" />
      <line x1="-34" y1="-20" x2="34" y2="-20" stroke="#A16207" strokeWidth="3" />
      <line x1="-34" y1="-44" x2="34" y2="-44" stroke="#A16207" strokeWidth="3" />
    </g>
  );
}

/** Estouro: nuvem escura, raio e fogo na base — só nesta categoria. */
function Incendio() {
  return (
    <g>
      <g opacity="0.92">
        <Nuvem x={0} y={-96} scale={0.55} fill="#1E293B" />
        <path d="M6 -84 l-14 22 h10 l-8 20 20 -26 h-10 Z" fill="#FACC15" />
      </g>
      {[-22, 0, 20].map((x, index) => (
        <path
          key={index}
          d={`M${x} 4 q -7 -14 0 -22 q 5 8 9 2 q 5 12 -4 20 Z`}
          fill="url(#fogo)"
          opacity={0.9 - index * 0.12}
        />
      ))}
    </g>
  );
}

function Castelo({ state }: { state: 'ok' | 'alerta' | 'estourado' }) {
  const parede = state === 'estourado' ? '#78716C' : '#CBD5E1';
  const telhado = state === 'estourado' ? '#7F1D1D' : '#7C3AED';

  return (
    <g>
      <rect x="-42" y="-56" width="84" height="60" rx="3" fill={parede} />
      <rect x="-56" y="-74" width="22" height="78" rx="3" fill={parede} />
      <rect x="34" y="-74" width="22" height="78" rx="3" fill={parede} />
      <path d="M-56 -74 l11 -20 11 20 Z" fill={telhado} />
      <path d="M34 -74 l11 -20 11 20 Z" fill={telhado} />
      <path d="M-42 -56 l42 -30 42 30 Z" fill={telhado} />
      <rect x="-9" y="-30" width="18" height="34" rx="8" fill="#78350F" />
      <circle cx="0" cy="-52" r="6" fill="#FDE68A" />
      {state !== 'estourado' && (
        <>
          <line x1="0" y1="-86" x2="0" y2="-104" stroke="#475569" strokeWidth="2.5" />
          <path d="M0 -104 l20 6 -20 6 Z" fill="#F472B6" />
        </>
      )}
    </g>
  );
}

function Moinho({ state }: { state: 'ok' | 'alerta' | 'estourado' }) {
  const corpo = state === 'estourado' ? '#78716C' : '#E7E5E4';

  return (
    <g>
      <path d="M-26 4 L-18 -56 H18 L26 4 Z" fill={corpo} />
      <path d="M-20 -56 L0 -76 L20 -56 Z" fill={state === 'estourado' ? '#7F1D1D' : '#B45309'} />
      <rect x="-7" y="-24" width="14" height="28" rx="4" fill="#78350F" />
      <circle cx="0" cy="-52" r="4" fill="#FDE68A" />

      <g
        style={{
          transformOrigin: '0px -52px',
          animation: state === 'estourado' ? 'none' : 'girar 9s linear infinite',
        }}
      >
        {[0, 90, 180, 270].map((angle) => (
          <rect
            key={angle}
            x="-3"
            y="-52"
            width="6"
            height="42"
            rx="2"
            fill="#A16207"
            transform={`rotate(${angle} 0 -52)`}
          />
        ))}
        <circle cx="0" cy="-52" r="5" fill="#57534E" />
      </g>

      {/* Barraca da feira, ao lado */}
      <g transform="translate(40 0)">
        <rect x="-16" y="-20" width="32" height="24" fill="#FDE68A" />
        <path d="M-20 -20 h40 l-6 -12 h-28 Z" fill="#DC2626" />
      </g>
      <style>{'@keyframes girar { to { transform: rotate(360deg); } }'}</style>
    </g>
  );
}

function Taverna({ state }: { state: 'ok' | 'alerta' | 'estourado' }) {
  const parede = state === 'estourado' ? '#78716C' : '#FCD9B6';

  return (
    <g>
      <rect x="-38" y="-44" width="76" height="48" rx="3" fill={parede} />
      <path d="M-46 -44 L0 -72 L46 -44 Z" fill={state === 'estourado' ? '#7F1D1D' : '#B91C1C'} />
      <rect x="-10" y="-24" width="20" height="28" rx="3" fill="#78350F" />
      <rect x="-30" y="-34" width="14" height="12" rx="2" fill="#FDE68A" />
      <rect x="16" y="-34" width="14" height="12" rx="2" fill="#FDE68A" />

      {/* Placa da taverna */}
      <line x1="38" y1="-40" x2="52" y2="-40" stroke="#57534E" strokeWidth="2" />
      <rect x="44" y="-38" width="16" height="12" rx="2" fill="#A16207" />

      {/* Fumaça da chaminé, só quando está tudo bem */}
      {state === 'ok' && (
        <g opacity="0.5">
          <circle cx="24" cy="-78" r="5" fill="#F1F5F9" />
          <circle cx="30" cy="-90" r="7" fill="#F1F5F9" />
          <circle cx="24" cy="-104" r="9" fill="#F1F5F9" />
        </g>
      )}
      <rect x="18" y="-68" width="12" height="16" fill="#78716C" />
    </g>
  );
}

/** A mina cresce com o progresso das metas: é a única que premia acumular. */
function Mina({ progress, state }: { progress: number; state: 'ok' | 'alerta' | 'estourado' }) {
  const nivel = Math.max(0, Math.min(1, progress));
  const altura = 16 + nivel * 34;

  return (
    <g>
      <path d="M-52 4 L-28 -46 H28 L52 4 Z" fill="#57534E" />
      <path d="M-22 4 h44 v-26 a22 22 0 0 0 -44 0 Z" fill="#292524" />
      <rect x="-26" y="-24" width="52" height="6" rx="2" fill="#78350F" />

      {/* Pilha de ouro: a altura é o progresso das metas */}
      <g transform={`translate(0 4)`}>
        <path
          d={`M-20 0 Q0 ${-altura} 20 0 Z`}
          fill="url(#ouro)"
          opacity={state === 'estourado' ? 0.4 : 1}
        />
        {nivel > 0.3 && <circle cx="-8" cy={-altura * 0.4} r="3" fill="#FEF3C7" />}
        {nivel > 0.6 && <circle cx="9" cy={-altura * 0.55} r="2.5" fill="#FEF3C7" />}
      </g>

      {/* Vagonete */}
      <g transform="translate(44 0)">
        <rect x="-11" y="-14" width="22" height="12" rx="2" fill="#44403C" />
        <circle cx="-6" cy="0" r="4" fill="#1C1917" />
        <circle cx="6" cy="0" r="4" fill="#1C1917" />
      </g>
    </g>
  );
}

function Casa({ cor, state }: { cor: string; state: 'ok' | 'alerta' | 'estourado' }) {
  const parede = state === 'estourado' ? '#78716C' : '#F5F5F4';

  return (
    <g>
      <rect x="-26" y="-32" width="52" height="36" rx="3" fill={parede} />
      <path d="M-32 -32 L0 -56 L32 -32 Z" fill={state === 'estourado' ? '#7F1D1D' : cor} />
      <rect x="-7" y="-16" width="14" height="20" rx="2" fill="#78350F" />
      <rect x="10" y="-26" width="11" height="10" rx="2" fill="#FDE68A" />
      <rect x="-21" y="-26" width="11" height="10" rx="2" fill="#FDE68A" />
    </g>
  );
}
