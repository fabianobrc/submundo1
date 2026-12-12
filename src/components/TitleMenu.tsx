import React, { useEffect, useState } from 'react';
import {
  Play,
  RotateCcw,
  Shield,
  DollarSign,
  Flame,
  Users,
  Trophy,
  Calendar,
  Award,
  ShoppingBag,
  Zap,
  X,
  Check,
  BarChart3,
} from 'lucide-react';
import { ACHIEVEMENTS, LEGACY_PERKS } from '../data/engagementData';
import { DIFFICULTY_CONFIG, FACTIONS, HERO_SKYLINE_URL, getFactionMeta } from '../data/gameData';
import {
  DifficultyId,
  GameDataState,
  GameMode,
  HighScoreRecord,
  MajorFactionId,
  MetaProgressState,
} from '../types/game';
import { formatBRL } from '../engine/helpers';
import {
  getDailyChallengeConfig,
  loadMetaProgress,
  purchaseLegacyPerk,
} from '../engine/meta';

interface TitleMenuProps {
  savedGame: GameDataState | null;
  records: HighScoreRecord[];
  onStartGame: (
    faction: MajorFactionId,
    difficulty: DifficultyId,
    mode?: GameMode,
    customSeed?: string
  ) => void;
  onResumeGame: () => void;
}

const FACTION_ORDER: MajorFactionId[] = ['trafico', 'milicia', 'policia', 'bicho', 'agiota'];

export const TitleMenu: React.FC<TitleMenuProps> = ({
  savedGame,
  records,
  onStartGame,
  onResumeGame,
}) => {
  const [selectedFaction, setSelectedFaction] = useState<MajorFactionId>('trafico');
  const [difficulty, setDifficulty] = useState<DifficultyId>('veterano');
  const [mode, setMode] = useState<GameMode>('padrao');
  const [heroLoaded, setHeroLoaded] = useState(true);
  const [failedPortraits, setFailedPortraits] = useState<Record<string, boolean>>({});
  const [meta, setMeta] = useState<MetaProgressState>(() => loadMetaProgress());
  const [activeModal, setActiveModal] = useState<'legado' | 'conquistas' | null>(null);
  const [achFilter, setAchFilter] = useState<'all' | 'unlocked' | 'locked'>('all');

  const dailyConfig = getDailyChallengeConfig();
  const activeFaction = FACTIONS[selectedFaction];

  useEffect(() => {
    setMeta(loadMetaProgress());
  }, [records]);

  useEffect(() => {
    if (!activeModal) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModal(null);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [activeModal]);

  const handleBuyPerk = (perkId: string) => {
    const res = purchaseLegacyPerk(perkId);
    if (res.purchased) {
      setMeta(res.meta);
    }
  };

  const unlockedSet = new Set(meta.unlockedAchievements);
  const filteredAchievements = ACHIEVEMENTS.filter((a) => {
    if (achFilter === 'unlocked') return unlockedSet.has(a.id);
    if (achFilter === 'locked') return !unlockedSet.has(a.id);
    return true;
  });

  return (
    <div className="min-h-screen bg-[#0B0E12] text-[#F4F1EA] flex flex-col">
      {/* Hero Banner with Rio Skyline */}
      <section className="relative border-b border-white/10 overflow-hidden">
        <div className="absolute inset-0 bg-[#0B0E12]">
          {heroLoaded && (
            <img
              src={HERO_SKYLINE_URL}
              alt="Vista noturna de um Rio de Janeiro fictício"
              onError={() => setHeroLoaded(false)}
              className="w-full h-full object-cover opacity-65"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E12] via-[#0B0E12]/65 to-[#0B0E12]/30" />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0B0E12]/85 via-[#0B0E12]/40 to-transparent" />
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 lg:py-12 flex flex-col gap-6">
          {/* Top Utility Bar: Legado & Conquistas */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-amber-400/90 font-medium tracking-wide">
              <span>Estratégia & Simulação Urbana</span>
              <span aria-hidden="true">·</span>
              <span>Rio Fictício</span>
              <span aria-hidden="true">·</span>
              <span>309 Territórios</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="px-3 py-1.5 rounded-lg bg-[#131820]/90 border border-amber-500/35 text-xs font-mono-tabular text-amber-300">
                Legado: <strong>{meta.legacyPoints} pts</strong>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal('legado')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161D27] hover:bg-[#1E2735] border border-white/12 text-xs font-semibold text-[#F4F1EA] transition-colors whitespace-nowrap cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-amber-400" />
                <span>Loja de Legado ({meta.unlockedPerks.length}/{LEGACY_PERKS.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveModal('conquistas')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#161D27] hover:bg-[#1E2735] border border-white/12 text-xs font-semibold text-[#F4F1EA] transition-colors whitespace-nowrap cursor-pointer"
              >
                <Award className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Conquistas ({meta.unlockedAchievements.length}/{ACHIEVEMENTS.length}) & Estatísticas
                </span>
              </button>
            </div>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
            <div className="max-w-2xl">
              <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#F4F1EA] leading-[1.02] text-balance">
                Rei do Submundo
              </h1>
              <p className="mt-4 text-base text-[#C8C3B8] leading-relaxed max-w-xl">
                Assuma o comando de uma das cinco forças que disputam o poder na cidade. Equilibre
                Caixa, Respeito e Calor policial enquanto expande seus domínios da Zona Oeste à
                Zona Sul.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-3 shrink-0">
              {savedGame && (
                <div className="bg-[#131820]/95 border border-amber-500/35 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
                  <div>
                    <div className="text-xs text-amber-400 font-medium">Campanha em Andamento</div>
                    <div className="font-display text-lg font-semibold text-[#F4F1EA] mt-0.5">
                      {FACTIONS[savedGame.playerFaction].name}
                    </div>
                    <div className="text-xs text-[#9BA3B0] font-mono-tabular mt-0.5">
                      Semana {savedGame.week} · {formatBRL(savedGame.cash)} ·{' '}
                      {
                        savedGame.territories.filter((t) => t.owner === savedGame.playerFaction)
                          .length
                      }{' '}
                      territórios
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onResumeGame}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 text-[#0B0E12] font-semibold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400"
                  >
                    <RotateCcw className="w-4 h-4" />
                    Continuar Jogo
                  </button>
                </div>
              )}

              {/* Daily Challenge Card */}
              <div className="bg-[#131820]/95 border border-sky-500/35 rounded-xl p-4 flex flex-col justify-between gap-3 w-full sm:max-w-xs">
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-sky-300 font-semibold">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="w-3.5 h-3.5" />
                      Desafio Diário
                    </span>
                    <span className="font-mono-tabular text-[11px] text-[#9BA3B0]">
                      {dailyConfig.dateKey}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-[#F4F1EA] mt-1">
                    {dailyConfig.label}
                  </div>
                  <div className="text-[11px] text-[#9BA3B0] font-mono-tabular mt-0.5">
                    Seed fixa: {dailyConfig.seed} · Sem bônus de Legado
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onStartGame(
                      dailyConfig.factionId,
                      dailyConfig.difficulty,
                      'desafio_diario',
                      dailyConfig.seed
                    )
                  }
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-[#0B0E12] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Jogar Desafio Diário</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Selection Workspace */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Left: 5 Factions Grid */}
        <div className="lg:col-span-7 space-y-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F4F1EA]">
              Escolha sua Facção
            </h2>
            <span className="text-xs text-[#9BA3B0]">
              Cada organização possui estrutura, receita e estilo tático próprios
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {FACTION_ORDER.map((fId) => {
              const f = FACTIONS[fId];
              const isSelected = selectedFaction === fId;
              const imgFailed = failedPortraits[fId];

              return (
                <button
                  key={fId}
                  type="button"
                  onClick={() => setSelectedFaction(fId)}
                  className={`text-left rounded-xl border transition-all duration-150 overflow-hidden flex items-stretch cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    isSelected
                      ? 'bg-[#18202B] border-amber-500/80 shadow-lg shadow-amber-950/20'
                      : 'bg-[#131820] border-white/8 hover:border-white/20 hover:bg-[#171D27]'
                  }`}
                >
                  <div className="w-24 sm:w-28 shrink-0 bg-[#0D1117] relative overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={f.portraitUrl}
                        alt={f.name}
                        onError={() =>
                          setFailedPortraits((prev) => ({ ...prev, [fId]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center font-display text-2xl font-bold"
                        style={{
                          background: `linear-gradient(135deg, ${f.accentHex}33, #0D1117)`,
                          color: f.badgeTextHex,
                        }}
                      >
                        {f.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="text-xs font-medium truncate" style={{ color: f.badgeTextHex }}>
                        {f.subtitle}
                      </div>
                      <h3 className="font-display text-lg font-semibold text-[#F4F1EA] mt-0.5 truncate">
                        {f.name}
                      </h3>
                      <p className="text-xs text-[#9BA3B0] mt-1 line-clamp-2 leading-relaxed">
                        {f.tagline}
                      </p>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-white/6 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-mono-tabular text-[#C8C3B8]">
                      <span>{formatBRL(f.startingCash)}</span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span>{f.startingSoldiers} homens</span>
                      <span aria-hidden="true" className="text-white/20">·</span>
                      <span>Calor {f.startingHeat}%</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Active Faction Dossier + Difficulty + Mode + Start CTA */}
        <aside className="lg:col-span-5 bg-[#131820] border border-white/10 rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="w-20 h-20 rounded-lg overflow-hidden shrink-0 border border-white/10 bg-[#0D1117]">
              {!failedPortraits[activeFaction.id] ? (
                <img
                  src={activeFaction.portraitUrl}
                  alt={activeFaction.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center font-display text-xl font-bold text-amber-400">
                  {activeFaction.name.slice(0, 2)}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <div
                className="text-xs font-medium"
                style={{ color: activeFaction.badgeTextHex }}
              >
                {activeFaction.subtitle}
              </div>
              <h3 className="font-display text-2xl font-bold text-[#F4F1EA] mt-0.5">
                {activeFaction.name}
              </h3>
              <p className="text-xs text-[#9BA3B0] mt-1">
                Início com {activeFaction.startingTerritoryIds.length} territórios sob controle
              </p>
            </div>
          </div>

          <p className="text-sm text-[#C8C3B8] leading-relaxed">
            {activeFaction.description}
          </p>

          {/* Starting Stats Grid */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#9BA3B0]">
                <DollarSign className="w-3.5 h-3.5 text-emerald-400" />
                <span>Caixa Inicial</span>
              </div>
              <div className="font-mono-tabular text-base font-semibold text-emerald-400 mt-1">
                {formatBRL(activeFaction.startingCash)}
              </div>
            </div>
            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#9BA3B0]">
                <Users className="w-3.5 h-3.5 text-sky-400" />
                <span>Bonde Inicial</span>
              </div>
              <div className="font-mono-tabular text-base font-semibold text-[#F4F1EA] mt-1">
                {activeFaction.startingSoldiers} homens
              </div>
            </div>
            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#9BA3B0]">
                <Shield className="w-3.5 h-3.5 text-amber-400" />
                <span>Respeito</span>
              </div>
              <div className="font-mono-tabular text-base font-semibold text-amber-400 mt-1">
                {activeFaction.startingRespect}/100
              </div>
            </div>
            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
              <div className="flex items-center gap-1.5 text-xs text-[#9BA3B0]">
                <Flame className="w-3.5 h-3.5 text-rose-400" />
                <span>Calor Inicial</span>
              </div>
              <div className="font-mono-tabular text-base font-semibold text-rose-400 mt-1">
                {activeFaction.startingHeat}%
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-white/8 space-y-2 text-xs text-[#C8C3B8]">
            <div>
              <span className="text-[#9BA3B0]">Estrutura Exclusiva: </span>
              <span className="font-semibold text-[#F4F1EA]">{activeFaction.structureName}</span>
              {' — '}
              {activeFaction.structureDesc}
            </div>
            <div>
              <span className="text-[#9BA3B0]">Operação Especial: </span>
              <span className="font-semibold text-[#F4F1EA]">{activeFaction.specialOpTitle}</span>
              {' — '}
              {activeFaction.specialOpDesc}
            </div>
          </div>

          {/* Difficulty Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#9BA3B0]">
              Nível de Dificuldade
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-[#0B0E12] rounded-lg border border-white/8">
              {(Object.keys(DIFFICULTY_CONFIG) as DifficultyId[]).map((diffId) => {
                const cfg = DIFFICULTY_CONFIG[diffId];
                const active = difficulty === diffId;
                return (
                  <button
                    key={diffId}
                    type="button"
                    onClick={() => setDifficulty(diffId)}
                    className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-amber-500 text-[#0B0E12]'
                        : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
                    }`}
                  >
                    {cfg.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[#9BA3B0]">{DIFFICULTY_CONFIG[difficulty].subtitle}</p>
          </div>

          {/* Game Mode Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-medium text-[#9BA3B0]">
              Modo de Campanha
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 bg-[#0B0E12] rounded-lg border border-white/8">
              <button
                type="button"
                onClick={() => setMode('padrao')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  mode === 'padrao'
                    ? 'bg-amber-500 text-[#0B0E12]'
                    : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
                }`}
              >
                Campanha Padrão
              </button>
              <button
                type="button"
                onClick={() => setMode('caos')}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer ${
                  mode === 'caos'
                    ? 'bg-rose-500 text-[#0B0E12]'
                    : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>Modo Caos</span>
              </button>
            </div>
            <p className="text-xs text-[#9BA3B0]">
              {mode === 'caos'
                ? 'Volatilidade alta de drogas/cripto, eventos semanais frequentes e pressão rival intensa.'
                : 'Progressão estratégica balanceada com bônus de Legado ativos.'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onStartGame(selectedFaction, difficulty, mode)}
            className="w-full py-3.5 px-6 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] font-display text-lg font-bold tracking-wide flex items-center justify-center gap-2 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-amber-300"
          >
            <Play className="w-5 h-5 fill-current" />
            Iniciar Império
          </button>
        </aside>
      </main>

      {/* Bottom Rules & Recent Campaigns Strip */}
      <footer className="border-t border-white/8 bg-[#0E1218]">
        <div className="max-w-7xl mx-auto px-6 py-6 grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
          <div>
            <h4 className="text-xs font-semibold text-[#F4F1EA] mb-2">
              Como Conquistar a Cidade
            </h4>
            <p className="text-xs text-[#9BA3B0] leading-relaxed">
              Cada semana concede ações táticas (3 a 5 conforme seu porte). Invada setores vizinhos,
              cumpra objetivos semanais, controle o Calor abaixo de 100% e vença por Domínio
              Territorial (155), Hegemonia, Império Financeiro ou Poder Político.
            </p>
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1EA] mb-2">
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Últimos Registros</span>
            </div>
            {records.length === 0 ? (
              <p className="text-xs text-[#9BA3B0]">
                Nenhuma campanha concluída neste navegador ainda.
              </p>
            ) : (
              <div className="space-y-1.5">
                {records.slice(0, 3).map((rec) => (
                  <div
                    key={rec.id}
                    className="flex items-center justify-between text-xs text-[#C8C3B8] font-mono-tabular border-b border-white/5 pb-1"
                  >
                    <span>
                      {getFactionMeta(rec.factionId).name} · {rec.victory ? 'Vitória' : 'Derrota'}
                    </span>
                    <span className="text-[#9BA3B0]">
                      {rec.territoriesCount} terr. · Sem. {rec.weeks}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#F4F1EA] mb-2">
              <Calendar className="w-3.5 h-3.5 text-sky-400" />
              <span>Ranking do Desafio Diário</span>
            </div>
            {meta.dailyLeaderboard.length === 0 ? (
              <p className="text-xs text-[#9BA3B0]">
                Nenhum desafio diário concluído ainda.
              </p>
            ) : (
              <div className="space-y-1.5">
                {meta.dailyLeaderboard.slice(0, 3).map((entry, idx) => (
                  <div
                    key={`${entry.seed}-${idx}`}
                    className="flex items-center justify-between text-xs text-[#C8C3B8] font-mono-tabular border-b border-white/5 pb-1"
                  >
                    <span>
                      #{idx + 1} · {entry.dateKey} · {getFactionMeta(entry.factionId).name}
                    </span>
                    <span className="text-sky-300">{entry.score} pts</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </footer>

      {/* Modal: Loja de Legado */}
      {activeModal === 'legado' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="legado-modal-title"
        >
          <div className="bg-[#131820] border border-white/15 rounded-xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/8 pb-3">
              <div>
                <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <ShoppingBag className="w-3.5 h-3.5" />
                  <span>Progressão Permanente</span>
                </div>
                <h2 id="legado-modal-title" className="font-display text-2xl font-bold text-[#F4F1EA] mt-0.5">
                  Loja de Legado
                </h2>
                <p className="text-xs text-[#9BA3B0] mt-1">
                  Desbloqueie vantagens permanentes para novas campanhas (Campanha Padrão e Modo Caos).
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono-tabular text-sm font-bold text-amber-300">
                  {meta.legacyPoints} pts
                </span>
                <button
                  type="button"
                  onClick={() => setActiveModal(null)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-[#9BA3B0] hover:text-[#F4F1EA] cursor-pointer"
                  aria-label="Fechar Loja de Legado"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {LEGACY_PERKS.map((perk) => {
                const owned = meta.unlockedPerks.includes(perk.id);
                const canBuy = !owned && meta.legacyPoints >= perk.cost;
                return (
                  <div
                    key={perk.id}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 ${
                      owned
                        ? 'bg-emerald-950/25 border-emerald-500/40'
                        : 'bg-[#0E131A] border-white/10'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-[#F4F1EA]">{perk.name}</h3>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-400">
                          {owned ? 'Ativo' : `${perk.cost} pts`}
                        </span>
                      </div>
                      <p className="text-xs text-[#C8C3B8] mt-1.5 leading-relaxed">
                        {perk.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={owned || !canBuy}
                      onClick={() => handleBuyPerk(perk.id)}
                      className={`w-full py-2 px-3 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                        owned
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35 cursor-default'
                          : canBuy
                          ? 'bg-amber-500 hover:bg-amber-400 text-[#0B0E12] cursor-pointer'
                          : 'bg-white/10 text-white/40 cursor-not-allowed'
                      }`}
                    >
                      {owned ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Desbloqueado</span>
                        </>
                      ) : (
                        <span>Comprar por {perk.cost} pts</span>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Conquistas & Estatísticas */}
      {activeModal === 'conquistas' && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="conquistas-modal-title"
        >
          <div className="bg-[#131820] border border-white/15 rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/8 pb-3">
              <div>
                <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
                  <BarChart3 className="w-3.5 h-3.5" />
                  <span>Histórico de Carreira</span>
                </div>
                <h2 id="conquistas-modal-title" className="font-display text-2xl font-bold text-[#F4F1EA] mt-0.5">
                  Conquistas & Estatísticas
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveModal(null)}
                className="p-1.5 rounded-lg hover:bg-white/10 text-[#9BA3B0] hover:text-[#F4F1EA] cursor-pointer"
                aria-label="Fechar Conquistas e Estatísticas"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Career Summary Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
                <div className="text-[11px] text-[#9BA3B0]">Campanhas</div>
                <div className="font-mono-tabular text-base font-bold text-[#F4F1EA]">
                  {meta.stats.totalGames}
                </div>
              </div>
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
                <div className="text-[11px] text-[#9BA3B0]">Vitórias</div>
                <div className="font-mono-tabular text-base font-bold text-emerald-400">
                  {meta.stats.victories}
                </div>
              </div>
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
                <div className="text-[11px] text-[#9BA3B0]">Melhor Tempo</div>
                <div className="font-mono-tabular text-base font-bold text-amber-400">
                  {meta.stats.bestWeeks ? `${meta.stats.bestWeeks} sem.` : '—'}
                </div>
              </div>
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
                <div className="text-[11px] text-[#9BA3B0]">Maior Patrimônio</div>
                <div className="font-mono-tabular text-sm font-bold text-emerald-300">
                  {formatBRL(meta.stats.bestNetWorth)}
                </div>
              </div>
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
                <div className="text-[11px] text-[#9BA3B0]">Terr. Totais</div>
                <div className="font-mono-tabular text-base font-bold text-sky-400">
                  {meta.stats.territoriesConqueredTotal}
                </div>
              </div>
            </div>

            {/* Per-Faction Breakdown */}
            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 overflow-x-auto">
              <table className="w-full text-xs font-mono-tabular">
                <thead>
                  <tr className="text-left text-[#9BA3B0] border-b border-white/8">
                    <th className="py-1.5 pr-3">Facção</th>
                    <th className="py-1.5 pr-3">Partidas</th>
                    <th className="py-1.5 pr-3">Vitórias</th>
                    <th className="py-1.5">Melhor Vitória</th>
                  </tr>
                </thead>
                <tbody>
                  {FACTION_ORDER.map((fId) => {
                    const st = meta.stats.byFaction[fId];
                    return (
                      <tr key={fId} className="border-b border-white/5 last:border-b-0 text-[#C8C3B8]">
                        <td className="py-1.5 pr-3 font-sans font-semibold text-[#F4F1EA]">
                          {FACTIONS[fId].name}
                        </td>
                        <td className="py-1.5 pr-3">{st?.games || 0}</td>
                        <td className="py-1.5 pr-3 text-emerald-400">{st?.wins || 0}</td>
                        <td className="py-1.5 text-amber-300">
                          {st?.bestWeeks ? `${st.bestWeeks} sem.` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Filter & Achievements List */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  Conquistas ({meta.unlockedAchievements.length}/{ACHIEVEMENTS.length})
                </h3>
                <div className="flex items-center gap-1 p-1 bg-[#0B0E12] rounded-lg border border-white/8">
                  {(
                    [
                      ['all', 'Todas'],
                      ['unlocked', 'Desbloqueadas'],
                      ['locked', 'Bloqueadas'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setAchFilter(key)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer ${
                        achFilter === key
                          ? 'bg-amber-500 text-[#0B0E12]'
                          : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {filteredAchievements.map((ach) => {
                  const unlocked = unlockedSet.has(ach.id);
                  return (
                    <div
                      key={ach.id}
                      className={`rounded-lg border p-3 flex items-start justify-between gap-3 ${
                        unlocked
                          ? 'bg-emerald-950/25 border-emerald-500/40'
                          : 'bg-[#0E131A] border-white/8 opacity-75'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-[10px] font-semibold text-amber-400">
                          {ach.category}
                        </div>
                        <div className="text-xs font-bold text-[#F4F1EA] mt-0.5">{ach.title}</div>
                        <div className="text-[11px] text-[#9BA3B0] mt-0.5 leading-snug">
                          {ach.description}
                        </div>
                      </div>
                      <div className="shrink-0 text-right font-mono-tabular">
                        <span
                          className={`text-[11px] font-bold ${
                            unlocked ? 'text-emerald-400' : 'text-[#9BA3B0]'
                          }`}
                        >
                          {unlocked ? 'Desbloqueada' : `+${ach.rewardLegacy} pts`}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

