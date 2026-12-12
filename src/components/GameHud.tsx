import React, { useEffect, useRef, useState } from 'react';
import {
  DollarSign,
  Shield,
  Flame,
  Users,
  FastForward,
  Volume2,
  VolumeX,
  Home,
  Undo2,
  SlidersHorizontal,
  BookOpen,
  Check,
  Target,
  X,
  Sparkles,
  Map as MapIcon,
  Eye,
  Newspaper,
  TrendingUp,
  Landmark,
  HelpCircle,
} from 'lucide-react';
import { FACTION_CHAPTERS } from '../data/engagementData';
import { FACTIONS } from '../data/gameData';
import { GameDataState, MainWorkspaceView } from '../types/game';
import {
  formatBRL,
  getPlayerPower,
  getPlayerRank,
  getPlayerTerritories,
  getTotalWeaponsCount,
  getVictoryProgress,
  getWeeklyProjection,
  TOTAL_TERRITORIES,
  VICTORY_TERRITORIES_TARGET,
} from '../utils/gameEngine';
import { SoundCategory, SoundCategorySettings } from '../utils/soundFx';

interface GameHudProps {
  state: GameDataState;
  muted: boolean;
  soundCats: SoundCategorySettings;
  reducedMotion: boolean;
  canUndo: boolean;
  autoSavedPulse: boolean;
  onToggleMute: () => void;
  onToggleSoundCat: (category: SoundCategory, enabled: boolean) => void;
  onToggleReducedMotion: () => void;
  onUndo: () => void;
  onAdvanceWeek: () => void;
  onReturnMenu: () => void;
  onSwitchMainView: (view: MainWorkspaceView) => void;
  onOpenTour: () => void;
}

interface ResourceDeltas {
  cash: number;
  respect: number;
  heat: number;
  terr: number;
  key: number;
}

function getHeatLabel(heat: number): { label: string; colorClass: string } {
  if (heat >= 80) return { label: 'Crítico', colorClass: 'text-rose-400' };
  if (heat >= 55) return { label: 'Cerco', colorClass: 'text-orange-400' };
  if (heat >= 30) return { label: 'Atenção', colorClass: 'text-amber-400' };
  return { label: 'Controlado', colorClass: 'text-emerald-400' };
}

function getRespectLabel(respect: number): string {
  if (respect >= 80) return 'Temido';
  if (respect >= 55) return 'Respeitado';
  if (respect >= 30) return 'Conhecido';
  return 'Iniciante';
}

export const GameHud: React.FC<GameHudProps> = ({
  state,
  muted,
  soundCats,
  reducedMotion,
  canUndo,
  autoSavedPulse,
  onToggleMute,
  onToggleSoundCat,
  onToggleReducedMotion,
  onUndo,
  onAdvanceWeek,
  onReturnMenu,
  onSwitchMainView,
  onOpenTour,
}) => {
  const faction = FACTIONS[state.playerFaction];
  const rank = getPlayerRank(state);
  const proj = getWeeklyProjection(state);
  const power = getPlayerPower(state);
  const totalWeapons = getTotalWeaponsCount(state);
  const terrCount = getPlayerTerritories(state).length;
  const heatInfo = getHeatLabel(state.heat);
  const victoryPaths = getVictoryProgress(state);
  const objectives = state.weeklyObjectives || [];
  const chapterProgress = state.chapterProgress || 1;
  const chapters = FACTION_CHAPTERS[state.playerFaction] || [];
  const latestNews = state.newsFeed[0];
  const latestLog = state.logs[0];

  const [audioMenuOpen, setAudioMenuOpen] = useState(false);
  const [chaptersOpen, setChaptersOpen] = useState(false);
  const [deltas, setDeltas] = useState<ResourceDeltas | null>(null);

  const prevValuesRef = useRef({
    cash: state.cash,
    respect: state.respect,
    heat: state.heat,
    terr: terrCount,
    seed: state.seed,
  });

  useEffect(() => {
    const prev = prevValuesRef.current;
    if (prev.seed !== state.seed) {
      prevValuesRef.current = {
        cash: state.cash,
        respect: state.respect,
        heat: state.heat,
        terr: terrCount,
        seed: state.seed,
      };
      setDeltas(null);
      return;
    }

    const dCash = state.cash - prev.cash;
    const dRespect = state.respect - prev.respect;
    const dHeat = state.heat - prev.heat;
    const dTerr = terrCount - prev.terr;

    prevValuesRef.current = {
      cash: state.cash,
      respect: state.respect,
      heat: state.heat,
      terr: terrCount,
      seed: state.seed,
    };

    if (dCash !== 0 || dRespect !== 0 || dHeat !== 0 || dTerr !== 0) {
      setDeltas({
        cash: dCash,
        respect: dRespect,
        heat: dHeat,
        terr: dTerr,
        key: Date.now(),
      });
      const timer = window.setTimeout(() => setDeltas(null), 1450);
      return () => window.clearTimeout(timer);
    }
  }, [state.cash, state.respect, state.heat, terrCount, state.seed]);

  useEffect(() => {
    if (!chaptersOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setChaptersOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [chaptersOpen]);

  return (
    <>
      {/* Slim Sticky Command Header (~118px on mobile, ~106px on desktop) */}
      <header className="sticky top-0 z-30 bg-[#0D1117]/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 sm:py-2.5 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
          {/* Zone 1: Brand + Current Career */}
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onReturnMenu}
              title="Voltar ao Menu Principal"
              className="p-1.5 sm:p-2 rounded-lg bg-[#161C24] hover:bg-[#1E2631] border border-white/8 text-[#C8C3B8] hover:text-[#F4F1EA] transition-colors shrink-0 cursor-pointer"
              aria-label="Voltar ao Menu Principal"
            >
              <Home className="w-4 h-4" />
            </button>
            <img
              src={faction.portraitUrl}
              alt={faction.name}
              loading="lazy"
              className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-[#F4F1EA] whitespace-nowrap">
                  Rei do Submundo
                </span>
                <span aria-hidden="true" className="text-white/20 hidden sm:inline">·</span>
                <span
                  className="text-xs font-semibold truncate hidden sm:inline"
                  style={{ color: faction.badgeTextHex }}
                >
                  {faction.name}
                </span>
              </div>
              <div className="text-[11px] sm:text-xs text-[#9BA3B0] font-mono-tabular truncate flex items-center gap-1.5">
                <span className="truncate">
                  <span className="sm:hidden" style={{ color: faction.badgeTextHex }}>
                    {faction.name.split(' ')[0]} ·{' '}
                  </span>
                  <span className="hidden sm:inline">{rank.title} · </span>
                  {terrCount}/{VICTORY_TERRITORIES_TARGET}
                  <span className="sm:hidden"> · Sem.{state.week} ({state.actionsRemaining}/{state.maxActionsPerTurn})</span>
                </span>
                {deltas && deltas.terr !== 0 && (
                  <span
                    key={`dt-${deltas.key}`}
                    className={`font-bold ${
                      reducedMotion ? '' : 'animate-float-delta'
                    } ${deltas.terr > 0 ? 'text-emerald-400' : 'text-rose-400'}`}
                  >
                    {deltas.terr > 0 ? `+${deltas.terr}` : deltas.terr}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Zone 3 (mobile top-right, desktop far-right): Controls & Turn CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 lg:order-3">
            <div className="text-right hidden sm:block pr-1">
              <div className="font-mono-tabular text-xs font-semibold text-[#F4F1EA]">
                Semana {state.week}
              </div>
              <div className="font-mono-tabular text-[11px] text-amber-400">
                {state.actionsRemaining}/{state.maxActionsPerTurn} ações
              </div>
              <div className="text-[10px] text-[#9BA3B0]">
                {autoSavedPulse ? 'Salvo agora' : 'Salvo automaticamente'}
              </div>
            </div>

            <button
              type="button"
              disabled={!canUndo}
              onClick={onUndo}
              title="Desfazer última ação desta semana (1 passo)"
              aria-label="Desfazer última ação"
              className="inline-flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-lg bg-[#161C24] hover:bg-[#1E2631] disabled:opacity-35 disabled:pointer-events-none border border-white/8 text-xs font-semibold text-[#C8C3B8] hover:text-[#F4F1EA] transition-colors whitespace-nowrap cursor-pointer"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Desfazer</span>
            </button>

            <button
              type="button"
              onClick={onToggleReducedMotion}
              title={reducedMotion ? 'Movimento reduzido ativo' : 'Ativar movimento reduzido'}
              aria-label="Alternar movimento reduzido"
              aria-pressed={reducedMotion}
              className={`hidden sm:inline-flex p-2 rounded-lg border transition-colors cursor-pointer ${
                reducedMotion
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-300'
                  : 'bg-[#161C24] hover:bg-[#1E2631] border-white/8 text-[#C8C3B8] hover:text-[#F4F1EA]'
              }`}
            >
              <Sparkles className="w-4 h-4" />
            </button>

            {/* Audio Mute + Categories Popover */}
            <div className="relative flex items-center">
              <button
                type="button"
                onClick={onToggleMute}
                className="p-1.5 sm:p-2 rounded-l-lg bg-[#161C24] hover:bg-[#1E2631] border border-white/8 text-[#C8C3B8] hover:text-[#F4F1EA] transition-colors cursor-pointer"
                aria-label={muted ? 'Ativar áudio' : 'Silenciar áudio'}
                title={muted ? 'Ativar áudio' : 'Silenciar áudio'}
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
              </button>
              <button
                type="button"
                onClick={() => setAudioMenuOpen((o) => !o)}
                className="p-1.5 sm:p-2 rounded-r-lg bg-[#161C24] hover:bg-[#1E2631] border border-l-0 border-white/8 text-[#9BA3B0] hover:text-[#F4F1EA] transition-colors cursor-pointer"
                aria-label="Configurar categorias de áudio"
                aria-expanded={audioMenuOpen}
                title="Categorias de áudio"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </button>

              {audioMenuOpen && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-[#131820] border border-white/15 rounded-lg p-3 shadow-2xl z-40 space-y-2">
                  <div className="flex items-center justify-between text-xs font-semibold text-[#F4F1EA] border-b border-white/8 pb-1.5">
                    <span>Áudio & Acessibilidade</span>
                    <button
                      type="button"
                      onClick={() => setAudioMenuOpen(false)}
                      className="text-[#9BA3B0] hover:text-[#F4F1EA] cursor-pointer"
                      aria-label="Fechar canais de áudio"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  {(
                    [
                      ['ui', 'Interface & Cliques'],
                      ['combat', 'Combate & Alertas'],
                      ['cash', 'Caixa & Receitas'],
                    ] as Array<[SoundCategory, string]>
                  ).map(([cat, label]) => (
                    <label
                      key={cat}
                      className="flex items-center justify-between gap-2 text-xs text-[#C8C3B8] cursor-pointer select-none"
                    >
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={soundCats[cat]}
                        onChange={(e) => onToggleSoundCat(cat, e.target.checked)}
                        className="accent-amber-500 cursor-pointer"
                      />
                    </label>
                  ))}
                  <label className="sm:hidden flex items-center justify-between gap-2 text-xs text-[#C8C3B8] cursor-pointer select-none pt-1.5 border-t border-white/8">
                    <span>Movimento reduzido</span>
                    <input
                      type="checkbox"
                      checked={reducedMotion}
                      onChange={onToggleReducedMotion}
                      className="accent-sky-400 cursor-pointer"
                    />
                  </label>
                </div>
              )}
            </div>

            <button
              type="button"
              data-tour-id="advance-week"
              onClick={onAdvanceWeek}
              title="Avançar Semana (Atalho: Espaço)"
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-4 py-1.5 sm:py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
            >
              <span className="sm:hidden">Avançar</span>
              <span className="hidden sm:inline">Avançar Semana</span>
              <FastForward className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current" />
            </button>
          </div>

          {/* Zone 2: Core 4 Resource Meters + Floating Deltas */}
          <div
            data-tour-id="hud-meters"
            className="w-full lg:w-auto lg:order-2 grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1.5 sm:gap-4 lg:gap-5 pt-1 sm:pt-0 border-t sm:border-t-0 border-white/6"
          >
            {/* Caixa */}
            <div className="flex items-center gap-1.5 sm:gap-2 relative min-w-0">
              <DollarSign className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-emerald-400 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-[#9BA3B0] leading-none flex items-center gap-1">
                  <span>Caixa</span>
                  {deltas && deltas.cash !== 0 && (
                    <span
                      key={`dc-${deltas.key}`}
                      className={`font-mono-tabular text-[10px] font-bold ${
                        reducedMotion ? '' : 'animate-float-delta'
                      } ${deltas.cash > 0 ? 'text-emerald-300' : 'text-rose-400'}`}
                    >
                      {deltas.cash > 0 ? '+' : ''}
                      {formatBRL(deltas.cash)}
                    </span>
                  )}
                </div>
                <div className="font-mono-tabular text-[11px] sm:text-sm font-semibold text-[#F4F1EA] mt-0.5 truncate">
                  {formatBRL(state.cash)}{' '}
                  <span
                    className={`hidden sm:inline text-[11px] ${
                      proj.netIncome >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    ({proj.netIncome >= 0 ? '+' : ''}
                    {formatBRL(proj.netIncome)})
                  </span>
                </div>
              </div>
            </div>

            {/* Respeito */}
            <div className="flex items-center gap-1.5 sm:gap-2 relative min-w-0">
              <Shield className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-400 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-[#9BA3B0] leading-none flex items-center gap-1">
                  <span>Respeito</span>
                  {deltas && deltas.respect !== 0 && (
                    <span
                      key={`dr-${deltas.key}`}
                      className={`font-mono-tabular text-[10px] font-bold ${
                        reducedMotion ? '' : 'animate-float-delta'
                      } ${deltas.respect > 0 ? 'text-amber-300' : 'text-rose-400'}`}
                    >
                      {deltas.respect > 0 ? `+${deltas.respect}` : deltas.respect}
                    </span>
                  )}
                </div>
                <div className="font-mono-tabular text-[11px] sm:text-sm font-semibold text-[#F4F1EA] mt-0.5 whitespace-nowrap">
                  {state.respect}/100{' '}
                  <span className="hidden sm:inline text-[11px] text-amber-400">
                    · {getRespectLabel(state.respect)}
                  </span>
                </div>
              </div>
            </div>

            {/* Calor */}
            <div className="flex items-center gap-1.5 sm:gap-2 relative min-w-0">
              <Flame className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 hidden sm:block ${heatInfo.colorClass}`} />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-[#9BA3B0] leading-none flex items-center gap-1">
                  <span>Calor</span>
                  {deltas && deltas.heat !== 0 && (
                    <span
                      key={`dh-${deltas.key}`}
                      className={`font-mono-tabular text-[10px] font-bold ${
                        reducedMotion ? '' : 'animate-float-delta'
                      } ${deltas.heat < 0 ? 'text-cyan-300' : 'text-rose-400'}`}
                    >
                      {deltas.heat > 0 ? `+${deltas.heat}%` : `${deltas.heat}%`}
                    </span>
                  )}
                </div>
                <div className="font-mono-tabular text-[11px] sm:text-sm font-semibold text-[#F4F1EA] mt-0.5 whitespace-nowrap">
                  <span className={state.heat >= 75 ? 'text-rose-400' : ''}>{state.heat}%</span>{' '}
                  <span className={`hidden sm:inline text-[11px] ${heatInfo.colorClass}`}>
                    · {heatInfo.label}
                  </span>
                </div>
              </div>
            </div>

            {/* Soldados & Armas */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-sky-400 shrink-0 hidden sm:block" />
              <div className="min-w-0">
                <div className="text-[10px] sm:text-[11px] text-[#9BA3B0] leading-none truncate">
                  Bonde & Armas
                </div>
                <div className="font-mono-tabular text-[11px] sm:text-sm font-semibold text-[#F4F1EA] mt-0.5 whitespace-nowrap truncate">
                  {state.soldiers}s · <span className="text-amber-300">{totalWeapons}a</span>
                </div>
                <div className="hidden sm:block text-[10px] font-mono-tabular leading-none mt-0.5 whitespace-nowrap text-sky-400">
                  Poder {power} pts
                  {(state.woundedSoldiers || 0) > 0 && (
                    <span className="text-amber-300"> · {state.woundedSoldiers} ferido(s)</span>
                  )}
                  {(state.imprisonedSoldiers || 0) > 0 && (
                    <span className="text-rose-300"> · {state.imprisonedSoldiers} preso(s)</span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky 4-View Navigation Bar (always accessible on mobile & desktop) */}
        <div className="border-t border-white/8 bg-[#10151D]">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-3">
            <div
              data-tour-id="view-switcher"
              className="grid grid-cols-4 sm:flex sm:flex-wrap items-center gap-1 p-0.5 sm:p-1 bg-[#0B0E12] border border-white/10 rounded-lg w-full sm:w-auto"
            >
              <button
                type="button"
                onClick={() => onSwitchMainView('mapa')}
                title="Mapa Tático (Atalho: 1)"
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  state.mainView === 'mapa'
                    ? 'bg-amber-500 text-[#0B0E12]'
                    : 'text-[#C8C3B8] hover:text-[#F4F1EA]'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5 shrink-0" />
                <span className="sm:hidden">Mapa</span>
                <span className="hidden sm:inline">Mapa ({TOTAL_TERRITORIES})</span>
              </button>

              <button
                type="button"
                onClick={() => onSwitchMainView('espionagem')}
                title="Espionagem Avançada (Atalho: 2)"
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  state.mainView === 'espionagem'
                    ? 'bg-amber-500 text-[#0B0E12]'
                    : 'text-[#C8C3B8] hover:text-[#F4F1EA]'
                }`}
              >
                <Eye className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Espionagem</span>
              </button>

              <button
                type="button"
                onClick={() => onSwitchMainView('noticias')}
                title="Notícias & Eleições (Atalho: 3)"
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  state.mainView === 'noticias'
                    ? 'bg-amber-500 text-[#0B0E12]'
                    : 'text-[#C8C3B8] hover:text-[#F4F1EA]'
                }`}
              >
                <Newspaper className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  Notícias
                  {state.unreadNewsCount > 0 ? ` (${state.unreadNewsCount})` : ''}
                </span>
              </button>

              <button
                type="button"
                onClick={() => onSwitchMainView('financas')}
                title="Finanças & Gráficos (Atalho: 4)"
                className={`inline-flex items-center justify-center gap-1 sm:gap-1.5 px-1.5 sm:px-3 py-1.5 rounded-md text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  state.mainView === 'financas'
                    ? 'bg-amber-500 text-[#0B0E12]'
                    : 'text-[#C8C3B8] hover:text-[#F4F1EA]'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">Finanças</span>
              </button>
            </div>

            {/* Desktop Politics & Tour Quick Bar */}
            <div className="hidden lg:flex items-center gap-3 text-xs min-w-0">
              <span className="inline-flex items-center gap-1.5 text-[#C8C3B8] font-mono-tabular whitespace-nowrap">
                <Landmark className="w-3.5 h-3.5 text-amber-400" />
                Governo: {state.politics.currentGovernor} · Eleição em{' '}
                {state.politics.weeksUntilElection} sem.
              </span>
              {latestLog && (
                <>
                  <span aria-hidden="true" className="text-white/20 hidden xl:inline">·</span>
                  <span className="text-[#9BA3B0] truncate max-w-md hidden xl:inline">
                    {latestLog.message}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-white/20">·</span>
              <span className="text-[#9BA3B0] font-mono-tabular whitespace-nowrap">
                Meta: {VICTORY_TERRITORIES_TARGET}/{TOTAL_TERRITORIES}
              </span>
              <button
                type="button"
                onClick={onOpenTour}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#161C24] hover:bg-[#1E2631] border border-white/10 text-amber-400 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Abrir tour rápido de introdução"
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Tour</span>
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Non-sticky Secondary Progress, Objectives, & Clickable News Ticker Strip */}
      <section aria-label="Progresso e Objetivos" className="bg-[#0A0E14]/95 border-b border-white/8">
        <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          {victoryPaths.map((vp) => (
            <div key={vp.id} className="min-w-0" title={`${vp.label}: ${vp.summary}`}>
              <div className="flex items-center justify-between gap-2 text-[10px] font-mono-tabular leading-none mb-1">
                <span className="text-[#C8C3B8] font-semibold truncate">{vp.shortLabel}</span>
                <span className="text-amber-300 shrink-0">{vp.percent}%</span>
              </div>
              <div className="h-1 w-full bg-white/8 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-300"
                  style={{ width: `${vp.percent}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-white/6 bg-[#0C1016]/95">
          <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-2 flex flex-col lg:flex-row lg:items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 flex-1 min-w-0">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-400 shrink-0">
                <Target className="w-3.5 h-3.5" />
                <span>Objetivos:</span>
              </span>
              {objectives.map((obj) => (
                <div
                  key={obj.id}
                  title={obj.description}
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded border text-[11px] font-mono-tabular ${
                    obj.completed
                      ? 'bg-emerald-950/35 border-emerald-500/45 text-emerald-300'
                      : 'bg-[#141A24] border-white/10 text-[#C8C3B8]'
                  }`}
                >
                  {obj.completed && <Check className="w-3 h-3 text-emerald-400 shrink-0" />}
                  <span className="font-sans font-semibold truncate max-w-[125px] sm:max-w-none">
                    {obj.title}
                  </span>
                  <span className="text-amber-300">
                    {Math.min(obj.progress, obj.target)}/{obj.target}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 shrink-0">
              {state.nextTurnHook && (
                <span className="text-[11px] text-[#C8C3B8] truncate max-w-full sm:max-w-md">
                  <strong className="text-amber-300">Próxima semana:</strong> {state.nextTurnHook}
                </span>
              )}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setChaptersOpen(true)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#161D27] hover:bg-[#1E2735] border border-white/12 text-[11px] font-semibold text-sky-300 whitespace-nowrap cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Cap. {chapterProgress}/4</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenTour}
                  className="lg:hidden inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#161C24] hover:bg-[#1E2631] border border-white/10 text-amber-400 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>Tour</span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Clickable Latest News Strip (always visible on mobile & desktop when not on Notícias tab) */}
        {latestNews && state.mainView !== 'noticias' && (
          <div className="border-t border-white/6 bg-[#0F151E]">
            <div className="max-w-[1440px] mx-auto px-3 sm:px-6 py-1.5 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => onSwitchMainView('noticias')}
                className="flex items-center gap-2 min-w-0 text-left text-[11px] text-[#E6E1D6] hover:text-amber-300 transition-colors cursor-pointer flex-1"
              >
                <Newspaper className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span className="font-semibold text-amber-400 shrink-0">Gazeta:</span>
                <span className="truncate">{latestNews.headline}</span>
              </button>
              <button
                type="button"
                onClick={() => onSwitchMainView('noticias')}
                className="text-[11px] font-semibold text-amber-300 hover:text-amber-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                Ler Notícias →
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal de Capítulos Narrativos da Facção */}
      {chaptersOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="chapters-modal-title"
        >
          <div className="bg-[#131820] border border-white/15 rounded-xl max-w-xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/8 pb-3">
              <div>
                <div className="text-xs font-semibold text-sky-300 flex items-center gap-1.5">
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Crônica da Facção · {faction.name}</span>
                </div>
                <h2 id="chapters-modal-title" className="font-display text-2xl font-bold text-[#F4F1EA] mt-0.5">
                  Capítulos da Ascensão
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setChaptersOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#9BA3B0] hover:text-[#F4F1EA] cursor-pointer"
                aria-label="Fechar capítulos"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              {chapters.map((ch) => {
                const unlocked = ch.chapter <= chapterProgress;
                return (
                  <div
                    key={ch.chapter}
                    className={`rounded-lg border p-4 space-y-1.5 ${
                      unlocked
                        ? 'bg-sky-950/20 border-sky-500/40'
                        : 'bg-[#0E131A] border-white/8 opacity-75'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold text-[#F4F1EA]">
                        Capítulo {ch.chapter}: {ch.title}
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          unlocked ? 'text-emerald-400' : 'text-[#9BA3B0]'
                        }`}
                      >
                        {unlocked ? 'Desbloqueado' : 'Bloqueado'}
                      </span>
                    </div>
                    {unlocked ? (
                      <>
                        <p className="text-xs text-[#C8C3B8] leading-relaxed">{ch.narrative}</p>
                        {(ch.bonusCash > 0 || ch.bonusRespect > 0) && (
                          <div className="text-[11px] font-mono-tabular text-emerald-300">
                            Bônus concedido: +{formatBRL(ch.bonusCash)} · +{ch.bonusRespect} Respeito
                            {ch.bonusSoldiers ? ` · +${ch.bonusSoldiers} Soldados` : ''}
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="text-xs text-[#9BA3B0] font-mono-tabular">
                        Requer Semana {ch.minWeek}+ · {ch.minTerritories}+ territórios · Respeito{' '}
                        {ch.minRespect}+
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

