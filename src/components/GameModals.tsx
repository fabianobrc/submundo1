import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Trophy,
  Skull,
  RotateCcw,
  Home,
  AlertCircle,
  ShieldCheck,
  AlertTriangle,
  Newspaper,
  X,
  TrendingUp,
  Swords,
  CheckCircle2,
  Info,
  Copy,
  Check,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { FACTION_BOSSES } from '../data/bosses';
import { FACTIONS, getFactionMeta } from '../data/gameData';
import { AchievementDefinition, ActionResultTone, GameDataState } from '../types/game';
import { formatBRL, getNetWorth, getPlayerRank, getPlayerTerritories } from '../utils/gameEngine';
import { FactionCrest } from './FactionCrest';

const LazyGameOverChart = lazy(() => import('./GameOverChart'));

interface ActionResultModalProps {
  state: GameDataState;
  onClose: () => void;
}

const TONE_STYLES: Record<
  ActionResultTone,
  {
    border: string;
    badgeBg: string;
    badgeText: string;
    buttonBg: string;
    Icon: React.FC<{ className?: string }>;
  }
> = {
  success: {
    border: 'border-emerald-500/45',
    badgeBg: 'bg-emerald-500/15 border-emerald-500/35',
    badgeText: 'text-emerald-400',
    buttonBg: 'bg-emerald-500 hover:bg-emerald-400 text-[#0B0E12]',
    Icon: CheckCircle2,
  },
  danger: {
    border: 'border-rose-500/50',
    badgeBg: 'bg-rose-500/15 border-rose-500/35',
    badgeText: 'text-rose-400',
    buttonBg: 'bg-rose-500 hover:bg-rose-400 text-[#0B0E12]',
    Icon: Skull,
  },
  warning: {
    border: 'border-amber-500/45',
    badgeBg: 'bg-amber-500/15 border-amber-500/35',
    badgeText: 'text-amber-400',
    buttonBg: 'bg-amber-500 hover:bg-amber-400 text-[#0B0E12]',
    Icon: AlertTriangle,
  },
  info: {
    border: 'border-sky-500/45',
    badgeBg: 'bg-sky-500/15 border-sky-500/35',
    badgeText: 'text-sky-400',
    buttonBg: 'bg-amber-500 hover:bg-amber-400 text-[#0B0E12]',
    Icon: Info,
  },
};

function getItemToneText(tone?: 'positive' | 'negative' | 'warning' | 'neutral'): string {
  if (tone === 'positive') return 'text-emerald-300';
  if (tone === 'negative') return 'text-rose-300';
  if (tone === 'warning') return 'text-amber-300';
  return 'text-[#D4CFC4]';
}

function getItemDotColor(tone?: 'positive' | 'negative' | 'warning' | 'neutral'): string {
  if (tone === 'positive') return 'bg-emerald-400';
  if (tone === 'negative') return 'bg-rose-400';
  if (tone === 'warning') return 'bg-amber-400';
  return 'bg-[#9BA3B0]';
}

export const ActionResultModal: React.FC<ActionResultModalProps> = ({ state, onClose }) => {
  const result = state.lastActionResult;
  const visible =
    Boolean(result) &&
    state.phase !== 'GAME_OVER' &&
    !state.weeklySummary &&
    !state.pendingEvent;

  useEffect(() => {
    if (!visible) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [visible, onClose]);

  if (!visible || !result) return null;

  const style = TONE_STYLES[result.tone] || TONE_STYLES.info;
  const Icon = style.Icon;
  const factionMeta = result.factionId ? getFactionMeta(result.factionId) : null;
  const boss = result.factionId ? FACTION_BOSSES[result.factionId] : null;
  const bossName = result.factionId
    ? state.rivals[result.factionId]?.bossName || boss?.name
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="action-result-title"
      onClick={onClose}
    >
      <div
        className={`bg-[#131820] border ${style.border} rounded-xl max-w-lg w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 bg-[#0E131A] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className={`w-10 h-10 rounded-lg border flex items-center justify-center shrink-0 ${style.badgeBg} ${style.badgeText}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-semibold text-[#9BA3B0]">
                <span className={style.badgeText}>{result.category}</span>
                <span aria-hidden="true" className="text-white/25">·</span>
                <span className="font-mono-tabular">Semana {result.week}</span>
              </div>
              <h2
                id="action-result-title"
                className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA] leading-tight"
              >
                {result.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resultado"
            className="p-2 rounded-lg bg-[#171F2B] hover:bg-[#222D3D] border border-white/10 text-[#C8C3B8] hover:text-[#F4F1EA] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
          <div className="flex items-start gap-3.5">
            {result.factionId && factionMeta && (
              <FactionCrest
                factionId={result.factionId}
                alt={bossName || factionMeta.name}
                className="w-12 h-12 rounded-lg border border-white/15 shrink-0"
              />
            )}
            <p className="text-sm text-[#E9E4D8] leading-relaxed flex-1">
              {result.summary}
            </p>
          </div>

          {result.metrics && result.metrics.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {result.metrics.map((m, idx) => (
                <div
                  key={idx}
                  className="bg-[#0E131A] border border-white/8 rounded-lg px-3 py-2"
                >
                  <div className="text-[10px] uppercase tracking-wider text-[#9BA3B0]">
                    {m.label}
                  </div>
                  <div className={`font-mono-tabular text-sm font-bold mt-0.5 ${getItemToneText(m.tone)}`}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          )}

          {result.consequences.length > 0 && (
            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3.5 space-y-2">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#9BA3B0]">
                Consequências
              </div>
              <ul className="space-y-1.5">
                {result.consequences.map((c, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs leading-snug">
                    <span className={`w-1.5 h-1.5 rounded-full mt-1.5 shrink-0 ${getItemDotColor(c.tone)}`} />
                    <span className={getItemToneText(c.tone)}>{c.label}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-[#0E131A] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className={`px-6 py-2.5 rounded-lg text-sm font-bold transition-colors cursor-pointer ${style.buttonBg}`}
          >
            {result.ctaLabel || 'Entendi'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface WeeklySummaryModalProps {
  state: GameDataState;
  onClose: () => void;
}

export const WeeklySummaryModal: React.FC<WeeklySummaryModalProps> = ({ state, onClose }) => {
  const summary = state.weeklySummary;
  if (!summary || state.phase === 'GAME_OVER') return null;

  const woundedCount = summary.soldiersWounded || 0;
  const imprisonedCount = summary.soldiersImprisoned || 0;
  const recoveredCount = summary.soldiersRecovered || 0;
  const importantDeaths = summary.importantDeaths || [];

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="weekly-summary-title"
    >
      <div className="bg-[#131820] border border-white/15 rounded-xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-b border-white/10 bg-[#0E131A] flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-amber-400">
              Relatório Consolidado · Virada de Turno
            </div>
            <h2 id="weekly-summary-title" className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA]">
              Resumo da Semana {summary.week - 1} → Semana {summary.week}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar resumo semanal"
            className="p-2 rounded-lg bg-[#171F2B] hover:bg-[#222D3D] border border-white/10 text-[#C8C3B8] hover:text-[#F4F1EA] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5">
          {/* 4 Main Resource Deltas */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
              <div className="text-[11px] text-[#9BA3B0]">Dinheiro (Saldo)</div>
              <div
                className={`font-mono-tabular text-base font-bold mt-0.5 ${
                  summary.cashDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {summary.cashDelta >= 0 ? '+' : ''}
                {formatBRL(summary.cashDelta)}
              </div>
              <div className="text-[10px] text-[#9BA3B0] font-mono-tabular mt-0.5">
                Rec: {formatBRL(summary.grossRevenue)} · Desp: {formatBRL(summary.totalExpenses)}
              </div>
            </div>

            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
              <div className="text-[11px] text-[#9BA3B0]">Respeito & Calor</div>
              <div className="font-mono-tabular text-sm font-bold mt-0.5 flex items-center gap-2">
                <span className={summary.respectDelta >= 0 ? 'text-amber-400' : 'text-rose-400'}>
                  {summary.respectDelta >= 0 ? '+' : ''}
                  {summary.respectDelta} Resp.
                </span>
                <span className="text-white/20">·</span>
                <span className={summary.heatDelta <= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                  {summary.heatDelta >= 0 ? '+' : ''}
                  {summary.heatDelta}% Cal.
                </span>
              </div>
            </div>

            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
              <div className="text-[11px] text-[#9BA3B0]">Territórios</div>
              <div className="font-mono-tabular text-sm font-bold mt-0.5">
                <span className="text-emerald-400">+{summary.territoriesGained.length} ganhos</span>
                {' · '}
                <span className={summary.territoriesLost.length > 0 ? 'text-rose-400' : 'text-[#9BA3B0]'}>
                  -{summary.territoriesLost.length} perdidos
                </span>
              </div>
            </div>

            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
              <div className="text-[11px] text-[#9BA3B0]">Soldados</div>
              <div className="font-mono-tabular text-sm font-bold mt-0.5">
                <span className="text-sky-400">+{summary.soldiersRecruited} recr.</span>
                {' · '}
                <span className={summary.soldiersLost > 0 ? 'text-rose-400' : 'text-[#9BA3B0]'}>
                  -{summary.soldiersLost} mortos
                </span>
              </div>
              {(woundedCount > 0 || imprisonedCount > 0 || recoveredCount > 0) && (
                <div className="text-[10px] font-mono-tabular mt-0.5 text-[#9BA3B0] flex flex-wrap gap-x-2">
                  {woundedCount > 0 && <span className="text-amber-300">{woundedCount} ferido(s)</span>}
                  {imprisonedCount > 0 && <span className="text-rose-300">{imprisonedCount} preso(s)</span>}
                  {recoveredCount > 0 && <span className="text-emerald-300">+{recoveredCount} alta</span>}
                </div>
              )}
            </div>
          </div>

          {/* Assassinatos & Mortes Importantes */}
          {importantDeaths.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
                <Skull className="w-4 h-4" />
                <span>Assassinatos & Baixas de Cúpula</span>
              </div>
              <ul className="space-y-1 text-xs text-rose-200 bg-rose-950/25 border border-rose-500/35 rounded-lg p-3">
                {importantDeaths.map((d, idx) => (
                  <li key={idx}>• {d}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Ataques Sofridos */}
          <div className="space-y-2.5">
            <div className="text-xs font-semibold text-[#F4F1EA] flex items-center gap-1.5">
              <Swords className="w-4 h-4 text-amber-400" />
              <span>Ataques & Incursões contra suas Áreas ({summary.attacksSuffered.length})</span>
            </div>

            {summary.attacksSuffered.length === 0 ? (
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3 text-xs text-[#9BA3B0]">
                Nenhuma facção rival invadiu seus territórios nesta virada de semana.
              </div>
            ) : (
              <div className="space-y-2">
                {summary.attacksSuffered.map((atk) => {
                  const cfg = getFactionMeta(atk.attackerFactionId);
                  const boss = FACTION_BOSSES[atk.attackerFactionId];
                  const rivalState = state.rivals[atk.attackerFactionId];
                  const bossNick = rivalState?.bossNickname || boss.nickname;
                  const bossName = rivalState?.bossName || boss.name;
                  const isWin = atk.outcome === 'defended';
                  const isAborted = atk.outcome === 'aborted';
                  const hasCasualties =
                    atk.playerSoldiersLost > 0 ||
                    (atk.playerSoldiersWounded || 0) > 0 ||
                    (atk.playerSoldiersImprisoned || 0) > 0 ||
                    (atk.weaponsLost && atk.weaponsLost.length > 0);
                  return (
                    <div
                      key={atk.id}
                      className={`rounded-lg p-3 border text-xs flex items-start gap-3 ${
                        isWin
                          ? 'bg-emerald-950/30 border-emerald-500/40'
                          : isAborted
                          ? 'bg-sky-950/25 border-sky-500/35'
                          : 'bg-rose-950/35 border-rose-500/45'
                      }`}
                    >
                      <FactionCrest
                        factionId={atk.attackerFactionId}
                        alt={bossName}
                        className="w-11 h-11 rounded-lg border border-white/15 shrink-0"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex items-center justify-between gap-2 font-semibold">
                          <span className="text-[#F4F1EA] flex items-center gap-1.5 min-w-0">
                            {isWin ? (
                              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                            ) : isAborted ? (
                              <TrendingUp className="w-4 h-4 text-sky-400 shrink-0" />
                            ) : (
                              <Skull className="w-4 h-4 text-rose-400 shrink-0" />
                            )}
                            <span className="truncate">
                              {cfg.name} ({bossNick}) → {atk.territoryName}
                            </span>
                          </span>
                          <span
                            className={`font-mono-tabular shrink-0 ${
                              isWin ? 'text-emerald-400' : isAborted ? 'text-sky-300' : 'text-rose-400'
                            }`}
                          >
                            {isWin ? 'DEFENDIDO' : isAborted ? 'RECUOU' : 'PERDIDO'}
                          </span>
                        </div>
                        <p className="text-[#D4CFC4] leading-relaxed">{atk.summary}</p>
                        {hasCasualties && (
                          <div className="text-[11px] font-mono-tabular text-[#C8C3B8] flex flex-wrap gap-x-2.5 gap-y-0.5">
                            {atk.playerSoldiersLost > 0 && (
                              <span className="text-rose-300">Mortos: {atk.playerSoldiersLost}</span>
                            )}
                            {(atk.playerSoldiersWounded || 0) > 0 && (
                              <span className="text-amber-300">Feridos: {atk.playerSoldiersWounded}</span>
                            )}
                            {(atk.playerSoldiersImprisoned || 0) > 0 && (
                              <span className="text-rose-300">Presos: {atk.playerSoldiersImprisoned}</span>
                            )}
                            {atk.weaponsLost && atk.weaponsLost.length > 0 && (
                              <span className="text-rose-200">Armas: {atk.weaponsLost.join(', ')}</span>
                            )}
                          </div>
                        )}
                        {atk.bossQuote && (
                          <p className="text-[11px] italic text-amber-200/90">
                            {bossNick}: “{atk.bossQuote}”
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Territórios Ganhos / Perdidos list */}
          {(summary.territoriesGained.length > 0 || summary.territoriesLost.length > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
                <div className="font-semibold text-emerald-400 mb-1">Conquistados na Semana</div>
                <div className="text-[#C8C3B8]">
                  {summary.territoriesGained.length > 0
                    ? summary.territoriesGained.join(', ')
                    : 'Nenhum setor conquistado'}
                </div>
              </div>
              <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3">
                <div className="font-semibold text-rose-400 mb-1">Perdidos na Semana</div>
                <div className="text-[#C8C3B8]">
                  {summary.territoriesLost.length > 0
                    ? summary.territoriesLost.join(', ')
                    : 'Nenhum setor perdido'}
                </div>
              </div>
            </div>
          )}

          {/* Alertas para a Próxima Semana */}
          <div className="space-y-2">
            <div className="text-xs font-semibold text-rose-400 flex items-center gap-1.5">
              <AlertTriangle className="w-4 h-4" />
              <span>Alertas para a Semana {summary.week}</span>
            </div>
            {summary.nextWeekAlerts.length === 0 ? (
              <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3 text-xs text-emerald-400">
                Nenhuma movimentação hostil iminente detectada nas suas fronteiras neste momento.
              </div>
            ) : (
              <div className="space-y-1.5">
                {summary.nextWeekAlerts.map((alert, i) => (
                  <div
                    key={i}
                    className="bg-rose-950/30 border border-rose-500/40 rounded-lg px-3 py-2 text-xs text-rose-200 font-medium"
                  >
                    {alert}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Objetivos Semanais & Capítulo Narrativo */}
          {(summary.unlockedChapterTitle || (summary.completedObjectives && summary.completedObjectives.length > 0)) && (
            <div className="space-y-2.5">
              {summary.unlockedChapterTitle && (
                <div className="bg-amber-500/12 border border-amber-500/40 rounded-lg px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>
                    <strong className="text-amber-300">Novo Capítulo Desbloqueado:</strong>{' '}
                    {summary.unlockedChapterTitle}
                  </span>
                </div>
              )}
              {summary.completedObjectives && summary.completedObjectives.length > 0 && (
                <div className="bg-emerald-950/30 border border-emerald-500/40 rounded-lg px-3.5 py-2.5 text-xs text-emerald-200 space-y-1">
                  <div className="font-semibold text-emerald-300 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Objetivos Semanais Concluídos</span>
                  </div>
                  <ul className="space-y-0.5 pl-5 list-disc">
                    {summary.completedObjectives.map((item, idx) => (
                      <li key={idx}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Principais Notícias */}
          {summary.headlines.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                <Newspaper className="w-4 h-4" />
                <span>Principais Manchetes</span>
              </div>
              <ul className="space-y-1.5 text-xs text-[#C8C3B8] bg-[#0E131A] border border-white/8 rounded-lg p-3">
                {summary.headlines.slice(0, 4).map((hl, idx) => (
                  <li key={idx} className="leading-snug">
                    • {hl}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Gancho da Próxima Semana */}
          {summary.nextWeekHook && (
            <div className="bg-[#0E131A] border border-amber-500/30 rounded-lg px-3.5 py-2.5 text-xs text-amber-200 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>{summary.nextWeekHook}</span>
            </div>
          )}
        </div>

        {/* Footer CTA */}
        <div className="px-4 sm:px-6 py-3.5 sm:py-4 border-t border-white/10 bg-[#0E131A] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-6 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-sm font-bold transition-colors cursor-pointer"
          >
            {state.pendingEvent ? 'Continuar para Evento da Semana' : 'Voltar ao Mapa Tático'}
          </button>
        </div>
      </div>
    </div>
  );
};

interface EventModalProps {
  state: GameDataState;
  onChoose: (choiceId: string) => void;
}

export const EventModal: React.FC<EventModalProps> = ({ state, onChoose }) => {
  const event = state.pendingEvent;
  if (!event || state.weeklySummary) return null;

  const eventFactionId = event.choices.find((c) => c.diplomacyEffect?.factionId)?.diplomacyEffect
    ?.factionId;
  const eventFactionCfg = eventFactionId ? getFactionMeta(eventFactionId) : null;
  const eventBoss = eventFactionId ? FACTION_BOSSES[eventFactionId] : null;
  const eventBossName = eventFactionId
    ? state.rivals[eventFactionId]?.bossName || eventBoss?.name
    : undefined;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="bg-[#131820] border border-amber-500/35 rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto p-4 sm:p-6 space-y-5 shadow-2xl">
        <div className="flex items-start gap-4">
          {eventFactionId && eventFactionCfg && (
            <FactionCrest
              factionId={eventFactionId}
              alt={eventBossName || eventFactionCfg.name}
              className="w-16 h-16 rounded-xl border border-amber-500/35 shrink-0"
            />
          )}
          <div className="space-y-1.5 min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-400 font-semibold">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{event.category}</span>
              <span aria-hidden="true" className="text-white/25">·</span>
              <span className="font-mono-tabular">Semana {state.week}</span>
            </div>
            <h2
              id="event-modal-title"
              className="font-display text-2xl font-bold text-[#F4F1EA]"
            >
              {event.title}
            </h2>
            <p className="text-sm text-[#C8C3B8] leading-relaxed pt-1">{event.description}</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {event.choices.map((choice) => {
            const cantAfford = choice.cashDelta < 0 && state.cash < Math.abs(choice.cashDelta);
            const cantSoldiers = choice.soldiersDelta < 0 && state.soldiers < Math.abs(choice.soldiersDelta);
            return (
              <button
                key={choice.id}
                type="button"
                disabled={cantAfford || cantSoldiers}
                onClick={() => onChoose(choice.id)}
                className="w-full text-left p-4 rounded-lg bg-[#0E131A] hover:bg-[#19212D] disabled:opacity-40 disabled:pointer-events-none border border-white/10 hover:border-amber-500/50 transition-colors cursor-pointer"
              >
                <div className="text-sm font-semibold text-[#F4F1EA]">{choice.label}</div>
                <div className="text-xs font-mono-tabular text-amber-400/90 mt-1">
                  {choice.summary}
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export interface EndMetaSummary {
  legacyEarned: number;
  newlyUnlocked: AchievementDefinition[];
  totalLegacy: number;
}

interface GameOverModalProps {
  state: GameDataState;
  endMetaSummary?: EndMetaSummary | null;
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  state,
  endMetaSummary,
  onPlayAgain,
  onReturnMenu,
}) => {
  const [copied, setCopied] = useState(false);

  if (state.phase !== 'GAME_OVER' || !state.endReason) return null;

  const isVictory = state.endReason.startsWith('victory');
  const faction = FACTIONS[state.playerFaction];
  const rank = getPlayerRank(state);
  const terrCount = getPlayerTerritories(state).length;
  const netWorth = getNetWorth(state);
  const topEpicMoment =
    state.epicMoments && state.epicMoments.length > 0
      ? [...state.epicMoments].sort((a, b) => b.impactScore - a.impactScore)[0]
      : null;
  const modeLabel =
    state.mode === 'caos'
      ? 'Modo Caos'
      : state.mode === 'desafio_diario'
      ? 'Desafio Diário'
      : 'Campanha Padrão';

  const reasonCopy: Record<NonNullable<GameDataState['endReason']>, string> = {
    victory_territories:
      'Sua facção consolidou o controle da maioria absoluta dos bairros estratégicos do Rio.',
    victory_hegemony:
      'Seu respeito nas ruas e seu poder econômico tornaram seu império intocável na cidade.',
    victory_financial:
      'Seu império financeiro dominou a lavagem de capital, reservas offshore e o crédito da cidade.',
    victory_political:
      'Com alianças estratégicas, respeito máximo e respaldo político, você controla os bastidores do Rio.',
    defeat_heat:
      'O Calor atingiu 100%. Uma megaoperação integrada cercou sua cúpula e desmantelou os pontos.',
    defeat_bankrupt:
      'Sem caixa para sustentar o bonde e pagar acordos, seus aliados abandonaram o comando.',
    defeat_wiped:
      'Você perdeu todos os seus territórios e homens disponíveis nas disputas de rua.',
  };

  const handleCopySummary = async () => {
    const shareText = [
      `REI DO SUBMUNDO — ${isVictory ? 'VITÓRIA' : 'DERROTA'} (${modeLabel})`,
      `Facção: ${faction.name} · Patente: ${rank.title}`,
      `Territórios: ${terrCount}/309 · Semanas: ${state.week} · Patrimônio: ${formatBRL(netWorth)}`,
      `Batalhas vencidas: ${state.battlesWon} · Calor final: ${state.heat}%`,
      topEpicMoment ? `Momento mais épico (Sem. ${topEpicMoment.week}): ${topEpicMoment.title}` : '',
      `Seed: ${state.seed}`,
    ]
      .filter(Boolean)
      .join('\n');

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(shareText);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-title"
    >
      <div className="bg-[#131820] border border-white/15 rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-4 sm:p-7 space-y-5 shadow-2xl">
        <div className="flex flex-wrap items-center gap-3 sm:gap-4">
          <img
            src={faction.portraitUrl}
            alt={faction.name}
            loading="lazy"
            className="w-16 h-16 rounded-xl object-cover border border-white/15 shrink-0"
          />
          <div
            className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 ${
              isVictory
                ? 'bg-amber-500/20 text-amber-400 border border-amber-500/40'
                : 'bg-rose-500/20 text-rose-400 border border-rose-500/40'
            }`}
          >
            {isVictory ? <Trophy className="w-6 h-6" /> : <Skull className="w-6 h-6" />}
          </div>
          <div className="min-w-0">
            <div
              className={`text-xs font-semibold ${
                isVictory ? 'text-amber-400' : 'text-rose-400'
              }`}
            >
              {isVictory ? 'Vitória Estratégica' : 'Fim de Império'} · {faction.name} · {modeLabel}
            </div>
            <h2 id="gameover-title" className="font-display text-2xl sm:text-3xl font-bold text-[#F4F1EA]">
              {isVictory ? 'Você é o Rei do Submundo' : 'Império Derrubado'}
            </h2>
          </div>
        </div>

        <p className="text-sm text-[#C8C3B8] leading-relaxed">
          {reasonCopy[state.endReason]}
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
            <div className="text-[11px] text-[#9BA3B0]">Semanas</div>
            <div className="font-mono-tabular text-base font-bold text-[#F4F1EA] mt-0.5">
              {state.week}
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
            <div className="text-[11px] text-[#9BA3B0]">Territórios</div>
            <div className="font-mono-tabular text-base font-bold text-amber-400 mt-0.5">
              {terrCount}/309
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
            <div className="text-[11px] text-[#9BA3B0]">Patrimônio</div>
            <div className="font-mono-tabular text-base font-bold text-emerald-400 mt-0.5">
              {formatBRL(netWorth)}
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3">
            <div className="text-[11px] text-[#9BA3B0]">Batalhas</div>
            <div className="font-mono-tabular text-base font-bold text-sky-400 mt-0.5">
              {state.battlesWon}
            </div>
          </div>
        </div>

        {/* Lazy Campaign Timeline Chart */}
        <Suspense
          fallback={
            <div className="h-36 bg-[#0E131A] border border-white/6 rounded-lg flex items-center justify-center text-xs text-[#9BA3B0]">
              Carregando gráfico da campanha...
            </div>
          }
        >
          <LazyGameOverChart history={state.weeklyHistory} />
        </Suspense>

        {/* Momento mais épico & Legado */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="bg-[#0E131A] border border-amber-500/25 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Momento Mais Épico</span>
            </div>
            {topEpicMoment ? (
              <>
                <div className="text-xs font-bold text-[#F4F1EA]">
                  Sem. {topEpicMoment.week} · {topEpicMoment.title}
                </div>
                <div className="text-[11px] text-[#C8C3B8] leading-snug">
                  {topEpicMoment.detail}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#9BA3B8]">
                Patente {rank.title} · {state.battlesWon} batalhas vencidas na pista.
              </div>
            )}
          </div>

          <div className="bg-[#0E131A] border border-emerald-500/25 rounded-lg p-3.5 space-y-1">
            <div className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5" />
              <span>Recompensa de Legado</span>
            </div>
            {endMetaSummary ? (
              <>
                <div className="font-mono-tabular text-sm font-bold text-emerald-300">
                  +{endMetaSummary.legacyEarned} pts Legado (Total: {endMetaSummary.totalLegacy})
                </div>
                <div className="text-[11px] text-[#C8C3B8]">
                  {endMetaSummary.newlyUnlocked.length > 0
                    ? `Conquistas: ${endMetaSummary.newlyUnlocked.map((a) => a.title).join(', ')}`
                    : 'Use pontos de Legado no menu inicial para vantagens permanentes.'}
                </div>
              </>
            ) : (
              <div className="text-xs text-[#9BA3B0]">Campanha registrada no histórico local.</div>
            )}
          </div>
        </div>

        <div className="text-xs text-[#9BA3B0] font-mono-tabular flex flex-wrap items-center justify-between gap-2">
          <span>
            Patente: {rank.title} · Receita bruta: {formatBRL(state.totalCashEarned)}
          </span>
          <span className="text-amber-300/90">Seed: {state.seed}</span>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleCopySummary}
            className="py-3 px-4 rounded-lg bg-[#1C2430] hover:bg-[#242E3D] border border-white/10 text-amber-300 text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            <span>{copied ? 'Resumo Copiado!' : 'Copiar Resumo'}</span>
          </button>
          <button
            type="button"
            onClick={onPlayAgain}
            className="flex-1 py-3 px-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-[#0B0E12] text-sm font-bold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Jogar Novamente
          </button>
          <button
            type="button"
            onClick={onReturnMenu}
            className="flex-1 py-3 px-4 rounded-lg bg-[#1C2430] hover:bg-[#242E3D] border border-white/10 text-[#F4F1EA] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
          >
            <Home className="w-4 h-4" />
            Menu Inicial
          </button>
        </div>
      </div>
    </div>
  );
};
