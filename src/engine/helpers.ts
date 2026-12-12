import {
  FACTIONS,
  SECTOR_STAFF_ROLES,
  WEAPON_ITEMS,
} from '../data/gameData';
import { FACTION_BOSSES } from '../data/bosses';
import {
  ActionResult,
  ActionResultConsequence,
  ActionResultMetric,
  ActionResultTone,
  BossAttributes,
  BossMemory,
  BossQuoteCategory,
  FactionId,
  GameDataState,
  LogEntry,
  NewsCategory,
  NewsItem,
  Territory,
} from '../types/game';
import { SeededRng } from './rng';

export const TOTAL_TERRITORIES = 309;
export const VICTORY_TERRITORIES_TARGET = 155;
export const VICTORY_HEGEMONY_TERRITORIES = 120;
export const VICTORY_HEGEMONY_RESPECT = 90;
export const VICTORY_HEGEMONY_NETWORTH = 950000;

export const VICTORY_FINANCIAL_NETWORTH = 6400000;
export const VICTORY_FINANCIAL_CLEAN = 3400000;
export const VICTORY_FINANCIAL_RESPECT = 78;
export const VICTORY_FINANCIAL_TERRITORIES = 52;

export const VICTORY_POLITICAL_RESPECT = 90;
export const VICTORY_POLITICAL_ALLIES = 3;
export const VICTORY_POLITICAL_TERRITORIES = 60;

export interface VictoryPathProgress {
  id: 'victory_territories' | 'victory_hegemony' | 'victory_financial' | 'victory_political';
  label: string;
  shortLabel: string;
  percent: number;
  summary: string;
  completed: boolean;
}

export function getPlayerNetWorth(state: GameDataState): number {
  return (
    state.cash +
    state.finance.cleanCash +
    state.finance.offshoreReserve +
    state.finance.cryptoBalance -
    state.finance.creditDebt
  );
}

export function getVictoryProgress(state: GameDataState): VictoryPathProgress[] {
  const ownedCount = state.territories.filter((t) => t.owner === state.playerFaction).length;
  const netWorth = getPlayerNetWorth(state);
  const cleanReserve = state.finance.cleanCash + state.finance.offshoreReserve;
  const allyCount = Object.values(state.rivals).filter(
    (r) => r && r.factionId !== state.playerFaction && !r.eliminated && r.relation === 'Aliado'
  ).length;
  const totalUpgrades = Object.values(state.ownedUpgrades).reduce((s, v) => s + (v || 0), 0);
  const politicalBacked = state.politics.currentGovernor === 'Negociador' || totalUpgrades >= 6;

  const terrPct = clamp(Math.round((ownedCount / VICTORY_TERRITORIES_TARGET) * 100), 0, 100);
  const hegPct = clamp(
    Math.round(
      (Math.min(1, ownedCount / VICTORY_HEGEMONY_TERRITORIES) * 0.5 +
        Math.min(1, state.respect / VICTORY_HEGEMONY_RESPECT) * 0.25 +
        Math.min(1, Math.max(0, netWorth) / VICTORY_HEGEMONY_NETWORTH) * 0.25) *
        100
    ),
    0,
    100
  );
  const finPct = clamp(
    Math.round(
      (Math.min(1, Math.max(0, netWorth) / VICTORY_FINANCIAL_NETWORTH) * 0.4 +
        Math.min(1, cleanReserve / VICTORY_FINANCIAL_CLEAN) * 0.3 +
        Math.min(1, state.respect / VICTORY_FINANCIAL_RESPECT) * 0.15 +
        Math.min(1, ownedCount / VICTORY_FINANCIAL_TERRITORIES) * 0.15) *
        100
    ),
    0,
    100
  );
  const polPct = clamp(
    Math.round(
      (Math.min(1, state.respect / VICTORY_POLITICAL_RESPECT) * 0.35 +
        Math.min(1, allyCount / VICTORY_POLITICAL_ALLIES) * 0.3 +
        (politicalBacked ? 0.15 : 0) +
        Math.min(1, ownedCount / VICTORY_POLITICAL_TERRITORIES) * 0.2) *
        100
    ),
    0,
    100
  );

  return [
    {
      id: 'victory_territories',
      label: 'Domínio Territorial',
      shortLabel: 'Territórios',
      percent: terrPct,
      summary: `${ownedCount}/${VICTORY_TERRITORIES_TARGET} bairros`,
      completed: ownedCount >= VICTORY_TERRITORIES_TARGET,
    },
    {
      id: 'victory_hegemony',
      label: 'Hegemonia Absoluta',
      shortLabel: 'Hegemonia',
      percent: hegPct,
      summary: `${ownedCount}/${VICTORY_HEGEMONY_TERRITORIES} bairros · Resp. ${state.respect}/${VICTORY_HEGEMONY_RESPECT} · ${formatBRL(netWorth)}`,
      completed:
        ownedCount >= VICTORY_HEGEMONY_TERRITORIES &&
        state.respect >= VICTORY_HEGEMONY_RESPECT &&
        netWorth >= VICTORY_HEGEMONY_NETWORTH,
    },
    {
      id: 'victory_financial',
      label: 'Império Financeiro',
      shortLabel: 'Financeiro',
      percent: finPct,
      summary: `Limpo ${formatBRL(cleanReserve)}/${formatBRL(VICTORY_FINANCIAL_CLEAN)} · Patr. ${formatBRL(netWorth)}/${formatBRL(VICTORY_FINANCIAL_NETWORTH)}`,
      completed:
        netWorth >= VICTORY_FINANCIAL_NETWORTH &&
        cleanReserve >= VICTORY_FINANCIAL_CLEAN &&
        state.respect >= VICTORY_FINANCIAL_RESPECT &&
        ownedCount >= VICTORY_FINANCIAL_TERRITORIES,
    },
    {
      id: 'victory_political',
      label: 'Pacto de Poder',
      shortLabel: 'Político',
      percent: polPct,
      summary: `${allyCount}/${VICTORY_POLITICAL_ALLIES} aliados · Resp. ${state.respect}/${VICTORY_POLITICAL_RESPECT} · ${ownedCount}/${VICTORY_POLITICAL_TERRITORIES} bairros`,
      completed:
        state.respect >= VICTORY_POLITICAL_RESPECT &&
        allyCount >= VICTORY_POLITICAL_ALLIES &&
        politicalBacked &&
        ownedCount >= VICTORY_POLITICAL_TERRITORIES,
    },
  ];
}

export const WEAPON_DISPLAY_NAMES: Record<string, string> = {
  pistola_9mm: 'Pistola 9mm',
  submetralhadora: 'Submetralhadora',
  fuzil_762: 'Fuzil 7.62',
  colete_tatico: 'Colete Tático',
  blindado: 'Carro Blindado',
};

export function formatBRL(value: number): string {
  const sign = value < 0 ? '-' : '';
  const abs = Math.abs(Math.round(value));
  return `${sign}R$ ${abs.toLocaleString('pt-BR')}`;
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function makeLog(
  week: number,
  type: LogEntry['type'],
  message: string,
  rng?: SeededRng
): LogEntry {
  return {
    id: rng ? rng.id(`${week}`) : `${week}-${message.length}-${type}`,
    week,
    type,
    message,
  };
}

export function makeNews(
  week: number,
  category: NewsCategory,
  headline: string,
  body: string,
  impactSummary: string,
  major = false,
  rng?: SeededRng
): NewsItem {
  return {
    id: rng ? rng.id(`news-${week}`) : `news-${week}-${headline.length}-${category}`,
    week,
    category,
    headline,
    body,
    impactSummary,
    major,
  };
}

export function makeActionResult(
  week: number,
  category: string,
  title: string,
  tone: ActionResultTone,
  summary: string,
  consequences: ActionResultConsequence[],
  options?: {
    factionId?: FactionId;
    metrics?: ActionResultMetric[];
    ctaLabel?: string;
    rng?: SeededRng;
  }
): ActionResult {
  return {
    id: options?.rng ? options.rng.id(`res-${week}`) : `res-${week}-${title.length}`,
    week,
    category,
    title,
    tone,
    summary,
    consequences,
    factionId: options?.factionId,
    metrics: options?.metrics,
    ctaLabel: options?.ctaLabel,
  };
}

export function dismissActionResult(state: GameDataState): GameDataState {
  if (!state.lastActionResult) return state;
  return {
    ...state,
    lastActionResult: null,
  };
}

export function dismissWeeklySummary(state: GameDataState): GameDataState {
  if (!state.weeklySummary) return state;
  return {
    ...state,
    weeklySummary: null,
  };
}

export function applyWeaponLoss(
  weapons: Record<string, number>,
  maxUnits: number
): { nextWeapons: Record<string, number>; lostLabels: string[] } {
  const nextWeapons = { ...weapons };
  const lostLabels: string[] = [];
  if (maxUnits <= 0) return { nextWeapons, lostLabels };

  const order = ['fuzil_762', 'submetralhadora', 'pistola_9mm', 'colete_tatico'];
  let remaining = maxUnits;
  for (const id of order) {
    if (remaining <= 0) break;
    const owned = nextWeapons[id] || 0;
    if (owned <= 0) continue;
    const take = Math.min(owned, remaining);
    nextWeapons[id] = owned - take;
    remaining -= take;
    lostLabels.push(`${take}x ${WEAPON_DISPLAY_NAMES[id] || id}`);
  }
  return { nextWeapons, lostLabels };
}

export function captureRandomWeapon(
  weapons: Record<string, number>,
  isPoliceOrHeavy: boolean,
  rng: SeededRng
): { nextWeapons: Record<string, number>; capturedLabel: string | null } {
  const nextWeapons = { ...weapons };
  const roll = rng.next();
  const id =
    isPoliceOrHeavy && roll < 0.35
      ? 'fuzil_762'
      : roll < 0.65
      ? 'submetralhadora'
      : 'pistola_9mm';
  nextWeapons[id] = (nextWeapons[id] || 0) + 1;
  return {
    nextWeapons,
    capturedLabel: `1x ${WEAPON_DISPLAY_NAMES[id] || id}`,
  };
}

export function generateRandomizedBossAttributes(
  base: BossAttributes,
  rng?: SeededRng
): BossAttributes {
  if (!rng) {
    return { ...base };
  }
  const jitter = (val: number) => clamp(val + rng.int(13) - 6, 5, 98);
  return {
    aggressiveness: jitter(base.aggressiveness),
    greed: jitter(base.greed),
    patience: jitter(base.patience),
    loyalty: jitter(base.loyalty),
    vengeanceDrive: jitter(base.vengeanceDrive),
    intelligence: jitter(base.intelligence),
    charisma: jitter(base.charisma),
    fearOfPolice: jitter(base.fearOfPolice),
    betrayalTendency: jitter(base.betrayalTendency),
    negotiationTendency: jitter(base.negotiationTendency),
    expansionTendency: jitter(base.expansionTendency),
    fortifyTendency: jitter(base.fortifyTendency),
  };
}

export function createDefaultBossMemory(
  factionId: FactionId,
  playerFaction: FactionId,
  trust = 45,
  vengeance = 22
): BossMemory {
  const initialTrust =
    factionId === 'policia' && playerFaction !== 'policia' ? Math.min(trust, 30) : trust;
  return {
    territoriesLostToPlayer: 0,
    attacksFromPlayer: 0,
    alliancesMade: 0,
    alliancesBrokenByPlayer: 0,
    alliancesBrokenByBoss: 0,
    moneyLoanedOrPaid: 0,
    unpaidDebts: 0,
    helpReceived: 0,
    assassinationsAndSpyCaught: 0,
    humiliations: 0,
    battlesWonVsPlayer: 0,
    battlesLostVsPlayer: 0,
    trust: clamp(initialTrust, 0, 100),
    vengeance: clamp(vengeance, 0, 100),
    interFactionGrudge: {},
    protectionPactWith: null,
  };
}

export function getVengeanceLabel(vengeance: number): 'Baixa' | 'Média' | 'Alta' | 'Extrema' {
  if (vengeance >= 80) return 'Extrema';
  if (vengeance >= 55) return 'Alta';
  if (vengeance >= 30) return 'Média';
  return 'Baixa';
}

export function pickBossQuote(
  factionId: FactionId,
  category: BossQuoteCategory,
  territoryName?: string,
  rng?: SeededRng
): string {
  const list = FACTION_BOSSES[factionId].quotes[category];
  const raw = (rng ? rng.pick(list) : list[0]) || '';
  return raw.replace(/\{territorio\}/g, territoryName || 'sua área');
}

export function getPlayerTerritories(state: GameDataState): Territory[] {
  return state.territories.filter((t) => t.owner === state.playerFaction);
}

export function getPlayerRank(state: GameDataState): {
  title: string;
  index: number;
  nextThreshold: string;
} {
  const faction = FACTIONS[state.playerFaction];
  const ownedCount = getPlayerTerritories(state).length;
  const score = ownedCount * 2 + state.respect + Math.floor(state.cash / 35000);

  let idx = 0;
  if (ownedCount >= VICTORY_TERRITORIES_TARGET || score >= 420) idx = 5;
  else if (ownedCount >= 110 || score >= 310) idx = 4;
  else if (ownedCount >= 70 || score >= 215) idx = 3;
  else if (ownedCount >= 40 || score >= 140) idx = 2;
  else if (ownedCount >= 15 || score >= 82) idx = 1;

  const thresholds = [
    '15 territórios',
    '40 territórios',
    '70 territórios',
    '110 territórios',
    `${VICTORY_TERRITORIES_TARGET} territórios`,
    'Topo alcançado',
  ];

  return {
    title: faction.ranks[idx],
    index: idx,
    nextThreshold: thresholds[idx],
  };
}

export function getTotalWeaponsCount(state: GameDataState): number {
  return WEAPON_ITEMS.reduce((sum, w) => sum + (state.weapons[w.id] || 0), 0);
}

export function getWeaponsBreakdown(
  state: GameDataState
): Array<{ id: string; shortName: string; qty: number }> {
  const shortNames: Record<string, string> = {
    pistola_9mm: 'Pistolas',
    submetralhadora: 'Subs',
    fuzil_762: 'Fuzis',
    colete_tatico: 'Coletes',
    blindado: 'Blindados',
  };
  return WEAPON_ITEMS.map((w) => ({
    id: w.id,
    shortName: shortNames[w.id] || w.name,
    qty: state.weapons[w.id] || 0,
  })).filter((item) => item.qty > 0);
}

export function getSectorStaffInfluence(territory: Territory): {
  contador: number;
  fogueteiro: number;
  soldado_crime: number;
  gerente_boca: number;
  totalStaff: number;
  defenseBonus: number;
  baseIncomeMult: number;
  businessProfitMult: number;
  threatWinProbPenalty: number;
  localHeatCooling: number;
  launderingBonus: number;
  adjacentAttackBonus: number;
  weeklyUpkeep: number;
} {
  const s = territory.staff || {};
  const contador = s.contador || 0;
  const fogueteiro = s.fogueteiro || 0;
  const soldado_crime = s.soldado_crime || 0;
  const gerente_boca = s.gerente_boca || 0;
  const totalStaff = contador + fogueteiro + soldado_crime + gerente_boca;

  const weeklyUpkeep =
    contador * SECTOR_STAFF_ROLES.contador.weeklyUpkeep +
    fogueteiro * SECTOR_STAFF_ROLES.fogueteiro.weeklyUpkeep +
    soldado_crime * SECTOR_STAFF_ROLES.soldado_crime.weeklyUpkeep +
    gerente_boca * SECTOR_STAFF_ROLES.gerente_boca.weeklyUpkeep;

  return {
    contador,
    fogueteiro,
    soldado_crime,
    gerente_boca,
    totalStaff,
    defenseBonus: fogueteiro * 4 + soldado_crime * 3,
    baseIncomeMult: 1 + contador * 0.25,
    businessProfitMult: 1 + contador * 0.25 + gerente_boca * 0.35,
    threatWinProbPenalty: fogueteiro * 8,
    localHeatCooling: fogueteiro * 2,
    launderingBonus: contador * 2000,
    adjacentAttackBonus: soldado_crime * 3,
    weeklyUpkeep,
  };
}

export function getArsenalPower(state: GameDataState): number {
  let total = 0;
  WEAPON_ITEMS.forEach((w) => {
    const qty = state.weapons[w.id] || 0;
    total += qty * w.powerPerUnit;
  });
  return total;
}

export function getPlayerPower(state: GameDataState): number {
  const arsenal = getArsenalPower(state);
  const respectBonus = Math.floor(state.respect / 12);
  const territoryBonus = Math.floor(getPlayerTerritories(state).length / 10);
  const heatPenalty = state.heat >= 82 ? -5 : state.heat >= 62 ? -2 : 0;
  return Math.max(
    4,
    state.soldiers + Math.round(arsenal * 0.45) + respectBonus + territoryBonus + heatPenalty
  );
}

export function isAdjacentToPlayer(state: GameDataState, territory: Territory): boolean {
  if (territory.owner === state.playerFaction) return true;
  const playerIds = new Set(getPlayerTerritories(state).map((t) => t.id));
  if (playerIds.size === 0) return true;
  return territory.neighbors.some((nId) => playerIds.has(nId));
}
