import React, { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  X,
} from 'lucide-react';
import { ActiveTab, MainWorkspaceView } from '../types/game';

export const TOUR_HIDE_STORAGE_KEY = 'rei_do_submundo_hide_tour_v1';

interface TourStepConfig {
  id: string;
  targetId: string;
  kicker: string;
  title: string;
  description: string;
  tip: string;
  mainView: MainWorkspaceView;
  activeTab?: ActiveTab;
}

const TOUR_STEPS: TourStepConfig[] = [
  {
    id: 'hud',
    targetId: 'hud-meters',
    kicker: 'Passo 1 de 6 · Painel Superior',
    title: 'Caixa, Respeito, Calor e Bonde',
    description:
      'Acompanhe seus 4 pilares: Caixa (dinheiro na rua), Respeito (desbloqueia hegemonia e reduz custos), Calor (ATENÇÃO: ao atingir 100% ocorre megaoperação e derrota imediata!) e Bonde/Armas. Logo abaixo estão seus 3 Objetivos Semanais e as 4 rotas de vitória.',
    tip: 'Nunca deixe o Calor passar de 80% sem pagar Arrego ou Esfriar Setor, e cumpra os Objetivos Semanais para ganhar Caixa extra.',
    mainView: 'mapa',
    activeTab: 'exercito',
  },
  {
    id: 'map',
    targetId: 'tactical-map',
    kicker: 'Passo 2 de 6 · Mapa de 309 Territórios',
    title: 'Expansão, Negócios e Ameaças',
    description:
      'Clique em qualquer bairro para inspecionar. Em áreas suas, ative negócios (Gatonet, Vans, Drogas ou Prostituição), construa estrutura ou fortifique. Em áreas vizinhas, escolha quantos soldados enviar para Invadir ou faça uma Blitz.',
    tip: 'Bordas vermelhas no mapa indicam onde facções rivais estão mobilizando ataques contra você.',
    mainView: 'mapa',
  },
  {
    id: 'command',
    targetId: 'command-panel',
    kicker: 'Passo 3 de 6 · Comando Lateral',
    title: 'Armas, Drogas, Negócios e Contratos',
    description:
      'Use as 5 abas laterais para recrutar soldados e comprar armas, negociar cargas e rotas internacionais de drogas, abrir fachadas de lavagem, encomendar assassinatos e negociar com os 14 chefes rivais.',
    tip: 'Cada ação importante exibe um cartão imediato com o resultado real: mortos, feridos, presos, ganhos e consequências.',
    mainView: 'mapa',
    activeTab: 'exercito',
  },
  {
    id: 'espionage',
    targetId: 'view-switcher',
    kicker: 'Passo 4 de 6 · Espionagem Avançada',
    title: 'Espione e Negocie com Chefes Rivais',
    description:
      'Antes de declarar guerra, espione facções maiores e menores para ver caixa, moral, estoque de drogas, intenção semanal, personalidade e ponto fraco de cada chefe. Sele pactos, apazigue crises ou absorva grupos menores.',
    tip: 'Falsos aliados podem trair se a Confiança cair ou se o seu território crescer rápido demais.',
    mainView: 'espionagem',
  },
  {
    id: 'finance',
    targetId: 'view-switcher',
    kicker: 'Passo 5 de 6 · Finanças & Notícias',
    title: 'Lavagem, Gráficos e Eleições',
    description:
      'Em Finanças & Gráficos, acompanhe sua evolução semanal, lave dinheiro vivo, blinde reservas Offshore, opere Cripto e cobre empréstimos. Em Notícias (na barra fixa ou na faixa Gazeta), acompanhe invasões, mortes e apoie um candidato antes das eleições.',
    tip: 'Acima de R$ 45.000 em dinheiro vivo na rua gera alerta semanal do COAF e aumenta o Calor.',
    mainView: 'financas',
  },
  {
    id: 'turn',
    targetId: 'advance-week',
    kicker: 'Passo 6 de 6 · Ações Semanais & Virada',
    title: 'Ações do Turno, Objetivos e Vitória',
    description:
      'Você começa com 3 Ações Semanais (sobe para 4 em 45 bairros e 5 em 95). Use-as para invadir, fortificar ou pagar arrego, complete os 3 Objetivos Semanais e clique em Avançar Semana (ou aperte Espaço).',
    tip: 'Vence por Domínio (155 bairros), Hegemonia (120 bairros + 90 Respeito + R$ 950 mil), Império Financeiro ou Hegemonia Política.',
    mainView: 'mapa',
    activeTab: 'exercito',
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

interface QuickStartTourProps {
  isOpen: boolean;
  stepIndex: number;
  blockedByModal: boolean;
  onChangeStep: (nextIndex: number) => void;
  onSyncView: (mainView: MainWorkspaceView, activeTab?: ActiveTab) => void;
  onClose: () => void;
}

export function shouldAutoOpenTour(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(TOUR_HIDE_STORAGE_KEY) !== '1';
  } catch {
    return true;
  }
}

export const QuickStartTour: React.FC<QuickStartTourProps> = ({
  isOpen,
  stepIndex,
  blockedByModal,
  onChangeStep,
  onSyncView,
  onClose,
}) => {
  const [targetRect, setTargetRect] = useState<RectBox | null>(null);
  const [dontShowAgain, setDontShowAgain] = useState<boolean>(() => !shouldAutoOpenTour());

  const safeIndex = Math.max(0, Math.min(stepIndex, TOUR_STEPS.length - 1));
  const step = TOUR_STEPS[safeIndex];
  const visible = isOpen && !blockedByModal;

  useEffect(() => {
    if (!visible) return;
    onSyncView(step.mainView, step.activeTab);
    // Intentionally sync workspace view when active tour step changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, safeIndex]);

  useEffect(() => {
    if (!visible) {
      setTargetRect(null);
      return;
    }

    const measure = () => {
      const el = document.querySelector(`[data-tour-id="${step.targetId}"]`) as HTMLElement | null;
      if (!el) {
        setTargetRect(null);
        return;
      }
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) {
        setTargetRect(null);
        return;
      }
      setTargetRect({
        top: rect.top,
        left: rect.left,
        width: rect.width,
        height: rect.height,
      });
    };

    const el = document.querySelector(`[data-tour-id="${step.targetId}"]`) as HTMLElement | null;
    if (el) {
      const prefersReduced =
        typeof window !== 'undefined' &&
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      el.scrollIntoView({ behavior: prefersReduced ? 'auto' : 'smooth', block: 'nearest' });
    }

    measure();
    const timer = window.setTimeout(measure, 90);
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [visible, step.targetId, step.mainView]);

  useEffect(() => {
    if (!visible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleFinish();
      } else if (e.key === 'ArrowRight') {
        if (safeIndex < TOUR_STEPS.length - 1) onChangeStep(safeIndex + 1);
        else handleFinish();
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        onChangeStep(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, safeIndex]);

  const persistHidePref = (hide: boolean) => {
    setDontShowAgain(hide);
    if (typeof window === 'undefined') return;
    try {
      if (hide) window.localStorage.setItem(TOUR_HIDE_STORAGE_KEY, '1');
      else window.localStorage.removeItem(TOUR_HIDE_STORAGE_KEY);
    } catch {
      // ignore storage failure
    }
  };

  const handleFinish = () => {
    onSyncView('mapa');
    onClose();
  };

  if (!visible) return null;

  const isFirst = safeIndex === 0;
  const isLast = safeIndex === TOUR_STEPS.length - 1;

  // Determine smart card positioning inside viewport without obscuring target controls
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1280;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 800;
  const cardWidth = Math.min(440, vw - 24);
  const pad = 6;

  let cardStyle: React.CSSProperties;
  const isMobile = vw < 640;

  if (!targetRect || isMobile || targetRect.height > vh * 0.55) {
    // Anchor neatly at bottom-right (or centered bottom on mobile) when target is huge or mobile
    cardStyle = isMobile
      ? {
          left: '12px',
          right: '12px',
          bottom: '12px',
        }
      : {
          right: '24px',
          bottom: '24px',
          width: `${cardWidth}px`,
        };
  } else {
    const spaceBelow = vh - (targetRect.top + targetRect.height);
    const estimatedHeight = 310;
    const placeBelow = spaceBelow >= estimatedHeight || targetRect.top < estimatedHeight;
    const rawTop = placeBelow
      ? Math.min(vh - estimatedHeight - 16, targetRect.top + targetRect.height + 14)
      : Math.max(16, targetRect.top - estimatedHeight - 14);
    const rawLeft = Math.max(
      16,
      Math.min(vw - cardWidth - 16, targetRect.left + targetRect.width / 2 - cardWidth / 2)
    );
    cardStyle = {
      top: `${rawTop}px`,
      left: `${rawLeft}px`,
      width: `${cardWidth}px`,
    };
  }

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* Click-catcher backdrop */}
      <div
        className={`fixed inset-0 ${targetRect ? 'bg-transparent' : 'bg-black/75'}`}
        onClick={handleFinish}
      />

      {/* Spotlight highlight frame with outer dim */}
      {targetRect && (
        <div
          aria-hidden="true"
          className="fixed pointer-events-none rounded-xl border-2 border-amber-400 transition-all duration-200"
          style={{
            top: `${Math.max(4, targetRect.top - pad)}px`,
            left: `${Math.max(4, targetRect.left - pad)}px`,
            width: `${Math.min(vw - 8, targetRect.width + pad * 2)}px`,
            height: `${Math.min(vh - 8, targetRect.height + pad * 2)}px`,
            boxShadow: '0 0 0 9999px rgba(7, 10, 14, 0.72)',
          }}
        />
      )}

      {/* Floating Tour Card */}
      <div
        className="fixed z-50 bg-[#131820] border border-amber-500/45 rounded-xl shadow-2xl max-h-[82vh] overflow-y-auto flex flex-col"
        style={cardStyle}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Card Header */}
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 bg-[#0E131A] border-b border-white/10 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-medium text-amber-400 font-mono-tabular">
                {step.kicker}
              </div>
              <h2
                id="tour-title"
                className="font-display text-lg font-bold text-[#F4F1EA] leading-tight truncate"
              >
                {step.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleFinish}
            aria-label="Fechar tour"
            className="p-2 rounded-lg bg-[#171F2B] hover:bg-[#222D3D] border border-white/10 text-[#C8C3B8] hover:text-[#F4F1EA] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-3.5">
          <p className="text-sm text-[#E9E4D8] leading-relaxed">{step.description}</p>

          <div className="bg-[#0E131A] border border-white/8 rounded-lg px-3.5 py-2.5 text-xs text-amber-200/90 leading-relaxed">
            <span className="font-semibold text-amber-400">Dica tática: </span>
            {step.tip}
          </div>

          {/* Step progress selector */}
          <div className="flex items-center gap-1.5 pt-0.5" aria-label="Progresso do tour">
            {TOUR_STEPS.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => onChangeStep(idx)}
                aria-label={`Ir para passo ${idx + 1}: ${s.title}`}
                className={`h-1.5 flex-1 rounded-full transition-colors cursor-pointer ${
                  idx === safeIndex
                    ? 'bg-amber-400'
                    : idx < safeIndex
                    ? 'bg-amber-500/45 hover:bg-amber-500/70'
                    : 'bg-white/15 hover:bg-white/30'
                }`}
              />
            ))}
          </div>

          <label className="flex items-center gap-2 text-xs text-[#9BA3B0] cursor-pointer select-none pt-0.5">
            <input
              type="checkbox"
              checked={dontShowAgain}
              onChange={(e) => persistHidePref(e.target.checked)}
              className="rounded border-white/20 bg-[#0E131A] accent-amber-500 cursor-pointer"
            />
            <span>Não mostrar automaticamente ao iniciar novo jogo</span>
          </label>
        </div>

        {/* Footer Controls */}
        <div className="px-4 sm:px-5 py-3 sm:py-3.5 bg-[#0E131A] border-t border-white/10 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleFinish}
            className="px-3 py-2 rounded-lg text-xs font-medium text-[#9BA3B0] hover:text-[#F4F1EA] hover:bg-white/5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Pular tour
          </button>

          <div className="flex items-center gap-2 shrink-0">
            {!isFirst && (
              <button
                type="button"
                onClick={() => onChangeStep(safeIndex - 1)}
                className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg bg-[#171F2B] hover:bg-[#222D3D] border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => (isLast ? handleFinish() : onChangeStep(safeIndex + 1))}
              className="inline-flex items-center gap-1 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{isLast ? 'Começar a Jogar' : 'Próximo'}</span>
              {!isLast && <ChevronRight className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
