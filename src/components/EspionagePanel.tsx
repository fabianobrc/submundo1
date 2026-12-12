import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  DollarSign,
  Users,
  Crosshair,
  Flame,
  HeartPulse,
  Swords,
  AlertOctagon,
  MapPin,
  Radar,
  ShieldAlert,
  Target,
} from 'lucide-react';
import { FACTION_BOSSES } from '../data/bosses';
import {
  ALL_FACTION_IDS,
  MAJOR_FACTION_IDS,
  MINOR_FACTION_IDS,
  getFactionMeta,
} from '../data/gameData';
import { FactionId, GameDataState, ThreatRiskLevel } from '../types/game';
import {
  formatBRL,
  getAbsorbMinorChance,
  getAbsorbMinorCost,
  getBossAppeaseCost,
  getRivalCurrentRisk,
  getRivalEstimatedPower,
  getSpyAllCost,
  getSpyRivalCost,
  getVengeanceLabel,
  predictBossNextTarget,
} from '../utils/gameEngine';
import { FactionCrest } from './FactionCrest';

interface EspionagePanelProps {
  state: GameDataState;
  onSpyRival: (rivalId: FactionId) => void;
  onSpyAll: () => void;
  onRivalAction: (
    rivalId: FactionId,
    action: 'pacto' | 'acalmar' | 'sabotar' | 'guerra' | 'financiar' | 'absorver'
  ) => void;
  onInspectTerritoryOnMap: (territoryId: string) => void;
}

function getMoraleLabel(morale: number): { label: string; colorClass: string } {
  if (morale >= 75) return { label: 'Alta', colorClass: 'text-emerald-400' };
  if (morale >= 45) return { label: 'Estável', colorClass: 'text-amber-400' };
  return { label: 'Abalada', colorClass: 'text-rose-400' };
}

export const EspionagePanel: React.FC<EspionagePanelProps> = ({
  state,
  onSpyRival,
  onSpyAll,
  onRivalAction,
  onInspectTerritoryOnMap,
}) => {
  const [tierFilter, setTierFilter] = useState<'todas' | 'grandes' | 'menores'>('todas');

  const activeRivalIds = ALL_FACTION_IDS.filter(
    (id) => id !== state.playerFaction && !state.rivals[id]?.eliminated
  );
  const unspiedIds = activeRivalIds.filter(
    (id) => (state.rivals[id]?.spiedUntilWeek || 0) < state.week
  );
  const scanAllCost = getSpyAllCost(state);
  const noActions = state.actionsRemaining <= 0;

  const groups: Array<{ title: string; ids: FactionId[] }> = [];
  if (tierFilter === 'todas' || tierFilter === 'grandes') {
    groups.push({
      title: 'Grandes Facções Rivais',
      ids: MAJOR_FACTION_IDS.filter((id) => id !== state.playerFaction),
    });
  }
  if (tierFilter === 'todas' || tierFilter === 'menores') {
    groups.push({
      title: 'Facções Menores da Cidade (10)',
      ids: [...MINOR_FACTION_IDS],
    });
  }

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
              <Radar className="w-3.5 h-3.5" />
              <span>Inteligência & Reconhecimento · 14 Facções Rivais</span>
            </div>
            <h2 className="font-display text-2xl font-bold text-[#F4F1EA] mt-0.5">
              Painel de Espionagem Avançada
            </h2>
            <p className="text-xs text-[#9BA3B0] mt-1 max-w-2xl">
              Infiltre informantes nas grandes cúpulas e facções menores para revelar caixa exato,
              estoques, atributos do chefe, intenção semanal e próximo alvo antes de agir.
            </p>
          </div>

          {unspiedIds.length > 0 && (
            <button
              type="button"
              disabled={state.cash < scanAllCost}
              onClick={onSpyAll}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Eye className="w-4 h-4" />
              <span>Espionar Todas ({formatBRL(scanAllCost)})</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-1 bg-[#0B0E12] rounded-lg border border-white/8 w-fit">
          {(
            [
              ['todas', `Todas (${activeRivalIds.length} ativas)`],
              ['grandes', 'Grandes Facções (4)'],
              ['menores', 'Facções Menores (10)'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTierFilter(key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                tierFilter === key
                  ? 'bg-amber-500 text-[#0B0E12]'
                  : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {groups.map((group) => (
        <div key={group.title} className="space-y-3">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-amber-400/90 px-1">
            {group.title}
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {group.ids.map((fId) => {
              const cfg = getFactionMeta(fId);
              const boss = FACTION_BOSSES[fId];
              const rival = state.rivals[fId];
              if (!rival) return null;

              const rivalTerrs = state.territories.filter((t) => t.owner === fId);
              const isEliminated = rival.eliminated || rivalTerrs.length === 0;
              const bossName = rival.bossName || boss.name;
              const bossNick = rival.bossNickname || boss.nickname;
              const isSpied = rival.spiedUntilWeek >= state.week;
              const spyCost = getSpyRivalCost(fId);
              const moraleInfo = getMoraleLabel(rival.morale);
              const weakestTerritory =
                rivalTerrs.length > 0
                  ? [...rivalTerrs].sort((a, b) => a.defense - b.defense)[0]
                  : null;
              const probableTarget = isSpied && !isEliminated ? predictBossNextTarget(state, fId) : null;
              const appeaseCost = getBossAppeaseCost(state, fId);
              const absorbCost = cfg.tier === 'minor' ? getAbsorbMinorCost(state, fId) : 0;
              const absorbChance = cfg.tier === 'minor' ? getAbsorbMinorChance(state, fId) : 0;
              const vengeanceLevel = getVengeanceLabel(rival.memory?.vengeance ?? 0);
              const attrs = rival.attributes || boss.baseAttributes;

              const totalCombatPower = !isEliminated ? getRivalEstimatedPower(state, fId) : 0;
              const riskInfo = !isEliminated ? getRivalCurrentRisk(state, fId) : { risk: 'Baixo' as ThreatRiskLevel };
              const riskColorMap: Record<ThreatRiskLevel, string> = {
                Baixo: 'text-emerald-400',
                Médio: 'text-amber-400',
                Alto: 'text-orange-400',
                Crítico: 'text-rose-400',
              };

              return (
                <div
                  key={fId}
                  className={`bg-[#131820] border rounded-xl p-5 flex flex-col justify-between gap-4 ${
                    isEliminated
                      ? 'border-white/5 opacity-60'
                      : riskInfo.activeThreat
                      ? 'border-rose-500/45'
                      : 'border-white/10'
                  }`}
                >
                  {/* Faction & Boss Identity */}
                  <div className="flex flex-wrap sm:flex-nowrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <FactionCrest
                        factionId={fId}
                        alt={`${bossName} (${cfg.name})`}
                        className="w-16 h-16 rounded-lg border border-white/15 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: cfg.accentHex }}
                          />
                          <h3 className="font-display text-lg font-bold text-[#F4F1EA] truncate">
                            {bossName} ({bossNick})
                          </h3>
                        </div>
                        <div className="text-[11px] font-medium text-amber-300/90 truncate">
                          {cfg.name} · {cfg.tier === 'minor' ? 'Facção Menor' : 'Grande Facção'} ·{' '}
                          {boss.personality}
                          {rival.bossStatus === 'Sucessor' ? ' · Sucessor' : ''}
                        </div>
                        <div className="text-xs text-[#9BA3B0] font-mono-tabular mt-0.5">
                          {rivalTerrs.length} territórios · Relação: {rival.relation} · Confiança{' '}
                          {rival.memory?.trust ?? 50}% · Vingança {vengeanceLevel}
                          {rival.weakenedWeeks > 0 ? ' · Abalada' : ''}
                          {(rival.scandalWeeks ?? 0) > 0 ? ' · Escândalo' : ''}
                          {rival.memory?.protectionPactWith === state.playerFaction ? ' · Protegida' : ''}
                        </div>
                        <div className="text-[11px] text-[#C8C3B8] mt-0.5">
                          Última ação: {rival.lastActionOnPlayer}
                        </div>
                        {rival.lastQuote && (
                          <div className="text-[11px] italic text-[#9BA3B0] mt-0.5 line-clamp-2">
                            “{rival.lastQuote}”
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="text-right shrink-0 space-y-1">
                      {isEliminated ? (
                        <span className="text-[11px] font-semibold text-rose-300">
                          {rival.absorbedBy
                            ? `Absorvida por ${getFactionMeta(rival.absorbedBy).name}`
                            : 'Eliminada'}
                        </span>
                      ) : (
                        <>
                          {isSpied ? (
                            <span className="text-[11px] font-semibold text-emerald-400 flex items-center justify-end gap-1">
                              <Eye className="w-3.5 h-3.5" />
                              Escuta até Sem. {rival.spiedUntilWeek}
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-[#9BA3B0] flex items-center justify-end gap-1">
                              <EyeOff className="w-3.5 h-3.5" />
                              Sem escuta
                            </span>
                          )}
                          <div className={`font-mono-tabular text-[11px] font-semibold ${riskColorMap[riskInfo.risk]}`}>
                            Risco: {riskInfo.risk}
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {!isEliminated && (
                    <>
                      {isSpied ? (
                        <>
                          {/* Exact Revealed Intelligence */}
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-[#9BA3B0]">
                                <DollarSign className="w-3 h-3 text-emerald-400" />
                                <span>Caixa Exato</span>
                              </div>
                              <div className="font-mono-tabular text-sm font-bold text-emerald-400 mt-0.5">
                                {formatBRL(rival.cash)}
                              </div>
                            </div>

                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-[#9BA3B0]">
                                <Users className="w-3 h-3 text-sky-400" />
                                <span>Soldados</span>
                              </div>
                              <div className="font-mono-tabular text-sm font-bold text-[#F4F1EA] mt-0.5">
                                {rival.soldiers} homens
                              </div>
                            </div>

                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-[#9BA3B0]">
                                <Crosshair className="w-3 h-3 text-amber-400" />
                                <span>Poder Bélico</span>
                              </div>
                              <div className="font-mono-tabular text-sm font-bold text-amber-400 mt-0.5">
                                {totalCombatPower} pts
                              </div>
                            </div>

                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-[#9BA3B0]">
                                <HeartPulse className={`w-3 h-3 ${moraleInfo.colorClass}`} />
                                <span>Moral</span>
                              </div>
                              <div className={`font-mono-tabular text-sm font-bold mt-0.5 ${moraleInfo.colorClass}`}>
                                {rival.morale}/100 · {moraleInfo.label}
                              </div>
                            </div>

                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="flex items-center gap-1 text-[11px] text-[#9BA3B0]">
                                <Flame className="w-3 h-3 text-rose-400" />
                                <span>Calor Rival</span>
                              </div>
                              <div className="font-mono-tabular text-sm font-bold text-rose-400 mt-0.5">
                                {rival.heat}%
                              </div>
                            </div>

                            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5">
                              <div className="text-[11px] text-[#9BA3B0]">Arsenal</div>
                              <div className="font-mono-tabular text-xs font-semibold text-[#F4F1EA] mt-1">
                                {rival.weapons.pistolas}P · {rival.weapons.fuzis}F · {rival.weapons.blindados}B
                              </div>
                            </div>
                          </div>

                          {/* Exact Drug Stock */}
                          <div className="bg-[#0E131A] border border-white/6 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <span className="text-[#9BA3B0]">Estoque de Drogas:</span>
                            <span className="font-mono-tabular font-semibold text-[#F4F1EA]">
                              Maconha {rival.drugStock.maconha}kg · Cocaína {rival.drugStock.cocaina}kg · Crack{' '}
                              {rival.drugStock.crack}kg
                            </span>
                          </div>

                          {/* Boss Psychological Profile, Attributes, Memory & Weekly Decision */}
                          <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 space-y-2 text-[11px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-amber-400 flex items-center gap-1">
                                <ShieldAlert className="w-3.5 h-3.5" />
                                Dossiê Psicológico · {bossNick}
                              </span>
                              {rival.intendedActionSummary && (
                                <span className="font-mono-tabular text-sky-300">
                                  Intenção: {rival.intendedActionSummary}
                                </span>
                              )}
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono-tabular text-[10px] text-[#C8C3B8] bg-[#141A23] rounded p-2">
                              <span>Agress.: {attrs.aggressiveness}</span>
                              <span>Ganância: {attrs.greed}</span>
                              <span>Lealdade: {attrs.loyalty}</span>
                              <span>Traição: {attrs.betrayalTendency}</span>
                            </div>
                            <div className="text-[#C8C3B8]">
                              <strong className="text-[#F4F1EA]">Objetivo:</strong> {boss.personalGoal}
                            </div>
                            <div className="text-rose-300/95">
                              <strong className="text-rose-200">Ponto Fraco:</strong> {boss.weakPoint}
                            </div>
                            <div className="text-emerald-300/90">
                              <strong className="text-emerald-200">Como Explorar:</strong>{' '}
                              {boss.weakPointExploitTip}
                            </div>
                            <div className="pt-1.5 border-t border-white/6 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tabular text-[#9BA3B0]">
                              <span>Áreas perdidas p/ você: {rival.memory?.territoriesLostToPlayer ?? 0}</span>
                              <span>Batalhas V/D: {rival.memory?.battlesWonVsPlayer ?? 0}/{rival.memory?.battlesLostVsPlayer ?? 0}</span>
                              <span>Quebras de pacto: {rival.memory?.alliancesBrokenByPlayer ?? 0}</span>
                              <span>Vingança: {rival.memory?.vengeance ?? 0}/100</span>
                            </div>
                          </div>

                          {/* Weakest Territory & Predicted Target Spotlights */}
                          <div className="space-y-2">
                            {probableTarget && (
                              <div className="bg-[#0E131A] border border-rose-500/35 rounded-lg p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-[11px] text-rose-400 font-semibold flex items-center gap-1">
                                    <Target className="w-3 h-3" />
                                    Próximo Alvo Provável do Chefe
                                  </div>
                                  <div className="text-xs font-bold text-[#F4F1EA] truncate">
                                    {probableTarget.name} ({probableTarget.zone}) · Sua Def{' '}
                                    {probableTarget.defense + (probableTarget.hasStructure ? 3 : 0)}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onInspectTerritoryOnMap(probableTarget.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-[11px] font-semibold text-rose-200 shrink-0 cursor-pointer"
                                >
                                  <MapPin className="w-3 h-3" />
                                  Ver no Mapa
                                </button>
                              </div>
                            )}

                            {weakestTerritory && (
                              <div className="bg-[#0E131A] border border-amber-500/25 rounded-lg p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <div className="text-[11px] text-amber-400 font-semibold">
                                    Ponto Mais Vulnerável do Rival
                                  </div>
                                  <div className="text-xs font-bold text-[#F4F1EA] truncate">
                                    {weakestTerritory.name} ({weakestTerritory.zone}) · Def{' '}
                                    {weakestTerritory.defense}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onInspectTerritoryOnMap(weakestTerritory.id)}
                                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-[11px] font-semibold text-amber-300 shrink-0 cursor-pointer"
                                >
                                  <MapPin className="w-3 h-3" />
                                  Ver no Mapa
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Tactical Actions Before/After War */}
                          <div className="space-y-2 pt-1">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                              <button
                                type="button"
                                disabled={state.cash < appeaseCost}
                                onClick={() => onRivalAction(fId, 'acalmar')}
                                className="py-2 px-2 rounded-lg bg-[#1A222E] hover:bg-[#232E3E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-sky-300 flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <span>Apaziguar ({formatBRL(appeaseCost)})</span>
                              </button>

                              <button
                                type="button"
                                disabled={noActions || state.cash < 3000}
                                onClick={() => onRivalAction(fId, 'sabotar')}
                                className="py-2 px-2 rounded-lg bg-[#1A222E] hover:bg-[#232E3E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-amber-300 flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <AlertOctagon className="w-3.5 h-3.5" />
                                <span>Sabotar (3k)</span>
                              </button>

                              <button
                                type="button"
                                disabled={noActions || rival.relation === 'Hostil'}
                                onClick={() => onRivalAction(fId, 'guerra')}
                                className="py-2 px-2 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Swords className="w-3.5 h-3.5" />
                                <span>
                                  {rival.relation === 'Hostil' ? 'Em Guerra' : 'Declarar Guerra'}
                                </span>
                              </button>
                            </div>

                            {cfg.tier === 'minor' && (
                              <div className="grid grid-cols-2 gap-2">
                                <button
                                  type="button"
                                  disabled={noActions || state.cash < 2500}
                                  onClick={() => onRivalAction(fId, 'financiar')}
                                  className="py-2 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/35 text-xs font-semibold text-sky-200 cursor-pointer"
                                >
                                  Financiar (R$ 2.500)
                                </button>
                                <button
                                  type="button"
                                  disabled={noActions || state.cash < absorbCost}
                                  onClick={() => onRivalAction(fId, 'absorver')}
                                  className="py-2 px-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/35 text-xs font-semibold text-amber-200 cursor-pointer"
                                >
                                  Absorver ({formatBRL(absorbCost)} · {absorbChance}%)
                                </button>
                              </div>
                            )}
                          </div>
                        </>
                      ) : (
                        /* Hidden Intel State */
                        <div className="bg-[#0E131A] border border-white/6 rounded-lg p-4 space-y-3">
                          <div className="grid grid-cols-3 gap-2 text-center font-mono-tabular text-xs text-[#6B7280]">
                            <div>
                              <div>Caixa</div>
                              <div className="text-sm font-bold text-[#9BA3B0]">R$ ???</div>
                            </div>
                            <div>
                              <div>Soldados / Armas</div>
                              <div className="text-sm font-bold text-[#9BA3B0]">??? pts</div>
                            </div>
                            <div>
                              <div>Moral & Intenção</div>
                              <div className="text-sm font-bold text-[#9BA3B0]">Sigiloso</div>
                            </div>
                          </div>

                          <button
                            type="button"
                            disabled={state.cash < spyCost}
                            onClick={() => onSpyRival(fId)}
                            className="w-full py-2.5 px-4 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/40 text-xs font-semibold text-amber-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                            <span>
                              Infiltrar Espião por 6 Semanas ({formatBRL(spyCost)} · 0 ações)
                            </span>
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
};
