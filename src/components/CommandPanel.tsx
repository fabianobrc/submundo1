import React, { useState } from 'react';
import {
  Shield,
  Package,
  Building2,
  Skull,
  ScrollText,
  UserPlus,
  Zap,
  Scale,
  Handshake,
  Swords,
  AlertOctagon,
  Globe,
  TrendingDown,
  Sparkles,
  Lock,
  TrendingUp,
} from 'lucide-react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { FACTION_BOSSES } from '../data/bosses';
import {
  ALL_FACTION_IDS,
  ASSASSINATION_CONTRACTS,
  FACTIONS,
  INTERNATIONAL_DEALS,
  MAJOR_FACTION_IDS,
  MINOR_FACTION_IDS,
  SECTOR_STAFF_ORDER,
  SECTOR_STAFF_ROLES,
  UPGRADE_ITEMS,
  WEAPON_ITEMS,
  getFactionMeta,
  isMajorFaction,
} from '../data/gameData';
import {
  ActiveTab,
  DrugType,
  FactionId,
  GameDataState,
  SectorStaffRole,
  ThreatRiskLevel,
} from '../types/game';
import {
  evaluateThreatRisk,
  formatBRL,
  getAbsorbMinorChance,
  getAbsorbMinorCost,
  getArsenalPower,
  getBossAppeaseCost,
  getBossPactOffer,
  getBribeCost,
  getPlayerRank,
  getPlayerTerritories,
  getRivalCurrentRisk,
  getRivalEstimatedPower,
  getSoldierUnitCost,
  getTotalWeaponsCount,
  getVengeanceLabel,
  getWeeklyProjection,
  getWholesaleUnitPrice,
} from '../utils/gameEngine';
import { FactionCrest } from './FactionCrest';

interface CommandPanelProps {
  state: GameDataState;
  onChangeTab: (tab: ActiveTab) => void;
  onRecruit: (qty: number) => void;
  onRecruitSectorStaff: (territoryId: string, role: SectorStaffRole) => void;
  onBuyWeapon: (weaponId: string, qty: number) => void;
  onSpecialOp: () => void;
  onBribe: () => void;
  onBuyDrug: (drug: DrugType, kg: number) => void;
  onNegotiateDrugs: () => void;
  onInternationalDeal: (dealId: string) => void;
  onUpgradeProstitution: () => void;
  onBuyUpgrade: (upgradeId: string) => void;
  onOrderAssassination: (contractId: string, targetFactionId?: FactionId) => void;
  onRivalAction: (
    rivalId: FactionId,
    action: 'pacto' | 'acalmar' | 'sabotar' | 'guerra' | 'financiar' | 'absorver'
  ) => void;
  onOpenFinanceView: () => void;
}

const TABS: Array<{ id: ActiveTab; label: string; icon: React.FC<{ className?: string }> }> = [
  { id: 'exercito', label: 'Armas', icon: Shield },
  { id: 'drogas', label: 'Drogas', icon: Package },
  { id: 'mercado', label: 'Negócios', icon: Building2 },
  { id: 'rivais', label: 'Contratos', icon: Skull },
  { id: 'cronicas', label: 'Crônicas', icon: ScrollText },
];

export const CommandPanel: React.FC<CommandPanelProps> = ({
  state,
  onChangeTab,
  onRecruit,
  onRecruitSectorStaff,
  onBuyWeapon,
  onSpecialOp,
  onBribe,
  onBuyDrug,
  onNegotiateDrugs,
  onInternationalDeal,
  onUpgradeProstitution,
  onBuyUpgrade,
  onOrderAssassination,
  onRivalAction,
  onOpenFinanceView,
}) => {
  const [assassinationTargetFaction, setAssassinationTargetFaction] = useState<FactionId>(() =>
    state.playerFaction === 'trafico' ? 'milicia' : 'trafico'
  );
  const [manualStaffTerritoryId, setManualStaffTerritoryId] = useState<string>('');
  const [customRecruitQty, setCustomRecruitQty] = useState<string>('50');

  const faction = FACTIONS[state.playerFaction];
  const rank = getPlayerRank(state);
  const proj = getWeeklyProjection(state);
  const playerTerritories = getPlayerTerritories(state);
  const ownedTerrsCount = playerTerritories.length;
  const arsenalPower = getArsenalPower(state);
  const totalWeapons = getTotalWeaponsCount(state);
  const recruitUnitCost = getSoldierUnitCost(state.playerFaction);
  const maxAffordableSoldiers = Math.floor(state.cash / recruitUnitCost);
  const parsedCustomQty = Math.max(0, Math.floor(Number(customRecruitQty) || 0));
  const customRecruitCost = parsedCustomQty * recruitUnitCost;
  const bribeCost = getBribeCost(state);
  const noActions = state.actionsRemaining <= 0;
  const prostNextCost = 5500 * (state.prostitutionNetworkLevel + 1);

  const selectedOwnedTerritory = playerTerritories.find((t) => t.id === state.selectedTerritoryId);
  const targetStaffTerritory =
    selectedOwnedTerritory ||
    playerTerritories.find((t) => t.id === manualStaffTerritoryId) ||
    playerTerritories[0] ||
    null;

  return (
    <aside data-tour-id="command-panel" className="bg-[#131820] border border-white/10 rounded-xl flex flex-col overflow-hidden">
      {/* 5-Tab Clear Navigation */}
      <div className="p-2 border-b border-white/8 bg-[#0E131A] grid grid-cols-5 gap-1">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = state.activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeTab(tab.id)}
              className={`flex flex-col sm:flex-row items-center justify-center gap-1 py-2 px-1.5 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#1D2532] text-amber-400 border border-white/10'
                  : 'text-[#9BA3B0] hover:text-[#F4F1EA]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab Body */}
      <div className="p-4 sm:p-5 flex-1 space-y-5 lg:overflow-y-auto lg:max-h-[760px]">
        {(state.pendingThreats || []).length > 0 && (
          <div className="bg-rose-950/35 border border-rose-500/45 rounded-lg p-3 space-y-2">
            {state.pendingThreats.map((th) => {
              const ev = evaluateThreatRisk(state, th);
              const boss = FACTION_BOSSES[th.attackerFactionId];
              const meta = getFactionMeta(th.attackerFactionId);
              const rivalObj = state.rivals[th.attackerFactionId];
              const bossNick = rivalObj?.bossNickname || boss.nickname;
              return (
                <div key={th.id} className="text-[11px] leading-snug text-rose-200 space-y-0.5">
                  <div className="font-semibold">
                    ⚠️ A {meta.name} ({bossNick}) está mobilizando soldados perto de {ev.targetName}.
                  </div>
                  {th.bossQuote && (
                    <div className="italic text-rose-100/85">“{th.bossQuote}”</div>
                  )}
                  <div className="text-[#D4CFC4] font-mono-tabular">
                    Risco: <strong>{ev.riskLevel}</strong> ({ev.winProb}% queda) · Reforce ou negocie.
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {state.activeTab === 'exercito' && (
          <>
            {/* Faction & Rank Header */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-white/8">
              <img
                src={faction.portraitUrl}
                alt={faction.name}
                loading="lazy"
                className="w-16 h-16 rounded-lg object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-medium" style={{ color: faction.badgeTextHex }}>
                  {faction.subtitle}
                </div>
                <div className="font-display text-lg font-bold text-[#F4F1EA] truncate">
                  {rank.title}
                </div>
                <div className="text-xs text-[#9BA3B0]">
                  Próxima patente: {rank.nextThreshold}
                </div>
              </div>
            </div>

            {/* Recrutar Soldados (0 Ações) */}
            <div className="bg-[#0E131A] border border-sky-500/25 rounded-lg p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-sm font-semibold text-[#F4F1EA] flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-sky-400" />
                  <span>Recrutar Soldados</span>
                </div>
                <span className="font-mono-tabular text-xs text-sky-300">
                  {state.soldiers} soldados · <span className="text-amber-300">{totalWeapons} armas</span>
                </span>
              </div>
              <p className="text-xs text-[#9BA3B0]">
                Recrutamento imediato sem gastar ações da semana ({formatBRL(recruitUnitCost)} por
                soldado).
              </p>
              <div className="grid grid-cols-3 gap-2">
                {[5, 10, 25, 50, 100].map((qty) => {
                  const cost = qty * recruitUnitCost;
                  return (
                    <button
                      key={qty}
                      type="button"
                      disabled={state.cash < cost}
                      onClick={() => onRecruit(qty)}
                      className="py-2 px-2 rounded-lg bg-[#171F2B] hover:bg-[#202A3A] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer text-center"
                    >
                      <div>+{qty}</div>
                      <div className="font-mono-tabular text-[11px] text-amber-400">
                        {formatBRL(cost)}
                      </div>
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={maxAffordableSoldiers <= 0}
                  onClick={() => onRecruit(maxAffordableSoldiers)}
                  className="py-2 px-2 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 disabled:pointer-events-none border border-sky-500/40 text-xs font-semibold text-sky-200 transition-colors cursor-pointer text-center"
                >
                  <div>Máx (+{maxAffordableSoldiers})</div>
                  <div className="font-mono-tabular text-[11px] text-amber-300">
                    {formatBRL(maxAffordableSoldiers * recruitUnitCost)}
                  </div>
                </button>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={customRecruitQty}
                  onChange={(e) => setCustomRecruitQty(e.target.value)}
                  aria-label="Quantidade personalizada de soldados"
                  className="w-24 px-2.5 py-1.5 rounded-lg bg-[#141A24] border border-white/10 text-xs font-mono-tabular text-[#F4F1EA] focus:outline-none focus:border-sky-400"
                />
                <button
                  type="button"
                  disabled={parsedCustomQty <= 0 || state.cash < customRecruitCost}
                  onClick={() => onRecruit(parsedCustomQty)}
                  className="flex-1 py-1.5 px-3 rounded-lg bg-sky-500 hover:bg-sky-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-xs font-bold transition-colors whitespace-nowrap cursor-pointer"
                >
                  Recrutar +{parsedCustomQty} ({formatBRL(customRecruitCost)})
                </button>
              </div>
            </div>

            {/* Recrutar Especialistas por Setor (0 Ações) */}
            {targetStaffTerritory && (
              <div className="bg-[#0E131A] border border-emerald-500/25 rounded-lg p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-sm font-semibold text-[#F4F1EA]">
                    Especialistas do Setor
                  </div>
                  <select
                    value={targetStaffTerritory.id}
                    onChange={(e) => setManualStaffTerritoryId(e.target.value)}
                    aria-label="Escolher setor para recrutar especialista"
                    className="bg-[#161D27] border border-white/10 rounded px-2 py-1 text-xs text-amber-300 max-w-[175px]"
                  >
                    {playerTerritories.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[11px] text-[#9BA3B0]">
                  Cada especialista atua diretamente no setor escolhido a partir do recrutamento (0 ações).
                </p>

                <div className="space-y-2">
                  {SECTOR_STAFF_ORDER.map((role) => {
                    const cfg = SECTOR_STAFF_ROLES[role];
                    const count = targetStaffTerritory.staff?.[role] || 0;
                    const maxed = count >= cfg.maxPerSector;
                    const canHire = !maxed && state.cash >= cfg.cost;
                    return (
                      <div
                        key={role}
                        className="bg-[#141A24] border border-white/8 rounded-lg p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-xs font-bold text-[#F4F1EA]">
                            {cfg.name}{' '}
                            <span className="font-mono-tabular text-[11px] text-amber-400">
                              ({count}/{cfg.maxPerSector})
                            </span>
                          </div>
                          <button
                            type="button"
                            disabled={!canHire}
                            onClick={() => onRecruitSectorStaff(targetStaffTerritory.id, role)}
                            className="px-2.5 py-1 rounded bg-sky-500 hover:bg-sky-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-[11px] font-bold whitespace-nowrap cursor-pointer"
                          >
                            {maxed ? 'Lotado' : formatBRL(cfg.cost)}
                          </button>
                        </div>
                        <div className="text-[11px] text-emerald-300 leading-snug">
                          {cfg.influenceDetail}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Comprar Armas (0 Ações) */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  Arsenal & Compra de Armas
                </h3>
                <span className="font-mono-tabular text-xs text-amber-400">
                  {totalWeapons} armas · +{arsenalPower} pts
                </span>
              </div>
              <p className="text-xs text-[#9BA3B0]">
                Armas equipam automaticamente os soldados enviados nos ataques (0 ações).
              </p>

              <div className="space-y-2">
                {WEAPON_ITEMS.map((w) => {
                  const owned = state.weapons[w.id] || 0;
                  return (
                    <div
                      key={w.id}
                      className="bg-[#0E131A] border border-white/8 rounded-lg p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#F4F1EA]">{w.name}</div>
                          <div className="text-[11px] text-[#9BA3B0] mt-0.5">{w.description}</div>
                        </div>
                        <span className="font-mono-tabular text-xs font-semibold text-amber-400 shrink-0">
                          Est.: {owned}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="font-mono-tabular text-[11px] text-emerald-400">
                          +{w.powerPerUnit} Poder/un.
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={state.cash < w.cost}
                            onClick={() => onBuyWeapon(w.id, 1)}
                            className="px-2.5 py-1 rounded bg-[#1A2330] hover:bg-[#243042] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
                          >
                            +1 ({formatBRL(w.cost)})
                          </button>
                          <button
                            type="button"
                            disabled={state.cash < w.cost * 5}
                            onClick={() => onBuyWeapon(w.id, 5)}
                            className="px-2.5 py-1 rounded bg-[#1A2330] hover:bg-[#243042] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-[11px] font-semibold text-amber-300 cursor-pointer"
                          >
                            +5 ({formatBRL(w.cost * 5)})
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Projeção Semanal & Ações Rápidas */}
            <div className="bg-[#0E131A] border border-white/6 rounded-lg p-4 space-y-2">
              <div className="text-xs font-semibold text-[#F4F1EA]">
                Balanço da Semana {state.week}
              </div>
              <div className="space-y-1 text-xs font-mono-tabular">
                <div className="flex justify-between text-[#C8C3B8]">
                  <span>Territórios Base</span>
                  <span className="text-emerald-400">+{formatBRL(proj.territoryIncome)}</span>
                </div>
                <div className="flex justify-between text-[#C8C3B8]">
                  <span>Negócios nas Áreas</span>
                  <span className="text-emerald-400">+{formatBRL(proj.businessesIncome)}</span>
                </div>
                <div className="flex justify-between text-[#C8C3B8]">
                  <span>Fachadas & Rede Noturna</span>
                  <span className="text-emerald-400">
                    +{formatBRL(proj.fachadaIncome + proj.prostitutionBonus)}
                  </span>
                </div>
                <div className="flex justify-between text-[#C8C3B8]">
                  <span>
                    Folha Bonde{proj.staffUpkeep > 0 ? ` & Equipe (${formatBRL(proj.staffUpkeep)})` : ''}
                  </span>
                  <span className="text-rose-400">-{formatBRL(proj.upkeepCost)}</span>
                </div>
                <div className="pt-1 border-t border-white/8 flex justify-between font-semibold text-[#F4F1EA]">
                  <span>Saldo Líquido</span>
                  <span className={proj.netIncome >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                    {proj.netIncome >= 0 ? '+' : ''}
                    {formatBRL(proj.netIncome)}
                  </span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                disabled={noActions || state.cash < faction.specialOpCost}
                onClick={onSpecialOp}
                className="w-full py-2.5 px-3 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 disabled:pointer-events-none border border-amber-500/35 text-amber-300 text-xs font-semibold flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Zap className="w-3.5 h-3.5" />
                  {faction.specialOpTitle} (1 ação)
                </span>
                <span className="font-mono-tabular">{formatBRL(faction.specialOpCost)}</span>
              </button>

              <button
                type="button"
                disabled={noActions || state.cash < bribeCost || state.heat <= 0}
                onClick={onBribe}
                className="w-full py-2.5 px-3 rounded-lg bg-[#171F2B] hover:bg-[#202A3A] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5 text-emerald-400" />
                  Pagar Arrego (-18% Calor · 1 ação)
                </span>
                <span className="font-mono-tabular text-emerald-400">{formatBRL(bribeCost)}</span>
              </button>
            </div>
          </>
        )}

        {state.activeTab === 'drogas' && (
          <>
            {/* Estoque & Consumo */}
            <div className="bg-[#0E131A] border border-white/8 rounded-lg p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  Estoque & Demanda das Bocas
                </h3>
                <button
                  type="button"
                  disabled={noActions || state.cash < 900}
                  onClick={onNegotiateDrugs}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/40 text-[11px] font-semibold text-amber-300 cursor-pointer"
                >
                  <TrendingDown className="w-3 h-3" />
                  Barganhar Preço (-22% · R$ 900)
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(['maconha', 'cocaina', 'crack'] as DrugType[]).map((dKey) => {
                  const labels: Record<DrugType, string> = {
                    maconha: 'Maconha',
                    cocaina: 'Cocaína',
                    crack: 'Crack',
                  };
                  return (
                    <div
                      key={dKey}
                      className="bg-[#141A23] border border-white/6 rounded-lg p-2.5 text-center"
                    >
                      <div className="text-[11px] text-[#9BA3B0]">{labels[dKey]}</div>
                      <div className="font-mono-tabular text-base font-bold text-[#F4F1EA] mt-0.5">
                        {state.drugStock[dKey]} kg
                      </div>
                      <div className="font-mono-tabular text-[11px] text-rose-400 mt-0.5">
                        -{proj.drugDemand[dKey]} kg/sem
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Negociar Compra no Atacado */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold text-[#F4F1EA]">
                Negociar Compra no Atacado (0 ações)
              </h4>

              {(['maconha', 'cocaina', 'crack'] as DrugType[]).map((dKey) => {
                const labels: Record<DrugType, string> = {
                  maconha: 'Maconha Prensada / Flor',
                  cocaina: 'Cocaína Refinada',
                  crack: 'Pasta Base / Crack',
                };
                const unitPrice = getWholesaleUnitPrice(state, dKey);

                return (
                  <div
                    key={dKey}
                    className="bg-[#0E131A] border border-white/8 rounded-lg p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#F4F1EA]">{labels[dKey]}</span>
                      <span className="font-mono-tabular text-xs text-emerald-400">
                        {formatBRL(unitPrice)}/kg
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {[10, 30, 80].map((kg) => {
                        const cost = kg * unitPrice;
                        return (
                          <button
                            key={kg}
                            type="button"
                            disabled={state.cash < cost}
                            onClick={() => onBuyDrug(dKey, kg)}
                            className="py-1.5 px-2 rounded bg-[#171F2B] hover:bg-[#202A3A] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-[11px] font-mono-tabular font-semibold text-[#F4F1EA] cursor-pointer"
                          >
                            +{kg}kg · {formatBRL(cost)}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Estágio Avançado: Narcotráfico Sul-Americano, Mexicano e Europeu */}
            <div className="space-y-2.5 pt-2 border-t border-white/8">
              <div className="flex items-center justify-between gap-2">
                <h4 className="text-xs font-semibold text-amber-400 flex items-center gap-1.5">
                  <Globe className="w-3.5 h-3.5" />
                  <span>Importação & Cartéis Internacionais</span>
                </h4>
                <span className="font-mono-tabular text-[11px] text-[#9BA3B0]">
                  Seu domínio: {ownedTerrsCount} áreas
                </span>
              </div>

              <div className="space-y-2.5">
                {INTERNATIONAL_DEALS.map((deal) => {
                  const unlocked = ownedTerrsCount >= deal.unlockMinTerritories;
                  const missingCoca =
                    deal.drugChanges.cocaina &&
                    deal.drugChanges.cocaina < 0 &&
                    state.drugStock.cocaina < Math.abs(deal.drugChanges.cocaina);
                  const canExecute =
                    unlocked && !noActions && state.cash >= deal.cost && !missingCoca;

                  return (
                    <div
                      key={deal.id}
                      className={`bg-[#0E131A] border rounded-lg p-3.5 space-y-2 ${
                        unlocked ? 'border-amber-500/30' : 'border-white/6 opacity-75'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-semibold text-amber-400">
                            {deal.partnerName}
                          </div>
                          <div className="text-xs font-bold text-[#F4F1EA] mt-0.5">
                            {deal.title}
                          </div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-emerald-400 shrink-0">
                          {deal.successChance}% êxito
                        </span>
                      </div>

                      <p className="text-[11px] text-[#9BA3B0] leading-relaxed">
                        {deal.description}
                      </p>

                      {!unlocked ? (
                        <div className="flex items-center gap-1.5 text-[11px] text-rose-400 font-medium pt-1">
                          <Lock className="w-3.5 h-3.5" />
                          <span>
                            Desbloqueia ao dominar {deal.unlockMinTerritories} territórios (faltam{' '}
                            {deal.unlockMinTerritories - ownedTerrsCount})
                          </span>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={!canExecute}
                          onClick={() => onInternationalDeal(deal.id)}
                          className="w-full py-2 px-3 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-white/10 disabled:text-white/35 text-[#0B0E12] text-xs font-bold flex items-center justify-between transition-colors cursor-pointer"
                        >
                          <span>
                            {missingCoca
                              ? `Falta Cocaína (${Math.abs(deal.drugChanges.cocaina || 0)}kg)`
                              : 'Fechar Operação (1 ação)'}
                          </span>
                          <span className="font-mono-tabular">{formatBRL(deal.cost)}</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </>
        )}

        {state.activeTab === 'mercado' && (
          <div className="space-y-4">
            {/* Rede de Prostituição da Cidade */}
            <div className="bg-[#0E131A] border border-fuchsia-500/30 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-[#F4F1EA] flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-fuchsia-400" />
                  <span>Rede de Prostituição & Boates</span>
                </div>
                <span className="font-mono-tabular text-xs text-fuchsia-300">
                  Nível {state.prostitutionNetworkLevel}/5
                </span>
              </div>
              <p className="text-xs text-[#9BA3B0] leading-relaxed">
                Cada nível gera +R$ 2.400/semana fixos e aumenta em +25% o lucro de todos os
                territórios onde você rodar Prostituição.
              </p>
              <button
                type="button"
                disabled={state.prostitutionNetworkLevel >= 5 || state.cash < prostNextCost}
                onClick={onUpgradeProstitution}
                className="w-full py-2 px-3 rounded-lg bg-fuchsia-500/20 hover:bg-fuchsia-500/30 disabled:opacity-40 disabled:pointer-events-none border border-fuchsia-400/40 text-xs font-semibold text-fuchsia-200 flex items-center justify-between cursor-pointer"
              >
                <span>
                  {state.prostitutionNetworkLevel >= 5
                    ? 'Rede no Nível Máximo'
                    : `Expandir Rede (Nível ${state.prostitutionNetworkLevel + 1})`}
                </span>
                {state.prostitutionNetworkLevel < 5 && (
                  <span className="font-mono-tabular">{formatBRL(prostNextCost)}</span>
                )}
              </button>
            </div>

            {/* Fachadas & Influência */}
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  Fachadas & Influência Política
                </h3>
                <p className="text-xs text-[#9BA3B0] mt-0.5">
                  Lavam dinheiro e reduzem o Calor semanal automaticamente.
                </p>
              </div>

              {UPGRADE_ITEMS.map((item) => {
                const owned = state.ownedUpgrades[item.id] || 0;
                const maxed = owned >= item.maxOwned;
                const canAfford = state.cash >= item.cost;

                return (
                  <div
                    key={item.id}
                    className="bg-[#0E131A] border border-white/8 rounded-lg p-3.5 space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-[11px] text-amber-400 font-medium">
                          {item.category === 'fachada' ? 'Fachada' : 'Influência'} · {owned}/
                          {item.maxOwned}
                        </div>
                        <div className="text-xs font-bold text-[#F4F1EA] mt-0.5">{item.name}</div>
                      </div>
                      <span className="font-mono-tabular text-xs font-semibold text-emerald-400 shrink-0">
                        {formatBRL(item.cost)}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9BA3B0] leading-relaxed">{item.description}</p>
                    <button
                      type="button"
                      disabled={maxed || !canAfford}
                      onClick={() => onBuyUpgrade(item.id)}
                      className="w-full py-2 px-3 rounded-lg bg-[#1A2330] hover:bg-[#232F40] disabled:opacity-40 disabled:pointer-events-none border border-white/10 text-xs font-semibold text-[#F4F1EA] transition-colors cursor-pointer"
                    >
                      {maxed ? 'Limite Máximo Atingido' : 'Comprar Investimento'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {state.activeTab === 'rivais' && (
          <div className="space-y-5">
            {/* Encomendar Assassinatos */}
            <div className="space-y-2.5">
              <div>
                <h3 className="text-sm font-semibold text-rose-400 flex items-center gap-1.5">
                  <Skull className="w-4 h-4" />
                  <span>Encomendar Assassinatos (1 ação)</span>
                </h3>
                <p className="text-xs text-[#9BA3B0] mt-0.5">
                  Elimine alvos estratégicos para queimar arquivos, derrubar o Calor ou enfraquecer
                  facções rivais.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0E131A] border border-white/8 rounded-lg px-3 py-2">
                <span className="text-[11px] text-[#9BA3B0]">Facção alvo (p/ líder rival):</span>
                <select
                  value={assassinationTargetFaction}
                  onChange={(e) => setAssassinationTargetFaction(e.target.value as FactionId)}
                  className="bg-[#161D27] border border-white/10 rounded px-2 py-1 text-xs text-[#F4F1EA] max-w-[200px]"
                >
                  {ALL_FACTION_IDS.filter(
                    (id) => id !== state.playerFaction && !state.rivals[id]?.eliminated
                  ).map((id) => (
                    <option key={id} value={id}>
                      {getFactionMeta(id).name} ({isMajorFaction(id) ? 'Grande' : 'Menor'})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                {ASSASSINATION_CONTRACTS.map((contract) => {
                  const canAfford = state.cash >= contract.cost;
                  return (
                    <div
                      key={contract.id}
                      className="bg-[#0E131A] border border-white/8 rounded-lg p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-bold text-[#F4F1EA]">{contract.name}</div>
                          <div className="text-[11px] text-rose-300/80">{contract.targetRole}</div>
                        </div>
                        <span className="font-mono-tabular text-[11px] text-amber-400 shrink-0">
                          {contract.successChance}% êxito
                        </span>
                      </div>
                      <p className="text-[11px] text-[#9BA3B0] leading-snug">
                        {contract.description}
                      </p>
                      <button
                        type="button"
                        disabled={noActions || !canAfford}
                        onClick={() =>
                          onOrderAssassination(
                            contract.id,
                            contract.weakensRivals ? assassinationTargetFaction : undefined
                          )
                        }
                        className="w-full py-2 px-3 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 disabled:pointer-events-none border border-rose-500/40 text-xs font-semibold text-rose-200 flex items-center justify-between cursor-pointer"
                      >
                        <span>Encomendar Execução</span>
                        <span className="font-mono-tabular">{formatBRL(contract.cost)}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Diplomacia entre Facções Grandes & Menores */}
            <div className="space-y-4 pt-2 border-t border-white/8">
              <div>
                <h3 className="text-sm font-semibold text-[#F4F1EA]">
                  Chefes Rivais & Diplomacia (15 Facções)
                </h3>
                <p className="text-[11px] text-[#9BA3B0] mt-0.5">
                  Negocie pactos, apazigue chefes vingativos ou financie e absorva facções menores.
                </p>
              </div>

              {(
                [
                  { title: 'Grandes Facções (5)', ids: MAJOR_FACTION_IDS },
                  { title: 'Facções Menores Rivais (10)', ids: MINOR_FACTION_IDS },
                ] as const
              ).map((group) => (
                <div key={group.title} className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400/90">
                    {group.title}
                  </div>
                  {group.ids.map((fId) => {
                    const cfg = getFactionMeta(fId);
                    const boss = FACTION_BOSSES[fId];
                    const isSelf = fId === state.playerFaction;
                    const terrCount = state.territories.filter((t) => t.owner === fId).length;
                    const rivalState = state.rivals[fId];
                    const isEliminated = Boolean(rivalState?.eliminated) || (!isSelf && terrCount === 0);
                    const bossName = rivalState?.bossName || boss.name;
                    const bossNick = rivalState?.bossNickname || boss.nickname;
                    const estPower = !isSelf && !isEliminated ? getRivalEstimatedPower(state, fId) : 0;
                    const riskInfo = !isSelf && !isEliminated ? getRivalCurrentRisk(state, fId) : null;
                    const pactOffer = !isSelf && !isEliminated ? getBossPactOffer(state, fId) : null;
                    const appeaseCost = !isSelf && !isEliminated ? getBossAppeaseCost(state, fId) : 2500;
                    const absorbCost = !isSelf && !isEliminated && cfg.tier === 'minor' ? getAbsorbMinorCost(state, fId) : 0;
                    const absorbChance = !isSelf && !isEliminated && cfg.tier === 'minor' ? getAbsorbMinorChance(state, fId) : 0;
                    const mem = rivalState?.memory;
                    const vengeanceLabel = mem ? getVengeanceLabel(mem.vengeance) : 'Baixa';

                    const riskColors: Record<ThreatRiskLevel, string> = {
                      Baixo: 'text-emerald-400',
                      Médio: 'text-amber-400',
                      Alto: 'text-orange-400',
                      Crítico: 'text-rose-400',
                    };
                    const targetTerrName = riskInfo?.activeThreat
                      ? state.territories.find((t) => t.id === riskInfo.activeThreat?.targetTerritoryId)?.name
                      : null;

                    return (
                      <div
                        key={fId}
                        className={`bg-[#0E131A] border rounded-lg p-3 space-y-2 ${
                          isEliminated
                            ? 'border-white/5 opacity-60'
                            : isSelf
                            ? 'border-amber-500/40'
                            : riskInfo?.activeThreat
                            ? 'border-rose-500/50'
                            : 'border-white/8'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 min-w-0">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FactionCrest
                              factionId={fId}
                              alt={bossName}
                              className="w-12 h-12 rounded-lg border border-white/15 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#F4F1EA] truncate flex items-center gap-1.5">
                                <span
                                  className="w-2 h-2 rounded-xs shrink-0"
                                  style={{ backgroundColor: cfg.accentHex }}
                                />
                                <span className="truncate">
                                  {bossNick} ({bossName}) {isSelf ? '· Você' : ''}
                                  {rivalState?.bossStatus === 'Sucessor' ? ' · Sucessor' : ''}
                                </span>
                              </div>
                              <div className="text-[11px] text-[#9BA3B0] truncate">
                                {cfg.name} · {boss.personality}
                              </div>
                            </div>
                          </div>
                          {isEliminated ? (
                            <span className="font-mono-tabular text-[10px] font-semibold text-[#9BA3B0] shrink-0">
                              {rivalState?.absorbedBy
                                ? `Absorvida (${getFactionMeta(rivalState.absorbedBy).name})`
                                : 'Eliminada'}
                            </span>
                          ) : (
                            !isSelf &&
                            riskInfo && (
                              <span
                                className={`font-mono-tabular text-[11px] font-semibold shrink-0 ${riskColors[riskInfo.risk]}`}
                              >
                                Risco: {riskInfo.risk}
                              </span>
                            )
                          )}
                        </div>

                        {!isSelf && !isEliminated && rivalState && mem && (
                          <div className="text-[11px] text-[#9BA3B0] space-y-1 pt-0.5">
                            <div className="font-mono-tabular text-[#D4CFC4]">
                              Relação: <strong>{rivalState.relation}</strong> · Confiança:{' '}
                              <strong>{mem.trust}%</strong> · Vingança:{' '}
                              <strong
                                className={
                                  mem.vengeance >= 55 ? 'text-rose-300' : 'text-amber-300'
                                }
                              >
                                {vengeanceLabel}
                              </strong>
                            </div>
                            <div className="font-mono-tabular">
                              {terrCount} áreas · Força ~{estPower} · Agressividade {rivalState.aggression}%
                              {rivalState.weakenedWeeks > 0 ? ' · Abalada' : ''}
                              {rivalState.truceWeeks > 0 ? ` · Trégua ${rivalState.truceWeeks} sem.` : ''}
                              {mem.protectionPactWith === state.playerFaction ? ' · Protegida' : ''}
                            </div>
                            <div className="text-[#C8C3B8]">
                              <span className="text-[#9BA3B0]">Estilo:</span> {boss.warStyle}
                            </div>
                            <div className="text-[#C8C3B8]">
                              <span className="text-[#9BA3B0]">Ponto fraco:</span> {boss.weakPoint}
                            </div>
                            <div className="text-[#C8C3B8]">
                              <span className="text-[#9BA3B0]">Última ação:</span>{' '}
                              {rivalState.lastActionOnPlayer}
                            </div>
                            {rivalState.weeklyDecisionLabel && (
                              <div className="text-amber-200/85">
                                <span className="text-[#9BA3B0]">Postura na semana:</span>{' '}
                                {rivalState.weeklyDecisionLabel}
                              </div>
                            )}
                            {rivalState.intendedActionSummary && (
                              <div className="text-sky-200/85">
                                <span className="text-[#9BA3B0]">Intenção:</span>{' '}
                                {rivalState.intendedActionSummary}
                              </div>
                            )}
                            {rivalState.lastQuote && (
                              <div className="italic text-[#E6E1D6] bg-[#141A24] border border-white/6 rounded px-2.5 py-1.5 mt-1">
                                “{rivalState.lastQuote}”
                              </div>
                            )}
                            {targetTerrName && (
                              <div className="text-rose-300 font-semibold">
                                Mobilizando contra: {targetTerrName}
                              </div>
                            )}
                            {pactOffer && !pactOffer.accepted && rivalState.relation !== 'Aliado' && (
                              <div className="text-amber-300/90 text-[10px]">{pactOffer.reason}</div>
                            )}
                          </div>
                        )}

                        {!isSelf && !isEliminated && rivalState && terrCount > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                              <button
                                type="button"
                                disabled={
                                  noActions ||
                                  !pactOffer?.accepted ||
                                  state.cash < (pactOffer?.cost || 4000) ||
                                  rivalState.relation === 'Aliado'
                                }
                                onClick={() => onRivalAction(fId, 'pacto')}
                                className="py-1.5 px-1.5 rounded bg-[#161E29] hover:bg-[#1E2938] disabled:opacity-40 border border-white/8 text-[11px] font-semibold text-emerald-300 flex items-center justify-center gap-1 cursor-pointer"
                                title={
                                  pactOffer?.accepted
                                    ? `Pacto (${formatBRL(pactOffer.cost)} · 1 ação)`
                                    : pactOffer?.reason
                                }
                              >
                                <Handshake className="w-3 h-3 shrink-0" />
                                <span>Pacto {pactOffer ? `(${Math.round(pactOffer.cost / 100) / 10}k)` : ''}</span>
                              </button>
                              <button
                                type="button"
                                disabled={state.cash < appeaseCost}
                                onClick={() => onRivalAction(fId, 'acalmar')}
                                className="py-1.5 px-1.5 rounded bg-[#161E29] hover:bg-[#1E2938] disabled:opacity-40 border border-white/8 text-[11px] font-semibold text-sky-300 flex items-center justify-center gap-1 cursor-pointer"
                                title={`Enviar tributo imediato (${formatBRL(appeaseCost)} · 0 ações)`}
                              >
                                <span>Apaziguar ({Math.round(appeaseCost / 100) / 10}k)</span>
                              </button>
                              <button
                                type="button"
                                disabled={noActions || state.cash < 3000}
                                onClick={() => onRivalAction(fId, 'sabotar')}
                                className="py-1.5 px-1.5 rounded bg-[#161E29] hover:bg-[#1E2938] disabled:opacity-40 border border-white/8 text-[11px] font-semibold text-amber-300 flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <AlertOctagon className="w-3 h-3 shrink-0" />
                                <span>Sabotar</span>
                              </button>
                              <button
                                type="button"
                                disabled={noActions || rivalState.relation === 'Hostil'}
                                onClick={() => onRivalAction(fId, 'guerra')}
                                className="py-1.5 px-1.5 rounded bg-[#161E29] hover:bg-[#1E2938] disabled:opacity-40 border border-white/8 text-[11px] font-semibold text-rose-300 flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Swords className="w-3 h-3 shrink-0" />
                                <span>Guerra</span>
                              </button>
                            </div>

                            {cfg.tier === 'minor' && (
                              <div className="grid grid-cols-2 gap-1.5">
                                <button
                                  type="button"
                                  disabled={noActions || state.cash < 2500}
                                  onClick={() => onRivalAction(fId, 'financiar')}
                                  className="py-1.5 px-2 rounded bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 border border-sky-500/35 text-[11px] font-semibold text-sky-200 cursor-pointer"
                                >
                                  Financiar (R$ 2.5k · +3 sold.)
                                </button>
                                <button
                                  type="button"
                                  disabled={noActions || state.cash < absorbCost}
                                  onClick={() => onRivalAction(fId, 'absorver')}
                                  className="py-1.5 px-2 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 border border-amber-500/35 text-[11px] font-semibold text-amber-200 cursor-pointer"
                                >
                                  Absorver ({formatBRL(absorbCost)} · {absorbChance}%)
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        )}

        {state.activeTab === 'cronicas' && (
          <div className="space-y-3">
            <div>
              <h3 className="text-sm font-semibold text-[#F4F1EA]">Crônicas das Ruas</h3>
              <p className="text-xs text-[#9BA3B0] mt-0.5">
                Histórico cronológico de combates, remessas internacionais, negócios e contratos.
              </p>
            </div>

            <div className="space-y-2">
              {state.logs.map((entry) => {
                const typeColor =
                  entry.type === 'income'
                    ? 'text-emerald-400'
                    : entry.type === 'combat'
                    ? 'text-amber-400'
                    : entry.type === 'alert'
                    ? 'text-rose-400'
                    : entry.type === 'event'
                    ? 'text-sky-400'
                    : 'text-[#9BA3B0]';

                return (
                  <div
                    key={entry.id}
                    className="bg-[#0E131A] border border-white/6 rounded-lg p-3 text-xs leading-relaxed"
                  >
                    <div className={`font-mono-tabular font-semibold mb-0.5 ${typeColor}`}>
                      Semana {entry.week}
                    </div>
                    <div className="text-[#D4CFC4]">{entry.message}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Gráfico Recharts: Evolução Semanal no Painel */}
        <div className="bg-[#0E131A] border border-white/10 rounded-lg p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-semibold text-[#F4F1EA] flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
                <span>Evolução Semanal</span>
              </div>
              <div className="text-[11px] text-[#9BA3B0]">
                Caixa (R$k) · Respeito (%) · Calor (%)
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenFinanceView}
              className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300 cursor-pointer shrink-0"
            >
              Central Financeira
            </button>
          </div>

          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={state.weeklyHistory.map((pt) => ({
                  ...pt,
                  cashK: Math.round((pt.cash / 1000) * 10) / 10,
                }))}
                margin={{ top: 6, right: 4, left: -14, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="label"
                  stroke="#9BA3B0"
                  tick={{ fontSize: 10, fill: '#9BA3B0' }}
                />
                <YAxis
                  yAxisId="left"
                  stroke="#10B981"
                  tick={{ fontSize: 10, fill: '#10B981' }}
                  tickFormatter={(v) => `${v}k`}
                  width={42}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  domain={[0, 100]}
                  stroke="#9BA3B0"
                  tick={{ fontSize: 10, fill: '#9BA3B0' }}
                  width={32}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0B0E12',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '11px',
                    color: '#F4F1EA',
                  }}
                  formatter={(value: unknown, name: unknown) => {
                    const label = String(name);
                    if (label === 'Caixa') return [`R$ ${Number(value) || 0}k`, label];
                    return [`${Number(value) || 0}%`, label];
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '10px' }} />
                <Line
                  yAxisId="left"
                  type="monotone"
                  dataKey="cashK"
                  name="Caixa"
                  stroke="#10B981"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="respect"
                  name="Respeito"
                  stroke="#FBBF24"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="heat"
                  name="Calor"
                  stroke="#F43F5E"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </aside>
  );
};
