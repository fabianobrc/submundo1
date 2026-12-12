import { FACTIONS, getFactionMeta } from '../data/gameData';
import {
  DrugStock,
  FactionId,
  GameDataState,
  LogEntry,
  NewsItem,
  Territory,
  WeeklySnapshot,
  WeeklySummaryReport,
} from '../types/game';
import { processPoliceHeatRaidStep } from './combate';
import { generateWeeklyDrugPrices, getWeeklyProjection } from './economia';
import { selectWeeklyEventStep } from './eventos';
import { evaluateEndConditions } from './fim-de-jogo';
import { processFinanceTurnStep } from './financas';
import { clamp, formatBRL, getSectorStaffInfluence, makeLog, makeNews } from './helpers';
import {
  planNextWeekThreatsStep,
  processCoalitionStep,
  resolvePendingRivalAttacksStep,
  simulateRivalsTurnStep,
} from './ia-rivais';
import {
  buildNextTurnHook,
  evaluateFactionChapterUnlock,
  generateWeeklyObjectives,
  recordEpicMoment,
  syncWeeklyObjectivesProgress,
} from './meta';
import { processElectionTurnStep } from './politica';
import { createRng, SeededRng } from './rng';

export function applyWeeklyEconomyAndRecoveryStep(params: {
  state: GameDataState;
  nextWeek: number;
  rng: SeededRng;
}): {
  proj: ReturnType<typeof getWeeklyProjection>;
  drugStock: DrugStock;
  cash: number;
  heat: number;
  respect: number;
  soldiers: number;
  recoveredWounded: number;
  weapons: Record<string, number>;
  territories: Territory[];
  drugPrices: DrugStock;
  counterAttackBonus: Partial<Record<FactionId, number>>;
  logs: LogEntry[];
} {
  const { state, nextWeek, rng } = params;
  const proj = getWeeklyProjection(state);
  const logs: LogEntry[] = [];

  const drugStock: DrugStock = {
    maconha: Math.max(0, state.drugStock.maconha - proj.drugDemand.maconha),
    cocaina: Math.max(0, state.drugStock.cocaina - proj.drugDemand.cocaina),
    crack: Math.max(0, state.drugStock.crack - proj.drugDemand.crack),
  };

  const cash = state.cash + proj.netIncome;
  let heat = clamp(state.heat + proj.heatDelta, 0, 100);
  const respect = state.respect;
  const recoveredWounded = state.woundedSoldiers || 0;
  let soldiers = state.soldiers + recoveredWounded;
  const playerTerrCount = state.territories.filter((t) => t.owner === state.playerFaction).length;
  let comebackNote = '';
  if (playerTerrCount >= 1 && playerTerrCount <= 4 && soldiers < 12 && state.difficulty !== 'implacavel') {
    soldiers += 2;
    heat = clamp(heat - 3, 0, 100);
    comebackNote = '2 crias locais reforçaram a defesa do reduto (-3% Calor).';
  }
  const weapons = { ...state.weapons };

  const territories = state.territories.map((t) => {
    const extraCool =
      t.owner === state.playerFaction ? getSectorStaffInfluence(t).localHeatCooling : 0;
    return {
      ...t,
      localHeat: Math.max(0, t.localHeat - 3 - extraCool),
    };
  });

  const drugPrices = generateWeeklyDrugPrices(rng);

  if (recoveredWounded > 0) {
    logs.push(
      makeLog(
        nextWeek,
        'info',
        `${recoveredWounded} soldado(s) ferido(s) receberam alta e voltaram ao bonde ativo.`,
        rng
      )
    );
  }
  if (comebackNote) {
    logs.push(makeLog(nextWeek, 'info', comebackNote, rng));
  }

  logs.push(
    makeLog(
      nextWeek,
      proj.netIncome >= 0 ? 'income' : 'alert',
      `Semana ${state.week}: saldo líquido ${formatBRL(proj.netIncome)} (Territórios ${formatBRL(
        proj.territoryIncome
      )} + Negócios ${formatBRL(proj.businessesIncome + proj.prostitutionBonus + proj.fachadaIncome)} - Folha ${formatBRL(
        proj.upkeepCost
      )}).`,
      rng
    )
  );

  const counterAttackBonus: Partial<Record<FactionId, number>> = {};
  Object.entries(state.counterAttackBonus || {}).forEach(([k, v]) => {
    if (typeof v === 'number' && v >= nextWeek) {
      counterAttackBonus[k as FactionId] = v;
    }
  });

  return {
    proj,
    drugStock,
    cash,
    heat,
    respect,
    soldiers,
    recoveredWounded,
    weapons,
    territories,
    drugPrices,
    counterAttackBonus,
    logs,
  };
}

export function processMarketFluctuationStep(params: {
  nextWeek: number;
  prices: DrugStock;
  isChaos?: boolean;
  rng: SeededRng;
}): {
  prices: DrugStock;
  news: NewsItem[];
} {
  const { nextWeek, prices, isChaos, rng } = params;
  const news: NewsItem[] = [];
  let nextPrices = { ...prices };

  if (rng.next() < (isChaos ? 0.55 : 0.35)) {
    const spike = rng.next() < 0.5;
    if (spike) {
      const mult = isChaos ? 1.44 : 1.32;
      nextPrices = {
        ...nextPrices,
        cocaina: Math.round(nextPrices.cocaina * mult),
      };
      news.push(
        makeNews(
          nextWeek,
          'Economia',
          `Apreensão na fronteira faz preço da Cocaína disparar +${Math.round((mult - 1) * 100)}%`,
          'Fornecedores locais estão segurando mercadoria, elevando a cotação por quilo para quem compra no Rio.',
          `Cocaína no atacado subiu para ${formatBRL(nextPrices.cocaina)}/kg`,
          false,
          rng
        )
      );
    } else {
      const mMult = isChaos ? 0.64 : 0.72;
      const cMult = isChaos ? 0.68 : 0.78;
      nextPrices = {
        ...nextPrices,
        maconha: Math.round(nextPrices.maconha * mMult),
        crack: Math.round(nextPrices.crack * cMult),
      };
      news.push(
        makeNews(
          nextWeek,
          'Economia',
          'Superoferta no atacado derruba preços de Maconha e Crack na cidade',
          'Grandes comboios chegaram sem interceptação, tornando a reposição de estoque mais barata esta semana.',
          `Maconha a ${formatBRL(nextPrices.maconha)}/kg · Crack a ${formatBRL(nextPrices.crack)}/kg`,
          false,
          rng
        )
      );
    }
  }

  return { prices: nextPrices, news };
}

export function finalizeWeeklySnapshotStep(params: {
  state: GameDataState;
  nextWeek: number;
  startCash: number;
  startRespect: number;
  startHeat: number;
  nextCash: number;
  nextCleanCash: number;
  nextRespect: number;
  nextHeat: number;
  proj: ReturnType<typeof getWeeklyProjection>;
  cleanYield: number;
  offshoreYield: number;
  loansIncome: number;
  cryptoGain: number;
  debtInterest: number;
  territoriesGained: string[];
  territoriesLost: string[];
  attacksSuffered: WeeklySummaryReport['attacksSuffered'];
  soldiersLostInBattles: number;
  soldiersWoundedInBattles: number;
  soldiersImprisonedInBattles: number;
  recoveredWounded: number;
  importantDeaths: string[];
  newNews: NewsItem[];
  nextWeekAlerts: string[];
  completedObjectives?: string[];
  unlockedChapterTitle?: string;
  nextWeekHook?: string;
}): {
  grossRevenue: number;
  snapshot: WeeklySnapshot;
  weeklySummary: WeeklySummaryReport;
} {
  const {
    state,
    nextWeek,
    startCash,
    startRespect,
    startHeat,
    nextCash,
    nextCleanCash,
    nextRespect,
    nextHeat,
    proj,
    cleanYield,
    offshoreYield,
    loansIncome,
    cryptoGain,
    debtInterest,
    territoriesGained,
    territoriesLost,
    attacksSuffered,
    soldiersLostInBattles,
    soldiersWoundedInBattles,
    soldiersImprisonedInBattles,
    recoveredWounded,
    importantDeaths,
    newNews,
    nextWeekAlerts,
    completedObjectives,
    unlockedChapterTitle,
    nextWeekHook,
  } = params;

  const grossRevenue =
    proj.territoryIncome +
    proj.businessesIncome +
    proj.fachadaIncome +
    proj.prostitutionBonus +
    cleanYield +
    offshoreYield +
    loansIncome +
    Math.max(0, cryptoGain);
  const totalExpenses = proj.upkeepCost + debtInterest + Math.abs(Math.min(0, cryptoGain));
  const totalNetProfit = grossRevenue - totalExpenses;

  const snapshot: WeeklySnapshot = {
    week: nextWeek,
    label: `Sem. ${nextWeek}`,
    cash: nextCash + nextCleanCash,
    cleanCash: nextCleanCash,
    dirtyCash: nextCash,
    respect: nextRespect,
    heat: nextHeat,
    revenue: grossRevenue,
    expenses: totalExpenses,
    netProfit: totalNetProfit,
  };

  const weeklySummary: WeeklySummaryReport = {
    week: nextWeek,
    territoriesGained,
    territoriesLost,
    attacksSuffered,
    cashDelta: nextCash - startCash,
    grossRevenue,
    totalExpenses,
    respectDelta: nextRespect - startRespect,
    heatDelta: nextHeat - startHeat,
    soldiersLost: (state.turnStats.soldiersLost || 0) + soldiersLostInBattles,
    soldiersWounded: (state.turnStats.soldiersWounded || 0) + soldiersWoundedInBattles,
    soldiersImprisoned: (state.turnStats.soldiersImprisoned || 0) + soldiersImprisonedInBattles,
    soldiersRecovered: recoveredWounded,
    soldiersRecruited: state.turnStats.soldiersRecruited,
    importantDeaths,
    headlines: newNews.map((n) => n.headline),
    nextWeekAlerts,
    completedObjectives,
    unlockedChapterTitle,
    nextWeekHook,
  };

  return { grossRevenue, snapshot, weeklySummary };
}

/**
 * Turn Orchestrator: executes 11 named, pure turn steps in deterministic sequence.
 */
export function advanceWeek(state: GameDataState): GameDataState {
  const rng = createRng(state.rngState);
  const nextWeek = state.week + 1;
  const startCash = state.cash;
  const startRespect = state.respect;
  const startHeat = state.heat;

  // Step 1: Weekly player economy, stock consumption, and wounded soldier recovery
  const step1 = applyWeeklyEconomyAndRecoveryStep({ state, nextWeek, rng });
  const newLogs: LogEntry[] = [...step1.logs];
  const newNews: NewsItem[] = [];

  // Step 2: Resolve mobilized rival attacks scheduled last week
  const step2 = resolvePendingRivalAttacksStep({
    state,
    nextWeek,
    territories: step1.territories,
    rivals: { ...state.rivals },
    soldiers: step1.soldiers,
    respect: step1.respect,
    weapons: step1.weapons,
    counterAttackBonus: step1.counterAttackBonus,
    rng,
  });
  newLogs.push(...step2.logs);
  newNews.push(...step2.news);

  // Step 3: Simulate all 14 rival bosses (AI decisions, growth, minor absorption, betrayal)
  const step3 = simulateRivalsTurnStep({
    state,
    nextWeek,
    territories: step2.territories,
    rivals: step2.rivals,
    cash: step1.cash,
    heat: step1.heat,
    politics: state.politics,
    rng,
  });
  newLogs.push(...step3.logs);
  newNews.push(...step3.news);

  // Step 4: Evaluate rival coalition formation / expiration
  const step4 = processCoalitionStep({
    state,
    nextWeek,
    territories: step3.territories,
    rivals: step3.rivals,
    rng,
  });
  newLogs.push(...step4.logs);
  newNews.push(...step4.news);

  // Step 5: Advance city election cycle
  const step5 = processElectionTurnStep(state.politics, nextWeek, rng);
  newNews.push(...step5.news);

  // Step 6: Wholesale drug market fluctuations
  const step6 = processMarketFluctuationStep({
    nextWeek,
    prices: step1.drugPrices,
    isChaos: state.mode === 'caos',
    rng,
  });
  newNews.push(...step6.news);

  // Step 7: Autonomous Police heat raids when Heat >= 78
  const step7 = processPoliceHeatRaidStep({
    state,
    nextWeek,
    territories: step3.territories,
    heat: step3.heat,
    respect: step2.respect,
    soldiers: step2.soldiers,
    weapons: step2.weapons,
    rng,
  });
  newLogs.push(...step7.logs);
  newNews.push(...step7.news);

  // Step 8: Select ally request, boss proposal, protection request, delayed chain, or street event
  const step8 = selectWeeklyEventStep({
    state,
    rivals: step4.rivals,
    territories: step7.territories,
    bossProposalQueue: step3.bossProposalQueue,
    heat: step7.heat,
    nextWeek,
    rng,
  });
  const pendingEvent = step8.event;

  // Step 9: Advanced finance turn processing (laundering, offshore, crypto, loans, COAF heat)
  const step9 = processFinanceTurnStep({
    state,
    nextWeek,
    cash: step3.cash,
    heat: step7.heat,
    territories: step7.territories,
    rng,
  });
  newLogs.push(...step9.logs);

  // Step 9.5: Evaluate completed weekly objectives + narrative faction chapters + epic moments
  let postObjCash = step9.cash;
  let postObjRespect = step7.respect;
  let postObjHeat = step9.heat;
  let postObjSoldiers = step7.soldiers;
  const completedObjectives: string[] = [];

  const syncedObjectives = syncWeeklyObjectivesProgress(state.weeklyObjectives, state.turnStats);
  syncedObjectives.forEach((obj) => {
    if (obj.completed) {
      postObjCash += obj.rewardCash;
      postObjRespect = clamp(postObjRespect + obj.rewardRespect, 0, 100);
      postObjHeat = clamp(postObjHeat + obj.rewardHeat, 0, 100);
      completedObjectives.push(`${obj.title} (+${formatBRL(obj.rewardCash)})`);
      newLogs.push(
        makeLog(
          nextWeek,
          'income',
          `Objetivo semanal concluído: ${obj.title} (+${formatBRL(obj.rewardCash)}, +${obj.rewardRespect} Respeito${
            obj.rewardHeat < 0 ? `, ${obj.rewardHeat}% Calor` : ''
          }).`,
          rng
        )
      );
    }
  });

  let nextChapterProgress = state.chapterProgress || 1;
  let unlockedChapterTitle: string | undefined;
  let nextEpicMoments = state.epicMoments || [];

  const chapterCheck = evaluateFactionChapterUnlock({
    ...state,
    week: nextWeek,
    territories: step7.territories,
    respect: postObjRespect,
    cash: postObjCash,
    finance: step9.finance,
    chapterProgress: nextChapterProgress,
  });

  if (chapterCheck.unlockedChapter) {
    const ch = chapterCheck.unlockedChapter;
    nextChapterProgress = ch.chapter;
    unlockedChapterTitle = `Capítulo ${ch.chapter}: ${ch.title}`;
    postObjCash += ch.bonusCash;
    postObjRespect = clamp(postObjRespect + ch.bonusRespect, 0, 100);
    postObjSoldiers += ch.bonusSoldiers || 0;
    const fName = FACTIONS[state.playerFaction].name;

    newNews.push(
      makeNews(
        nextWeek,
        'Economia',
        `${fName} entra em nova fase: ${ch.title}`,
        ch.narrative,
        `Capítulo ${ch.chapter} desbloqueado (+${formatBRL(ch.bonusCash)}, +${ch.bonusRespect} Respeito)`,
        true,
        rng
      )
    );
    newLogs.push(
      makeLog(
        nextWeek,
        'event',
        `Capítulo ${ch.chapter} desbloqueado — ${ch.title}: ${ch.narrative}`,
        rng
      )
    );
    nextEpicMoments = recordEpicMoment(nextEpicMoments, {
      week: nextWeek,
      title: `Capítulo ${ch.chapter}: ${ch.title}`,
      detail: ch.narrative,
      impactScore: 82 + ch.chapter * 3,
    });
  }

  // Record notable defensive epic moment if player held off a critical attack
  const heldCritical = step2.attacksSuffered.find(
    (atk) => atk.outcome === 'defended' && (atk.riskAtExecution === 'Crítico' || atk.riskAtExecution === 'Alto')
  );
  if (heldCritical) {
    nextEpicMoments = recordEpicMoment(nextEpicMoments, {
      week: nextWeek,
      title: `Defesa heróica de ${heldCritical.territoryName}`,
      detail: `Resistiu ao cerco (${heldCritical.riskAtExecution}) de ${getFactionMeta(heldCritical.attackerFactionId).name}.`,
      impactScore: 78,
    });
  }

  // Step 10: Plan next week's visible mobilized rival threats & operational alerts
  const step10 = planNextWeekThreatsStep({
    state,
    nextWeek,
    territories: step7.territories,
    rivals: step4.rivals,
    politics: step5.politics,
    coalition: step4.coalition,
    heat: postObjHeat,
    rng,
  });
  newLogs.push(...step10.logs);

  const nextWeekAlerts = [...step10.nextWeekAlerts];
  if (step4.coalition?.active) {
    nextWeekAlerts.push(
      `Coalizão ativa (${step4.coalition.weeksRemaining} sem.): ${step4.coalition.memberIds
        .map((id) => getFactionMeta(id).name)
        .join(', ')}.`
    );
  }
  if (postObjHeat >= 75) {
    nextWeekAlerts.push(`Calor crítico (${postObjHeat}%): risco elevado de megaoperação policial.`);
  }
  if (postObjCash > 45000) {
    nextWeekAlerts.push(`Excesso de dinheiro vivo (${formatBRL(postObjCash)}): lave para evitar alerta do COAF.`);
  }

  const nextWeekHook = buildNextTurnHook(
    {
      ...state,
      week: nextWeek,
      cash: postObjCash,
      heat: postObjHeat,
      respect: postObjRespect,
      territories: step7.territories,
      rivals: step10.rivals,
      politics: step5.politics,
      pendingThreats: step10.pendingThreats,
      delayedEvents: step8.remainingDelayedEvents,
      chapterProgress: nextChapterProgress,
    },
    nextWeek,
    nextWeekAlerts,
    pendingEvent?.title
  );

  // Step 11: Finalize financial snapshot, weekly summary report, fresh weekly objectives, and action cap
  const attacksSuffered = [...step2.attacksSuffered, ...step7.attacksSuffered];
  const territoriesGained = [...state.turnStats.conqueredNames];
  const territoriesLost = [
    ...state.turnStats.lostNames,
    ...step2.territoriesLost,
    ...step7.territoriesLost,
  ];
  const soldiersLostInBattles = step2.soldiersLost + step7.soldiersLost;
  const soldiersWoundedInBattles = step2.soldiersWounded;
  const soldiersImprisonedInBattles = step2.soldiersImprisoned + step7.soldiersImprisoned;
  const importantDeaths = [...(state.turnStats.importantDeaths || []), ...step3.importantDeaths];

  const step11 = finalizeWeeklySnapshotStep({
    state,
    nextWeek,
    startCash,
    startRespect,
    startHeat,
    nextCash: postObjCash,
    nextCleanCash: step9.finance.cleanCash,
    nextRespect: postObjRespect,
    nextHeat: postObjHeat,
    proj: step1.proj,
    cleanYield: step9.cleanYield,
    offshoreYield: step9.offshoreYield,
    loansIncome: step9.loansIncome,
    cryptoGain: step9.cryptoGain,
    debtInterest: step9.debtInterest,
    territoriesGained,
    territoriesLost,
    attacksSuffered,
    soldiersLostInBattles,
    soldiersWoundedInBattles,
    soldiersImprisonedInBattles,
    recoveredWounded: step1.recoveredWounded,
    importantDeaths,
    newNews,
    nextWeekAlerts,
    completedObjectives,
    unlockedChapterTitle,
    nextWeekHook,
  });

  const ownedAfter = step7.territories.filter((t) => t.owner === state.playerFaction).length;
  const maxActions = ownedAfter >= 95 ? 5 : ownedAfter >= 45 ? 4 : 3;

  const freshWeeklyObjectives = generateWeeklyObjectives(
    {
      ...state,
      week: nextWeek,
      cash: postObjCash,
      heat: postObjHeat,
      respect: postObjRespect,
    },
    rng
  );

  const nextState: GameDataState = {
    ...state,
    rngState: rng.state(),
    phase: pendingEvent ? 'EVENT_MODAL' : 'PLAYING',
    week: nextWeek,
    cash: postObjCash,
    respect: postObjRespect,
    heat: postObjHeat,
    soldiers: postObjSoldiers,
    woundedSoldiers: soldiersWoundedInBattles,
    imprisonedSoldiers: (state.imprisonedSoldiers || 0) + soldiersImprisonedInBattles,
    weapons: step7.weapons,
    drugStock: step1.drugStock,
    drugPrices: step6.prices,
    actionsRemaining: maxActions,
    maxActionsPerTurn: maxActions,
    territories: step7.territories,
    rivals: step10.rivals,
    politics: step5.politics,
    finance: step9.finance,
    weeklyHistory: [...state.weeklyHistory, step11.snapshot].slice(-36),
    newsFeed: [...newNews, ...state.newsFeed].slice(0, 60),
    unreadNewsCount: state.mainView === 'noticias' ? 0 : state.unreadNewsCount + newNews.length,
    pendingEvent,
    delayedEvents: step8.remainingDelayedEvents,
    weeklyObjectives: freshWeeklyObjectives,
    chapterProgress: nextChapterProgress,
    epicMoments: nextEpicMoments,
    nextTurnHook: nextWeekHook,
    lastCapturedTerritoryId: null,
    lastEventOutcome: null,
    lastActionResult: null,
    pendingThreats: step10.pendingThreats,
    coalition: step4.coalition,
    counterAttackBonus: step2.counterAttackBonus,
    weeklySummary: step11.weeklySummary,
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
    totalCashEarned: state.totalCashEarned + Math.max(0, step11.grossRevenue),
    logs: [...newLogs, ...state.logs].slice(0, 80),
  };

  return evaluateEndConditions(nextState);
}
