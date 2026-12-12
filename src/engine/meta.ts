import { ACHIEVEMENTS, FACTION_CHAPTERS, LEGACY_PERKS } from '../data/engagementData';
import { DIFFICULTY_CONFIG, FACTIONS, MAJOR_FACTION_IDS } from '../data/gameData';
import {
  AchievementDefinition,
  DailyChallengeRecord,
  DifficultyId,
  EpicMoment,
  FactionChapterDefinition,
  GameDataState,
  MajorFactionId,
  MetaProgressState,
  TurnStats,
  WeeklyObjective,
} from '../types/game';
import { getNetWorth } from './financas';
import { formatBRL, getPlayerTerritories } from './helpers';
import { hashSeed, SeededRng } from './rng';

export const META_STORAGE_KEY = 'rei_do_submundo_meta_v1';

export function getDefaultMetaProgress(): MetaProgressState {
  const byFaction = {} as MetaProgressState['stats']['byFaction'];
  MAJOR_FACTION_IDS.forEach((fId) => {
    byFaction[fId] = { games: 0, wins: 0, bestWeeks: null };
  });

  return {
    legacyPoints: 0,
    unlockedPerks: [],
    unlockedAchievements: [],
    stats: {
      totalGames: 0,
      victories: 0,
      defeats: 0,
      bestWeeks: null,
      bestNetWorth: 0,
      territoriesConqueredTotal: 0,
      byFaction,
    },
    dailyLeaderboard: [],
  };
}

export function loadMetaProgress(): MetaProgressState {
  const def = getDefaultMetaProgress();
  if (typeof window === 'undefined') return def;
  try {
    const raw = window.localStorage.getItem(META_STORAGE_KEY);
    if (!raw) return def;
    const parsed = JSON.parse(raw) as Partial<MetaProgressState>;
    const byFaction = { ...def.stats.byFaction };
    MAJOR_FACTION_IDS.forEach((fId) => {
      const incoming = parsed.stats?.byFaction?.[fId];
      if (incoming) {
        byFaction[fId] = {
          games: incoming.games || 0,
          wins: incoming.wins || 0,
          bestWeeks: incoming.bestWeeks ?? null,
        };
      }
    });

    return {
      legacyPoints: typeof parsed.legacyPoints === 'number' ? parsed.legacyPoints : 0,
      unlockedPerks: Array.isArray(parsed.unlockedPerks) ? parsed.unlockedPerks : [],
      unlockedAchievements: Array.isArray(parsed.unlockedAchievements)
        ? parsed.unlockedAchievements
        : [],
      stats: {
        totalGames: parsed.stats?.totalGames || 0,
        victories: parsed.stats?.victories || 0,
        defeats: parsed.stats?.defeats || 0,
        bestWeeks: parsed.stats?.bestWeeks ?? null,
        bestNetWorth: parsed.stats?.bestNetWorth || 0,
        territoriesConqueredTotal: parsed.stats?.territoriesConqueredTotal || 0,
        byFaction,
      },
      dailyLeaderboard: Array.isArray(parsed.dailyLeaderboard)
        ? parsed.dailyLeaderboard.slice(0, 20)
        : [],
    };
  } catch {
    return def;
  }
}

export function saveMetaProgress(meta: MetaProgressState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(META_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // ignore storage quota errors
  }
}

export function purchaseLegacyPerk(perkId: string): {
  meta: MetaProgressState;
  purchased: boolean;
} {
  const meta = loadMetaProgress();
  const perk = LEGACY_PERKS.find((p) => p.id === perkId);
  if (!perk || meta.unlockedPerks.includes(perkId) || meta.legacyPoints < perk.cost) {
    return { meta, purchased: false };
  }
  const updated: MetaProgressState = {
    ...meta,
    legacyPoints: meta.legacyPoints - perk.cost,
    unlockedPerks: [...meta.unlockedPerks, perkId],
  };
  saveMetaProgress(updated);
  return { meta: updated, purchased: true };
}

export function getDailyChallengeConfig(date = new Date()): {
  dateKey: string;
  seed: string;
  factionId: MajorFactionId;
  difficulty: DifficultyId;
  label: string;
} {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const dateKey = `${year}-${month}-${day}`;
  const hash = hashSeed(`DIARIO-${dateKey}`);
  const factionId = MAJOR_FACTION_IDS[hash % MAJOR_FACTION_IDS.length];
  const diffs: DifficultyId[] = ['iniciante', 'veterano', 'implacavel'];
  const difficulty = diffs[Math.floor(hash / 7) % diffs.length];
  const seed = `DESAFIO-${dateKey}`;
  return {
    dateKey,
    seed,
    factionId,
    difficulty,
    label: `${FACTIONS[factionId].name} · ${DIFFICULTY_CONFIG[difficulty].label}`,
  };
}

export function evaluateRunAchievements(
  state: GameDataState,
  meta: MetaProgressState
): AchievementDefinition[] {
  const already = new Set(meta.unlockedAchievements);
  const isVictory = Boolean(state.endReason?.startsWith('victory'));
  const ownedCount = getPlayerTerritories(state).length;
  const netWorth = getNetWorth(state);
  const cleanPlusOffshore = state.finance.cleanCash + state.finance.offshoreReserve;
  const allyCount = Object.values(state.rivals).filter(
    (r) => r.factionId !== state.playerFaction && !r.eliminated && r.relation === 'Aliado'
  ).length;
  const eliminatedCount = Object.values(state.rivals).filter(
    (r) => r.factionId !== state.playerFaction && r.eliminated
  ).length;
  const peakHeat = Math.max(
    state.heat,
    ...state.weeklyHistory.map((h) => h.heat)
  );
  const totalWinsAfter = meta.stats.victories + (isVictory ? 1 : 0);

  const checks: Record<string, boolean> = {
    ach_primeiro_sangue: state.battlesWon >= 1,
    ach_senhor_25: ownedCount >= 25,
    ach_senhor_60: ownedCount >= 60,
    ach_senhor_100: ownedCount >= 100,
    ach_vitoria_territorial: state.endReason === 'victory_territories',
    ach_vitoria_hegemonia: state.endReason === 'victory_hegemony',
    ach_vitoria_financeira: state.endReason === 'victory_financial',
    ach_vitoria_politica: state.endReason === 'victory_political',
    ach_milionario_limpo: cleanPlusOffshore >= 1_000_000,
    ach_multimilionario: netWorth >= 3_500_000,
    ach_respeito_90: state.respect >= 90,
    ach_respeito_100: state.respect >= 100,
    ach_frio_calculista: isVictory && state.heat < 35,
    ach_sobrevivente_90: isVictory && peakHeat >= 85,
    ach_veterano_50sem: state.week >= 50,
    ach_velocista: isVictory && state.week <= 70,
    ach_guerreiro_30: state.battlesWon >= 30,
    ach_guerreiro_80: state.battlesWon >= 80,
    ach_exercito_100: state.soldiers >= 100,
    ach_diplomata: allyCount >= 3,
    ach_eliminou_rival: eliminatedCount >= 1,
    ach_estrategista_iniciante: isVictory && state.difficulty === 'iniciante',
    ach_estrategista_veterano: isVictory && state.difficulty === 'veterano',
    ach_estrategista_implacavel: isVictory && state.difficulty === 'implacavel',
    ach_caos_sobrevivente: isVictory && state.mode === 'caos',
    ach_desafio_diario: isVictory && state.mode === 'desafio_diario',
    ach_mestre_trafico: isVictory && state.playerFaction === 'trafico',
    ach_mestre_milicia: isVictory && state.playerFaction === 'milicia',
    ach_mestre_policia: isVictory && state.playerFaction === 'policia',
    ach_mestre_bicho: isVictory && state.playerFaction === 'bicho',
    ach_mestre_agiota: isVictory && state.playerFaction === 'agiota',
    ach_imperador_300: totalWinsAfter >= 3,
  };

  return ACHIEVEMENTS.filter((ach) => !already.has(ach.id) && Boolean(checks[ach.id]));
}

export function recordGameEndMeta(state: GameDataState): {
  meta: MetaProgressState;
  newlyUnlocked: AchievementDefinition[];
  legacyEarned: number;
  dailyRecord: DailyChallengeRecord | null;
} {
  const prev = loadMetaProgress();
  const isVictory = Boolean(state.endReason?.startsWith('victory'));
  const ownedCount = getPlayerTerritories(state).length;
  const netWorth = getNetWorth(state);

  const newlyUnlocked = evaluateRunAchievements(state, prev);
  const achievementBonus = newlyUnlocked.reduce((sum, a) => sum + a.rewardLegacy, 0);

  const runLegacy =
    15 +
    Math.floor(ownedCount / 3) +
    Math.min(25, Math.floor(state.week / 4)) +
    (isVictory ? 60 : 0) +
    (state.difficulty === 'implacavel' ? 20 : state.difficulty === 'veterano' ? 10 : 0) +
    (state.mode === 'caos' ? 15 : state.mode === 'desafio_diario' ? 20 : 0);

  const legacyEarned = runLegacy + achievementBonus;

  const prevFactionStats = prev.stats.byFaction[state.playerFaction] || {
    games: 0,
    wins: 0,
    bestWeeks: null,
  };
  const nextFactionBest =
    isVictory && (prevFactionStats.bestWeeks === null || state.week < prevFactionStats.bestWeeks)
      ? state.week
      : prevFactionStats.bestWeeks;
  const nextGlobalBest =
    isVictory && (prev.stats.bestWeeks === null || state.week < prev.stats.bestWeeks)
      ? state.week
      : prev.stats.bestWeeks;

  let dailyRecord: DailyChallengeRecord | null = null;
  let nextDailyLeaderboard = [...prev.dailyLeaderboard];
  if (state.mode === 'desafio_diario') {
    const dateKey = state.seed.startsWith('DESAFIO-')
      ? state.seed.replace('DESAFIO-', '')
      : getDailyChallengeConfig().dateKey;
    const score =
      (isVictory ? 5000 : 1000) +
      ownedCount * 40 +
      Math.max(0, Math.round(netWorth / 2000)) +
      (isVictory ? Math.max(0, (160 - state.week) * 25) : state.week * 10);

    dailyRecord = {
      dateKey,
      seed: state.seed,
      factionId: state.playerFaction,
      difficulty: state.difficulty,
      weeks: state.week,
      territoriesCount: ownedCount,
      netWorth,
      victory: isVictory,
      score,
    };

    nextDailyLeaderboard = [dailyRecord, ...nextDailyLeaderboard]
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
  }

  const nextMeta: MetaProgressState = {
    legacyPoints: prev.legacyPoints + legacyEarned,
    unlockedPerks: prev.unlockedPerks,
    unlockedAchievements: [
      ...prev.unlockedAchievements,
      ...newlyUnlocked.map((a) => a.id),
    ],
    stats: {
      totalGames: prev.stats.totalGames + 1,
      victories: prev.stats.victories + (isVictory ? 1 : 0),
      defeats: prev.stats.defeats + (isVictory ? 0 : 1),
      bestWeeks: nextGlobalBest,
      bestNetWorth: Math.max(prev.stats.bestNetWorth, Math.round(netWorth)),
      territoriesConqueredTotal: prev.stats.territoriesConqueredTotal + ownedCount,
      byFaction: {
        ...prev.stats.byFaction,
        [state.playerFaction]: {
          games: prevFactionStats.games + 1,
          wins: prevFactionStats.wins + (isVictory ? 1 : 0),
          bestWeeks: nextFactionBest,
        },
      },
    },
    dailyLeaderboard: nextDailyLeaderboard,
  };

  saveMetaProgress(nextMeta);
  return { meta: nextMeta, newlyUnlocked, legacyEarned, dailyRecord };
}

export function generateWeeklyObjectives(
  state: GameDataState,
  rng: SeededRng
): WeeklyObjective[] {
  const weekNum = state.week;
  const highHeat = state.heat >= 45;
  const richCash = state.cash >= 10000;

  const pool: Array<Omit<WeeklyObjective, 'id' | 'progress' | 'completed'>> = [
    {
      title: 'Avanço Territorial',
      description: 'Conquiste 1 território nesta semana.',
      metric: 'conquer',
      target: 1,
      rewardCash: 3200,
      rewardRespect: 3,
      rewardHeat: 0,
    },
    {
      title: 'Ofensiva Dupla',
      description: 'Vença 2 batalhas ofensivas nesta semana.',
      metric: 'win_battles',
      target: 2,
      rewardCash: 5500,
      rewardRespect: 5,
      rewardHeat: -2,
    },
    {
      title: 'Reforço de Tropa',
      description: 'Recrute pelo menos 5 soldados nesta semana.',
      metric: 'recruit',
      target: 5,
      rewardCash: 2200,
      rewardRespect: 2,
      rewardHeat: 0,
    },
    {
      title: 'Contenção & Base',
      description: 'Fortifique ou construa estrutura em 1 território.',
      metric: 'fortify_or_build',
      target: 1,
      rewardCash: 2600,
      rewardRespect: 3,
      rewardHeat: -2,
    },
    {
      title: 'Olhos na Cidade',
      description: 'Realize 1 infiltração de espionagem em facção rival.',
      metric: 'espionage',
      target: 1,
      rewardCash: 3400,
      rewardRespect: 2,
      rewardHeat: -1,
    },
  ];

  if (richCash) {
    pool.push({
      title: 'Esquentar Malotes',
      description: 'Lave pelo menos R$ 6.000 em capital limpo nesta semana.',
      metric: 'launder',
      target: 6000,
      rewardCash: 2800,
      rewardRespect: 3,
      rewardHeat: -4,
    });
  }

  if (highHeat) {
    pool.push({
      title: 'Apagar Incêndios',
      description: 'Reduza pelo menos 8% de Calor (arrego ou esfriamento).',
      metric: 'reduce_heat',
      target: 8,
      rewardCash: 3600,
      rewardRespect: 2,
      rewardHeat: -4,
    });
  }

  // Deterministically shuffle pool using SeededRng and pick 3 distinct metrics
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i -= 1) {
    const j = rng.range(0, i);
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  return shuffled.slice(0, 3).map((item, idx) => ({
    ...item,
    id: `obj-w${weekNum}-${idx}-${item.metric}`,
    progress: 0,
    completed: false,
  }));
}

export function getMetricValueFromTurnStats(
  metric: WeeklyObjective['metric'],
  turnStats: TurnStats
): number {
  switch (metric) {
    case 'conquer':
      return turnStats.conqueredNames.length;
    case 'win_battles':
      return turnStats.battlesWonThisTurn || turnStats.conqueredNames.length;
    case 'recruit':
      return turnStats.soldiersRecruited;
    case 'launder':
      return turnStats.launderedAmount || 0;
    case 'fortify_or_build':
      return turnStats.fortifyBuildCount || 0;
    case 'espionage':
      return turnStats.espionageCount || 0;
    case 'reduce_heat':
      return turnStats.heatReducedAmount || 0;
    default:
      return 0;
  }
}

export function syncWeeklyObjectivesProgress(
  objectives: WeeklyObjective[] | undefined,
  turnStats: TurnStats
): WeeklyObjective[] {
  if (!objectives || objectives.length === 0) return [];
  return objectives.map((obj) => {
    const progress = Math.min(obj.target, getMetricValueFromTurnStats(obj.metric, turnStats));
    return {
      ...obj,
      progress,
      completed: obj.completed || progress >= obj.target,
    };
  });
}

export function evaluateFactionChapterUnlock(state: GameDataState): {
  unlockedChapter: FactionChapterDefinition | null;
} {
  const chapters = FACTION_CHAPTERS[state.playerFaction] || [];
  const currentChapter = state.chapterProgress || 1;
  const ownedCount = getPlayerTerritories(state).length;
  const nextChapter = chapters.find((ch) => ch.chapter === currentChapter + 1);
  if (!nextChapter) return { unlockedChapter: null };

  const meetsWeek = state.week >= nextChapter.minWeek;
  const meetsTerr = ownedCount >= nextChapter.minTerritories;
  const meetsRespect = state.respect >= nextChapter.minRespect;
  const meetsNet =
    nextChapter.minNetWorth === undefined || getNetWorth(state) >= nextChapter.minNetWorth;

  if (meetsWeek && meetsTerr && meetsRespect && meetsNet) {
    return { unlockedChapter: nextChapter };
  }
  return { unlockedChapter: null };
}

export function recordEpicMoment(
  existing: EpicMoment[] | undefined,
  moment: EpicMoment
): EpicMoment[] {
  const list = [...(existing || []), moment];
  return list
    .sort((a, b) => b.impactScore - a.impactScore || b.week - a.week)
    .slice(0, 10);
}

export function buildNextTurnHook(
  state: GameDataState,
  nextWeek: number,
  nextWeekAlerts: string[],
  pendingEventTitle?: string
): string {
  if (state.pendingThreats.length > 0) {
    const first = state.pendingThreats[0];
    const targetName =
      state.territories.find((t) => t.id === first.targetTerritoryId)?.name || 'uma divisa';
    return `Próxima semana: ${state.rivals[first.attackerFactionId]?.bossNickname || 'Rival'} arma ataque contra ${targetName}.`;
  }
  if (state.politics.weeksUntilElection <= 2) {
    return `Próxima semana: eleição estadual em ${state.politics.weeksUntilElection} semana(s) vai mudar a pressão policial.`;
  }
  const dueSoon = (state.delayedEvents || []).find((d) => d.triggerWeek <= nextWeek + 2);
  if (dueSoon) {
    return `Próxima semana: desdobramento de decisão antiga pode estourar a qualquer momento.`;
  }
  if (state.heat >= 70) {
    return `Próxima semana: Calor em ${state.heat}% — um deslize pode desencadear megaoperação.`;
  }
  if (nextWeekAlerts.length > 0) {
    return `Próxima semana: ${nextWeekAlerts[0]}`;
  }
  if (pendingEventTitle) {
    return `Próxima semana: "${pendingEventTitle}" aguarda sua decisão no comando.`;
  }
  const owned = getPlayerTerritories(state).length;
  const nextChapter = (FACTION_CHAPTERS[state.playerFaction] || []).find(
    (c) => c.chapter === (state.chapterProgress || 1) + 1
  );
  if (nextChapter && owned < nextChapter.minTerritories) {
    return `Próxima semana: faltam ${nextChapter.minTerritories - owned} territórios para o Capítulo ${nextChapter.chapter} (${nextChapter.title}).`;
  }
  return `Próxima semana: mercados girando ${formatBRL(Math.max(0, state.cash))} e novas oportunidades na rua.`;
}
