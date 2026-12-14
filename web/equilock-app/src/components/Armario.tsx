import React, { useEffect, useRef, useState } from 'react';

/*
 * Armário GallopIT visto de frente, desenhado como o protótipo real:
 * estrutura em perfil de alumínio, painéis de policarbonato alveolar, rodízios,
 * 4 prateleiras presas por dobradiça (à esquerda) e por um trinco elétrico no
 * montante (à direita). Ao soltar o trinco, a prateleira cai na dobradiça, o
 * fardo de feno desce até à rampa do fundo e sai pela abertura de baixo.
 * As prateleiras abrem de baixo para cima: o nível I (em baixo) é a 1.ª dose.
 */

export interface NivelArmario {
  id: number; // 1 = nível de baixo
  cheio: boolean; // true = prateleira trancada com feno (ARMADA)
  aAbrir?: boolean; // trinco a ser solto neste momento (pulso de 4 s)
}

interface Props {
  niveis: NivelArmario[];
  className?: string;
}

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

// Geometria (unidades do viewBox)
const X_IN = 24; // face interior esquerda
const X_OUT = 236; // face interior direita
const Y_TOPO = 22;
const ESPACO = 75; // distância entre prateleiras
const Y_NIVEL_1 = 322; // cimo da prateleira do nível I
const RAMPA_Y0 = 394; // rampa: desce da esquerda para a direita
const RAMPA_Y1 = 428;
const FARDO = { x: 66, w: 116, h: 44 };

const yPrateleira = (id: number) => Y_NIVEL_1 - (id - 1) * ESPACO;
const yRampa = (x: number) => RAMPA_Y0 + ((x - X_IN) / (X_OUT - X_IN)) * (RAMPA_Y1 - RAMPA_Y0);

const PASSOS_DEMO = [
  'Todas as prateleiras com feno, trancadas.',
  'Nível I: o trinco solta, a prateleira cai e o feno desce pela rampa.',
  'Nível II: só abre porque o nível I já abriu.',
  'Nível III: a prateleira cai sobre as que já estão em baixo.',
  'Nível IV: última dose do dia. Armário vazio.',
  'Reabastecer: põe-se feno e trancam-se as prateleiras de novo.'
];

export default function Armario({ niveis, className = '' }: Props) {
  // Demonstração local (não envia comandos ao armário)
  const [demo, setDemo] = useState<boolean[] | null>(null);
  const [passoDemo, setPassoDemo] = useState(0);
  const timers = useRef<number[]>([]);

  const reais = [...niveis].sort((a, b) => a.id - b.id);
  const vistos: NivelArmario[] = demo
    ? reais.map((n, i) => ({ id: n.id, cheio: demo[i], aAbrir: false }))
    : reais;

  // Deteta prateleiras que acabaram de abrir para animar o fardo a cair.
  const anterior = useRef<Map<number, boolean>>(new Map(vistos.map((n) => [n.id, n.cheio])));
  const [quedas, setQuedas] = useState<{ id: number; key: number; atraso: number }[]>([]);
  const [chegadas, setChegadas] = useState<Set<number>>(new Set());

  const assinatura = vistos.map((n) => `${n.id}:${n.cheio ? 1 : 0}`).join(',');
  useEffect(() => {
    const abriram: number[] = [];
    const encheram: number[] = [];
    vistos.forEach((n) => {
      const antes = anterior.current.get(n.id);
      if (antes === true && !n.cheio) abriram.push(n.id);
      if (antes === false && n.cheio) encheram.push(n.id);
      anterior.current.set(n.id, n.cheio);
    });
    if (abriram.length) {
      const agora = Date.now();
      // Se abrirem várias ao mesmo tempo, mostra-as a cair por ordem, de baixo para cima
      const novas = abriram.sort((a, b) => a - b).map((id, i) => ({ id, key: agora + id, atraso: i * 380 }));
      setQuedas((q) => [...q.filter((x) => !abriram.includes(x.id)), ...novas]);
      const fim = window.setTimeout(
        () => setQuedas((q) => q.filter((x) => !novas.some((n) => n.key === x.key))),
        2200 + novas.length * 380
      );
      timers.current.push(fim);
    }
    if (encheram.length) {
      setQuedas((q) => q.filter((x) => !encheram.includes(x.id)));
      setChegadas(new Set(encheram));
      const fim = window.setTimeout(() => setChegadas(new Set()), 700);
      timers.current.push(fim);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [assinatura]);

  useEffect(() => () => timers.current.forEach((t) => clearTimeout(t)), []);

  const iniciarDemo = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
    const n = reais.length;
    const passo = (i: number, estado: boolean[] | null, ms: number) =>
      timers.current.push(
        window.setTimeout(() => {
          setDemo(estado);
          setPassoDemo(i);
        }, ms)
      );
    passo(0, Array(n).fill(true), 0);
    for (let k = 1; k <= n; k++) passo(k, Array.from({ length: n }, (_, i) => i >= k), 900 + (k - 1) * 2300);
    const fimQuedas = 900 + (n - 1) * 2300 + 2400;
    passo(n + 1, Array(n).fill(true), fimQuedas);
    passo(n + 1, null, fimQuedas + 2600);
  };

  const pararDemo = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
    setDemo(null);
  };

  const cheios = vistos.filter((n) => n.cheio).length;
  const aDispensar = quedas.length > 0 || vistos.some((n) => n.aAbrir);
  const luz = aDispensar ? 'is-busy' : cheios === vistos.length ? 'is-full' : cheios === 0 ? 'is-empty' : 'is-half';
  const textoLuz = aDispensar
    ? 'A dispensar'
    : cheios === vistos.length
      ? 'Cheio'
      : cheios === 0
        ? 'Vazio'
        : `${cheios} de ${vistos.length} com feno`;

  const yLuz = 10;
  const quedaPorId = new Map<number, { id: number; key: number; atraso: number }>(quedas.map((q) => [q.id, q]));

  return (
    <figure className={`armario ${className}`}>
      <svg
        viewBox="-34 0 324 478"
        className="w-full h-auto block"
        role="img"
        aria-label={`Armário com ${vistos.length} prateleiras: ${textoLuz.toLowerCase()}`}
      >
        <defs>
          <pattern id="alveolar" width="7" height="10" patternUnits="userSpaceOnUse">
            <rect width="7" height="10" fill="var(--pc-panel)" />
            <rect x="0" width="1.2" height="10" fill="var(--pc-flute)" />
          </pattern>
          <pattern id="palha" width="6" height="44" patternUnits="userSpaceOnUse" patternTransform="rotate(8)">
            <rect width="6" height="44" fill="var(--hay)" />
            <rect x="0" width="1.6" height="44" fill="var(--hay-dark)" opacity=".55" />
            <rect x="3.4" width="0.8" height="44" fill="var(--hay-light)" opacity=".8" />
          </pattern>
          <linearGradient id="alu" x1="0" x2="1">
            <stop offset="0" stopColor="var(--alu-light)" />
            <stop offset=".5" stopColor="var(--alu)" />
            <stop offset="1" stopColor="var(--alu-dark)" />
          </linearGradient>
          <linearGradient id="aluH" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--alu-light)" />
            <stop offset="1" stopColor="var(--alu-dark)" />
          </linearGradient>
          <linearGradient id="fundo" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--pc-back)" />
            <stop offset="1" stopColor="var(--pc-back-2)" />
          </linearGradient>
          <clipPath id="interior">
            <rect x={X_IN} y={Y_TOPO} width={X_OUT - X_IN + 30} height={RAMPA_Y1 - Y_TOPO + 30} />
          </clipPath>
          <symbol id="fardo" viewBox={`0 0 ${FARDO.w} ${FARDO.h}`}>
            <rect width={FARDO.w} height={FARDO.h} rx="7" fill="url(#palha)" />
            <rect width={FARDO.w} height={FARDO.h} rx="7" fill="none" stroke="var(--hay-dark)" strokeWidth="1.5" />
            <path d={`M4 9 Q ${FARDO.w / 2} 3 ${FARDO.w - 4} 9`} stroke="var(--hay-light)" strokeWidth="2" fill="none" opacity=".7" />
            <rect x="26" y="0" width="3" height={FARDO.h} fill="var(--twine)" />
            <rect x={FARDO.w - 29} y="0" width="3" height={FARDO.h} fill="var(--twine)" />
            {/* palhas soltas */}
            <path d="M-3 30 l7 -3 M-2 38 l6 1 M117 20 l-6 2 M118 33 l-6 -1" stroke="var(--hay)" strokeWidth="1.5" strokeLinecap="round" />
          </symbol>
        </defs>

        {/* Luz de estado no topo (futura luz RGB, visível ao longe) */}
        <g className={`armario-luz ${luz}`}>
          <rect x="96" y={yLuz - 7} width="68" height="14" rx="7" fill="var(--alu-dark)" />
          <rect x="102" y={yLuz - 3} width="56" height="6" rx="3" className="armario-luz-led" />
        </g>

        {/* Fundo (painel traseiro, policarbonato) */}
        <rect x={X_IN} y={Y_TOPO} width={X_OUT - X_IN} height={RAMPA_Y1 - Y_TOPO + 12} fill="url(#fundo)" />
        <rect x={X_IN} y={Y_TOPO} width={X_OUT - X_IN} height={RAMPA_Y1 - Y_TOPO + 12} fill="url(#alveolar)" opacity=".35" />

        {/* Montante traseiro onde estão os trincos */}
        <rect x={X_OUT - 26} y={Y_TOPO} width="10" height={RAMPA_Y0 - Y_TOPO + 10} fill="url(#alu)" opacity=".9" />

        {/* Rampa do fundo e abertura de saída */}
        <path
          d={`M${X_IN} ${RAMPA_Y0} L${X_OUT} ${RAMPA_Y1} L${X_OUT} ${RAMPA_Y1 + 6} L${X_IN} ${RAMPA_Y0 + 6} Z`}
          fill="var(--pc-panel)"
          stroke="var(--alu-dark)"
          strokeWidth="1"
        />
        <path d={`M${X_IN} ${RAMPA_Y0} L${X_OUT} ${RAMPA_Y1}`} stroke="var(--pc-flute)" strokeWidth="2" />

        <g clipPath="url(#interior)">
          {/* Prateleiras e trincos */}
          {vistos.map((n) => {
            const y = yPrateleira(n.id);
            const aberta = !n.cheio;
            const q = quedaPorId.get(n.id);
            const atraso = q ? q.atraso : 0;
            return (
              <g key={n.id} className={`nivel ${aberta ? 'is-open' : ''} ${n.aAbrir ? 'is-firing' : ''}`}>
                {/* Trinco elétrico (no montante) com lingueta por baixo da prateleira */}
                <g className="trinco" style={{ transitionDelay: `${atraso}ms` }}>
                  <rect x={X_OUT - 33} y={y + 6} width="14" height="5" rx="1" fill="var(--alu-light)" stroke="var(--alu-dark)" strokeWidth=".8" />
                </g>
                <rect x={X_OUT - 30} y={y - 26} width="16" height="24" rx="3" className="trinco-corpo" />
                <circle cx={X_OUT - 22} cy={y - 19} r="2.2" className="trinco-led" />

                {/* A prateleira roda na dobradiça (esquerda) */}
                <g
                  className="prateleira"
                  style={{ transformOrigin: `${X_IN + 4}px ${y + 3}px`, transitionDelay: `${atraso + 180}ms` }}
                >
                  <rect x={X_IN + 2} y={y} width={X_OUT - X_IN - 30} height="6" rx="1.5" fill="var(--pc-shelf)" stroke="var(--alu-dark)" strokeWidth=".8" />
                  <rect x={X_IN + 2} y={y} width={X_OUT - X_IN - 30} height="6" rx="1.5" fill="url(#alveolar)" opacity=".5" />
                </g>
                {/* Dobradiça */}
                <circle cx={X_IN + 4} cy={y + 3} r="4" fill="url(#alu)" stroke="var(--alu-dark)" strokeWidth=".8" />

                {/* Fardo pousado (só quando está cheia) */}
                {n.cheio && (
                  <use
                    href="#fardo"
                    x={FARDO.x}
                    y={y - FARDO.h}
                    width={FARDO.w}
                    height={FARDO.h}
                    className={chegadas.has(n.id) ? 'fardo-chega' : ''}
                  />
                )}
              </g>
            );
          })}

          {/* Fardos a cair: descem até à rampa e saem pela abertura */}
          {quedas.map((q) => {
            const y = yPrateleira(q.id);
            const queda = yRampa(FARDO.x + FARDO.w / 2) - y - 4;
            return (
              <use
                key={q.key}
                href="#fardo"
                x={FARDO.x}
                y={y - FARDO.h}
                width={FARDO.w}
                height={FARDO.h}
                className="fardo-cai"
                style={
                  {
                    '--queda': `${queda}px`,
                    animationDelay: `${q.atraso + 200}ms`
                  } as React.CSSProperties
                }
              />
            );
          })}
        </g>

        {/* Painéis laterais em policarbonato alveolar, com perfis de alumínio */}
        <rect x="8" y={Y_TOPO - 8} width="16" height={RAMPA_Y1 - Y_TOPO + 22} fill="url(#alveolar)" stroke="var(--alu-dark)" strokeWidth=".8" />
        <rect x={X_OUT} y={Y_TOPO - 8} width="16" height={RAMPA_Y0 - Y_TOPO + 6} fill="url(#alveolar)" stroke="var(--alu-dark)" strokeWidth=".8" />
        <rect x="4" y={Y_TOPO - 10} width="252" height="10" rx="2" fill="url(#aluH)" />
        <rect x="4" y={RAMPA_Y1 + 10} width="252" height="10" rx="2" fill="url(#aluH)" />
        <rect x="4" y={Y_TOPO - 10} width="7" height={RAMPA_Y1 - Y_TOPO + 30} fill="url(#alu)" />
        <rect x="249" y={Y_TOPO - 10} width="7" height={RAMPA_Y0 - Y_TOPO + 12} fill="url(#alu)" />
        <rect x="249" y={RAMPA_Y1 + 4} width="7" height="16" fill="url(#alu)" />

        {/* Saída do feno */}
        <g className="saida">
          <path d={`M262 ${RAMPA_Y0 + 14} l10 8 l-10 8`} stroke="var(--brass)" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
          <text x="270" y={RAMPA_Y0 + 6} textAnchor="middle" className="saida-texto">saída</text>
        </g>

        {/* Rodízios */}
        {[30, 230].map((cx) => (
          <g key={cx}>
            <rect x={cx - 6} y={RAMPA_Y1 + 20} width="12" height="8" fill="var(--alu-dark)" />
            <circle cx={cx} cy={RAMPA_Y1 + 34} r="8" fill="var(--wheel)" />
            <circle cx={cx} cy={RAMPA_Y1 + 34} r="3" fill="var(--alu)" />
          </g>
        ))}

        {/* Placas com o número do nível */}
        {vistos.map((n) => {
          const y = yPrateleira(n.id) - FARDO.h / 2;
          return (
            <g key={`p${n.id}`} className={`placa ${n.cheio ? 'is-full' : ''}`}>
              <circle cx="-14" cy={y} r="13" />
              <text x="-14" y={y + 5} textAnchor="middle" className="font-display">
                {ROMAN[n.id - 1] || n.id}
              </text>
            </g>
          );
        })}
      </svg>

      <figcaption className="mt-3 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2 text-sm text-ink-2">
            <span className={`armario-luz-dot ${luz}`} aria-hidden="true" />
            {demo ? 'Demonstração' : textoLuz}
          </span>
          <button
            type="button"
            onClick={demo ? pararDemo : iniciarDemo}
            className="text-sm font-medium text-primary-ink underline decoration-brass/60 underline-offset-4 hover:decoration-brass min-h-11 px-1"
          >
            {demo ? 'Parar' : 'Ver como funciona'}
          </button>
        </div>
        {demo && (
          <p className="text-sm text-ink rounded-xl bg-brass-soft px-3 py-2" role="status" aria-live="polite">
            {PASSOS_DEMO[Math.min(passoDemo, PASSOS_DEMO.length - 1)]}
          </p>
        )}
      </figcaption>
    </figure>
  );
}
