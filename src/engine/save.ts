import { ALL_FACTION_IDS, FACTIONS, INITIAL_TERRITORIES } from '../data/gameData';
import { FACTION_BOSSES } from '../data/bosses';
import { LEGACY_PERKS } from '../data/engagementData';
import {
  BusinessType,
  CityPoliticsState,
  DifficultyId,
  FactionId,
  FinanceState,
  GameDataState,
  GameMode,
  HighScoreRecord,
  MajorFactionId,
  NewsItem,
  RivalState,
  Territory,
  WeeklySnapshot,
} from '../types/game';
import { generateWeeklyDrugPrices } from './economia';
import {
  TOTAL_TERRITORIES,
  clamp,
  createDefaultBossMemory,
  generateRandomizedBossAttributes,
  makeLog,
  makeNews,
} from './helpers';
import { buildInitialRivalState } from './ia-rivais';
import { generateWeeklyObjectives, loadMetaProgress } from './meta';
import { createRng, createSeedString, hashSeed } from './rng';

export const SAVE_STORAGE_KEY = 'rei_do_submundo_save_v9_engine';
export const LEGACY_SAVE_KEYS = [
  'rei_do_submundo_save_v8_factions',
  'rei_do_submundo_save_v7_bosses',
  'rei_do_submundo_save_v6_warfare',
  'rei_do_submundo_save_v5_finance',
];
export const RECORDS_STORAGE_KEY = 'rei_do_submundo_records_v1';

export function createNewGame(
  factionId: MajorFactionId,
  difficulty: DifficultyId,
  customSeed?: string,
  mode: GameMode = 'padrao'
): GameDataState {
  const seed = (customSeed && customSeed.trim()) || createSeedString();
  const rng = createRng(hashSeed(seed));
  const faction = FACTIONS[factionId];
  const starterBiz: BusinessType =
    factionId === 'trafico'
      ? 'maconha'
      : factionId === 'milicia'
      ? 'gatonet'
      : factionId === 'agiota'
      ? 'prostituicao'
      : 'transporte';

  const territories: Territory[] = INITIAL_TERRITORIES.map((t) => ({
    ...t,
    neighbors: [...t.neighbors],
    businesses: t.owner === factionId ? [starterBiz] : [],
    staff: {},
  }));

  const rivals = {} as Record<FactionId, RivalState>;
  ALL_FACTION_IDS.forEach((fId) => {
    rivals[fId] = buildInitialRivalState(fId, factionId, rng);
  });

  // Apply unlocked Legado perks on non-daily runs
  let bonusCash = 0;
  let bonusCleanCash = 0;
  let bonusSoldiers = 0;
  let bonusHeat = 0;
  let bonusRespect = 0;
  let bonusFuzil = 0;
  if (mode !== 'desafio_diario') {
    const meta = loadMetaProgress();
    meta.unlockedPerks.forEach((perkId) => {
      const perk = LEGACY_PERKS.find((p) => p.id === perkId);
      if (!perk) return;
      bonusCash += perk.bonusCash || 0;
      bonusCleanCash += perk.bonusCleanCash || 0;
      bonusSoldiers += perk.bonusSoldiers || 0;
      bonusHeat += perk.bonusHeat || 0;
      bonusRespect += perk.bonusRespect || 0;
      bonusFuzil += perk.bonusFuzil || 0;
    });
  }

  const startCash = faction.startingCash + bonusCash;
  const startRespect = clamp(faction.startingRespect + bonusRespect, 0, 100);
  const startHeat = clamp(faction.startingHeat + bonusHeat + (mode === 'caos' ? 6 : 0), 0, 95);
  const startSoldiers = faction.startingSoldiers + bonusSoldiers;

  const politics: CityPoliticsState = {
    currentGovernor: mode === 'caos' ? 'Linha Dura' : 'Populista',
    weeksUntilElection: mode === 'caos' ? 5 : 8,
    playerSupportedCandidate: null,
    policePressureMod: mode === 'caos' ? 2 : 0,
    bribeCostMod: 1.0,
  };

  const initialNews: NewsItem[] = [
    makeNews(
      1,
      'Eleição',
      'Clima de disputa esquenta os bastidores para o Palácio da Cidade',
      'Faltam poucas semanas para a eleição estadual. Candidatos de Linha Dura prometem cerco às comunidades, enquanto alas negociadoras buscam acordos nos bastidores.',
      `Eleição em ${politics.weeksUntilElection} semanas · Governo inicial: ${politics.currentGovernor}`,
      true,
      rng
    ),
    makeNews(
      1,
      'Segurança',
      '5 grandes forças e 10 facções menores dividem 309 bairros do Grande Rio',
      `Com a ascensão de ${faction.name}, além das cinco grandes potências, dez grupos regionais disputam portos, rodovias, vans e redes digitais pela cidade.`,
      'Equilíbrio inicial entre 15 facções e 259 bairros neutros',
      false,
      rng
    ),
  ];

  const finance: FinanceState = {
    cleanCash: Math.round(faction.startingCash * 0.35) + bonusCleanCash,
    offshoreReserve: 0,
    cryptoBalance: 0,
    creditDebt: 0,
    activeLoans: [],
  };

  const initialSnapshot: WeeklySnapshot = {
    week: 1,
    label: 'Sem. 1',
    cash: startCash + finance.cleanCash,
    cleanCash: finance.cleanCash,
    dirtyCash: startCash,
    respect: startRespect,
    heat: startHeat,
    revenue: 0,
    expenses: 0,
    netProfit: 0,
  };

  const baseState: GameDataState = {
    phase: 'PLAYING',
    mainView: 'mapa',
    mode,
    seed,
    rngState: rng.state(),
    playerFaction: factionId,
    difficulty,
    week: 1,
    cash: startCash,
    respect: startRespect,
    heat: startHeat,
    soldiers: startSoldiers,
    woundedSoldiers: 0,
    imprisonedSoldiers: 0,
    weapons: {
      pistola_9mm: 10,
      submetralhadora: factionId === 'trafico' || factionId === 'policia' || factionId === 'agiota' ? 3 : 2,
      fuzil_762: 1 + bonusFuzil,
      colete_tatico: 4,
      blindado: 0,
    },
    drugStock: {
      maconha: 30,
      cocaina: 12,
      crack: 12,
    },
    drugPrices: generateWeeklyDrugPrices(rng),
    prostitutionNetworkLevel: 0,
    actionsRemaining: 3,
    maxActionsPerTurn: 3,
    territories,
    ownedUpgrades: {},
    rivals,
    politics,
    finance,
    weeklyHistory: [initialSnapshot],
    newsFeed: initialNews,
    unreadNewsCount: 1,
    selectedTerritoryId: faction.startingTerritoryIds[0],
    activeTab: 'exercito',
    pendingEvent: null,
    lastEventOutcome: null,
    lastActionResult: null,
    pendingThreats: [],
    coalition: null,
    counterAttackBonus: {},
    weeklySummary: null,
    turnStats: {
      conqueredNames: [],
      lostNames: [],
      soldiersRecruited: 0,
      soldiersLost: 0,
      soldiersWounded: 0,
      soldiersImprisoned: 0,
      importantDeaths: [],
      battlesWonThisTurn: 0,
      launderedAmount: 0,
      fortifyBuildCount: 0,
      espionageCount: 0,
      heatReducedAmount: 0,
    },
    logs: [
      makeLog(
        1,
        'info',
        `Você assumiu o comando da facção ${faction.name}${
          mode === 'caos' ? ' (Modo Caos)' : mode === 'desafio_diario' ? ' (Desafio Diário)' : ''
        }. Use Espionagem antes de declarar guerra e complete os Objetivos Semanais.`,
        rng
      ),
    ],
    delayedEvents: [],
    chapterProgress: 1,
    epicMoments: [],
    lastCapturedTerritoryId: null,
    nextTurnHook: 'Próxima semana: primeiras oportunidades e movimentação das 14 facções rivais.',
    endReason: null,
    totalCashEarned: 0,
    battlesWon: 0,
  };

  const weeklyObjectives = generateWeeklyObjectives(baseState, rng);
  return {
    ...baseState,
    rngState: rng.state(),
    weeklyObjectives,
  };
}

export function migrateGameState(raw: Partial<GameDataState>): GameDataState | null {
  if (
    !raw ||
    !raw.playerFaction ||
    !Array.isArray(raw.territories) ||
    raw.territories.length !== TOTAL_TERRITORIES ||
    !raw.weapons ||
    !raw.drugStock ||
    !raw.politics ||
    !raw.finance ||
    !Array.isArray(raw.weeklyHistory) ||
    !Array.isArray(raw.newsFeed)
  ) {
    return null;
  }

  const migratedSeed =
    typeof raw.seed === 'string' && raw.seed.trim().length > 0
      ? raw.seed
      : `LEGADO-${raw.playerFaction.toUpperCase()}-S${raw.week || 1}`;
  const initialRngState =
    typeof raw.rngState === 'number' && Number.isFinite(raw.rngState) && raw.rngState !== 0
      ? raw.rngState >>> 0
      : hashSeed(`${migratedSeed}:${raw.week || 1}:${Math.round(raw.cash || 0)}`);
  const rng = createRng(initialRngState);

  const migratedRivals = { ...(raw.rivals || {}) } as Record<FactionId, RivalState>;
  ALL_FACTION_IDS.forEach((fId) => {
    const cur = migratedRivals[fId];
    const boss = FACTION_BOSSES[fId];
    if (!cur) {
      migratedRivals[fId] = buildInitialRivalState(fId, raw.playerFaction!, rng);
      return;
    }
    const defaultMem = createDefaultBossMemory(
      fId,
      raw.playerFaction!,
      cur.relation === 'Aliado' ? 68 : 44,
      cur.relation === 'Hostil' ? 50 : 22
    );
    const hasTerrs = raw.territories!.some((t) => t.owner === fId);
    migratedRivals[fId] = {
      ...cur,
      tier: cur.tier || boss.tier,
      bossName: cur.bossName || boss.name,
      bossNickname: cur.bossNickname || boss.nickname,
      bossStatus: cur.bossStatus || 'Ativo',
      aggression: typeof cur.aggression === 'number' ? cur.aggression : 42,
      lastActionOnPlayer: cur.lastActionOnPlayer || 'Nenhuma investida registrada',
      lastActionWeek: typeof cur.lastActionWeek === 'number' ? cur.lastActionWeek : raw.week || 1,
      retaliationUntilWeek: cur.retaliationUntilWeek || 0,
      scandalWeeks: cur.scandalWeeks || 0,
      commsCutWeeks: cur.commsCutWeeks || 0,
      strikeWeeks: cur.strikeWeeks || 0,
      weeklyDecision: cur.weeklyDecision || 'negocio',
      weeklyDecisionLabel: cur.weeklyDecisionLabel || 'Monitorando as divisas da cidade',
      intendedActionSummary: cur.intendedActionSummary || 'Consolidar controle nas fronteiras',
      lastQuote: cur.lastQuote || boss.quotes.deal[0],
      eliminated: typeof cur.eliminated === 'boolean' ? cur.eliminated : !hasTerrs && fId !== raw.playerFaction,
      absorbedBy: cur.absorbedBy ?? null,
      announcedAsNewPower:
        typeof cur.announcedAsNewPower === 'boolean'
          ? cur.announcedAsNewPower
          : boss.tier === 'major',
      attributes: cur.attributes || generateRandomizedBossAttributes(boss.baseAttributes, rng),
      memory: cur.memory
        ? {
            ...defaultMem,
            ...cur.memory,
            interFactionGrudge: cur.memory.interFactionGrudge || {},
          }
        : defaultMem,
    };
  });

  const tempStateForObj = {
    ...(raw as GameDataState),
    seed: migratedSeed,
    rngState: rng.state(),
  };
  const migratedObjectives =
    Array.isArray(raw.weeklyObjectives) && raw.weeklyObjectives.length > 0
      ? raw.weeklyObjectives
      : generateWeeklyObjectives(tempStateForObj, rng);

  const migratedNewsFeed =
    raw.newsFeed.length > 0
      ? raw.newsFeed
      : [
          makeNews(
            raw.week || 1,
            'Segurança',
            'Movimentação intensa nas divisas do Grande Rio',
            'Informantes apontam disputa silenciosa entre as cúpulas locais por rotas, pontos de venda e apoio político para as próximas semanas.',
            `Semana ${raw.week || 1} · Panorama atualizado da cidade`,
            true,
            rng
          ),
        ];

  const migratedUnreadNewsCount =
    typeof raw.unreadNewsCount === 'number'
      ? Math.max(0, raw.unreadNewsCount)
      : migratedNewsFeed.length;

  return {
    ...(raw as GameDataState),
    mode: raw.mode || 'padrao',
    seed: migratedSeed,
    rngState: rng.state(),
    newsFeed: migratedNewsFeed,
    unreadNewsCount: migratedUnreadNewsCount,
    territories: raw.territories.map((t) => ({
      ...t,
      staff: t.staff || {},
    })),
    woundedSoldiers: typeof raw.woundedSoldiers === 'number' ? raw.woundedSoldiers : 0,
    imprisonedSoldiers: typeof raw.imprisonedSoldiers === 'number' ? raw.imprisonedSoldiers : 0,
    lastActionResult: raw.lastActionResult ?? null,
    rivals: migratedRivals,
    pendingThreats: Array.isArray(raw.pendingThreats) ? raw.pendingThreats : [],
    coalition: raw.coalition ?? null,
    counterAttackBonus: raw.counterAttackBonus || {},
    weeklyObjectives: migratedObjectives,
    delayedEvents: Array.isArray(raw.delayedEvents) ? raw.delayedEvents : [],
    chapterProgress: typeof raw.chapterProgress === 'number' ? raw.chapterProgress : 1,
    epicMoments: Array.isArray(raw.epicMoments) ? raw.epicMoments : [],
    lastCapturedTerritoryId: raw.lastCapturedTerritoryId ?? null,
    nextTurnHook:
      raw.nextTurnHook ||
      'Próxima semana: acompanhe a movimentação das divisas e oportunidades.',
    weeklySummary: raw.weeklySummary
      ? {
          ...raw.weeklySummary,
          soldiersWounded: raw.weeklySummary.soldiersWounded ?? 0,
          soldiersImprisoned: raw.weeklySummary.soldiersImprisoned ?? 0,
          soldiersRecovered: raw.weeklySummary.soldiersRecovered ?? 0,
          importantDeaths: Array.isArray(raw.weeklySummary.importantDeaths)
            ? raw.weeklySummary.importantDeaths
            : [],
          completedObjectives: Array.isArray(raw.weeklySummary.completedObjectives)
            ? raw.weeklySummary.completedObjectives
            : [],
        }
      : null,
    turnStats: {
      conqueredNames: raw.turnStats?.conqueredNames || [],
      lostNames: raw.turnStats?.lostNames || [],
      soldiersRecruited: raw.turnStats?.soldiersRecruited || 0,
      soldiersLost: raw.turnStats?.soldiersLost || 0,
      soldiersWounded: raw.turnStats?.soldiersWounded ?? 0,
      soldiersImprisoned: raw.turnStats?.soldiersImprisoned ?? 0,
      importantDeaths: Array.isArray(raw.turnStats?.importantDeaths)
        ? raw.turnStats.importantDeaths
        : [],
      battlesWonThisTurn: raw.turnStats?.battlesWonThisTurn ?? 0,
      launderedAmount: raw.turnStats?.launderedAmount ?? 0,
      fortifyBuildCount: raw.turnStats?.fortifyBuildCount ?? 0,
      espionageCount: raw.turnStats?.espionageCount ?? 0,
      heatReducedAmount: raw.turnStats?.heatReducedAmount ?? 0,
    },
  };
}

export function saveGameToStorage(state: GameDataState): void {
  if (typeof window === 'undefined' || state.phase === 'TITLE_MENU' || state.phase === 'GAME_OVER') return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function loadGameFromStorage(): GameDataState | null {
  if (typeof window === 'undefined') return null;
  try {
    const keysToTry = [SAVE_STORAGE_KEY, ...LEGACY_SAVE_KEYS];
    for (const key of keysToTry) {
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as Partial<GameDataState>;
      const migrated = migrateGameState(parsed);
      if (migrated) return migrated;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSavedGame(): void {
  if (typeof window === 'undefined') return;
  window.localStorage.removeItem(SAVE_STORAGE_KEY);
  LEGACY_SAVE_KEYS.forEach((k) => window.localStorage.removeItem(k));
}

export function saveRecord(record: HighScoreRecord): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = loadRecords();
    const updated = [record, ...existing].slice(0, 8);
    window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
}

export function loadRecords(): HighScoreRecord[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as HighScoreRecord[];
  } catch {
    return [];
  }
}
