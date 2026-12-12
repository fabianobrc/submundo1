import {
  ALL_FACTION_IDS,
  ASSASSINATION_CONTRACTS,
  DIFFICULTY_CONFIG,
  FACTIONS,
  TERRITORY_BUSINESSES,
  WEAPON_ITEMS,
  getFactionMeta,
} from '../data/gameData';
import { FACTION_BOSSES } from '../data/bosses';
import {
  ActionResultConsequence,
  FactionId,
  GameDataState,
  LogEntry,
  NewsItem,
  Territory,
  WeeklyAttackResult,
} from '../types/game';
import { evaluateEndConditions } from './fim-de-jogo';
import {
  applyWeaponLoss,
  captureRandomWeapon,
  clamp,
  createDefaultBossMemory,
  formatBRL,
  getPlayerPower,
  getSectorStaffInfluence,
  isAdjacentToPlayer,
  makeActionResult,
  makeLog,
  makeNews,
  pickBossQuote,
} from './helpers';
import { recordEpicMoment, syncWeeklyObjectivesProgress } from './meta';
import { createRng, SeededRng } from './rng';

export function getSquadAttackPower(state: GameDataState, soldiersSent: number): number {
  const safeSoldiers = clamp(soldiersSent, 0, state.soldiers);
  if (safeSoldiers === 0) return 0;

  let weaponBonus = 0;
  let slotsRemaining = safeSoldiers;

  const sortedWeapons = [...WEAPON_ITEMS].sort((a, b) => b.powerPerUnit - a.powerPerUnit);
  sortedWeapons.forEach((w) => {
    if (slotsRemaining <= 0) return;
    const qty = state.weapons[w.id] || 0;
    if (qty <= 0) return;
    const maxSupported = qty * w.soldiersSupported;
    const usedSlots = Math.min(slotsRemaining, maxSupported);
    const unitsUsed = Math.ceil(usedSlots / w.soldiersSupported);
    weaponBonus += unitsUsed * w.powerPerUnit * 0.65;
    slotsRemaining -= usedSlots;
  });

  const respectBonus = Math.floor(state.respect / 18);
  return Math.max(2, Math.round(safeSoldiers + weaponBonus + respectBonus));
}

export function calculateInvasionOdds(
  state: GameDataState,
  territory: Territory,
  soldiersToSend?: number
): {
  winChance: number;
  cost: number;
  heatGain: number;
  adjacent: boolean;
  effectiveDefense: number;
  attackPower: number;
  soldiersUsed: number;
  hasCounterAttackBonus: boolean;
  adjacentStaffBonus: number;
} {
  const diff = DIFFICULTY_CONFIG[state.difficulty];
  const soldiersUsed = clamp(
    soldiersToSend ?? Math.min(state.soldiers, Math.max(4, Math.ceil(state.soldiers * 0.6))),
    0,
    state.soldiers
  );
  const adjacent = isAdjacentToPlayer(state, territory);
  const adjacentStaffBonus = Math.min(
    15,
    territory.neighbors.reduce((acc, nId) => {
      const nTerr = state.territories.find((t) => t.id === nId);
      if (!nTerr || nTerr.owner !== state.playerFaction) return acc;
      return acc + getSectorStaffInfluence(nTerr).adjacentAttackBonus;
    }, 0)
  );
  const attackPower =
    soldiersUsed > 0 ? getSquadAttackPower(state, soldiersUsed) + adjacentStaffBonus : 0;

  let moraleOffset = 0;
  let weakenedOffset = 0;
  if (territory.owner !== 'neutro') {
    const rival = state.rivals[territory.owner];
    if (rival) {
      if (rival.weakenedWeeks > 0) weakenedOffset = -4;
      if (rival.morale < 45) moraleOffset = -2;
      else if (rival.morale >= 85) moraleOffset = 2;
    }
  }

  const ownedCount = state.territories.filter((t) => t.owner === state.playerFaction).length;
  const antiSnowballDef = ownedCount >= 30 ? Math.min(9, Math.floor((ownedCount - 24) / 10)) : 0;

  const effectiveDefense = Math.max(
    4,
    territory.defense +
      (territory.hasStructure ? 3 : 0) +
      (territory.owner !== 'neutro' ? diff.enemyDefBonus : Math.floor(Math.max(0, diff.enemyDefBonus) * 0.5)) +
      antiSnowballDef +
      weakenedOffset +
      moraleOffset
  );

  const hasCounterAttackBonus =
    territory.owner !== 'neutro' &&
    (state.counterAttackBonus?.[territory.owner] || 0) >= state.week;

  let ratioBonus = (attackPower - effectiveDefense) * 2.8;
  if (!adjacent) ratioBonus -= 16;
  if (hasCounterAttackBonus) ratioBonus += 14;

  const winChance = soldiersUsed < 3 ? 0 : clamp(Math.round(52 + ratioBonus), 10, 92);
  const rawCost = 750 + soldiersUsed * 55 + (adjacent ? 0 : 900);
  const cost = hasCounterAttackBonus ? Math.round(rawCost * 0.6) : rawCost;
  const baseHeatGain = territory.owner === 'neutro' ? 3 : 4;
  const heatGain = Math.max(1, Math.round(baseHeatGain * diff.heatMult));

  return {
    winChance,
    cost,
    heatGain,
    adjacent,
    effectiveDefense,
    attackPower,
    soldiersUsed,
    hasCounterAttackBonus,
    adjacentStaffBonus,
  };
}

export function attemptTerritoryInvasion(
  state: GameDataState,
  territoryId: string,
  soldiersToSend: number
): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner === state.playerFaction) return state;

  const odds = calculateInvasionOdds(state, target, soldiersToSend);
  if (odds.soldiersUsed < 3 || state.cash < odds.cost) return state;

  const rng = createRng(state.rngState);
  const roll = rng.next() * 100;
  const won = roll <= odds.winChance;
  const previousOwner = target.owner;

  const armorProtection = Math.min(2, Math.floor((state.weapons.colete_tatico || 0) / 5));
  let dead = 0;
  let wounded = 0;
  let imprisoned = 0;

  if (won) {
    dead = Math.max(0, (odds.winChance > 75 ? 1 : 2) - armorProtection);
    const remAfterDead = Math.max(0, odds.soldiersUsed - dead);
    wounded = odds.winChance < 80 && remAfterDead > 0 ? Math.min(remAfterDead, odds.winChance < 55 ? 2 : 1) : 0;
    const remAfterWound = Math.max(0, remAfterDead - wounded);
    imprisoned = previousOwner === 'policia' && odds.winChance < 66 && remAfterWound > 0 ? 1 : 0;
  } else {
    dead = Math.min(odds.soldiersUsed, Math.max(1, 3 - armorProtection));
    const remAfterDead = Math.max(0, odds.soldiersUsed - dead);
    wounded = remAfterDead > 0 ? Math.min(remAfterDead, odds.winChance < 38 ? 2 : 1) : 0;
    const remAfterWound = Math.max(0, remAfterDead - wounded);
    imprisoned =
      remAfterWound > 0 && (previousOwner === 'policia' || rng.next() < 0.4) ? 1 : 0;
  }

  const totalRemovedFromActive = Math.min(state.soldiers, dead + wounded + imprisoned);
  const actualDead = Math.min(dead, totalRemovedFromActive);
  const actualWounded = Math.min(wounded, Math.max(0, totalRemovedFromActive - actualDead));
  const actualImprisoned = Math.min(
    imprisoned,
    Math.max(0, totalRemovedFromActive - actualDead - actualWounded)
  );

  const enemyCasualties = won
    ? Math.max(2, Math.round(target.defense * 0.45 + odds.soldiersUsed * 0.25))
    : Math.max(1, Math.round(odds.soldiersUsed * 0.28));

  let nextWeapons = { ...state.weapons };
  let weaponsLostLabels: string[] = [];
  let weaponCapturedLabel: string | null = null;

  if (!won) {
    const lossUnits = odds.winChance < 42 ? 2 : 1;
    const wLoss = applyWeaponLoss(nextWeapons, lossUnits);
    nextWeapons = wLoss.nextWeapons;
    weaponsLostLabels = wLoss.lostLabels;
  } else if (previousOwner !== 'neutro' && rng.next() < 0.5) {
    const wGain = captureRandomWeapon(nextWeapons, previousOwner === 'policia', rng);
    nextWeapons = wGain.nextWeapons;
    weaponCapturedLabel = wGain.capturedLabel;
  }

  const enemyDefenseDamaged = !won && odds.soldiersUsed >= 8 && target.defense > 6;
  const newDefenseAfterWin = Math.max(8, target.defense - 2);
  const nextTerritories = state.territories.map((t) => {
    if (t.id !== territoryId) return t;
    if (won) {
      return {
        ...t,
        owner: state.playerFaction,
        hasStructure: false,
        businesses: [],
        staff: {},
        defense: newDefenseAfterWin,
        localHeat: clamp(t.localHeat + 12, 0, 100),
      };
    }
    return {
      ...t,
      defense: enemyDefenseDamaged ? t.defense - 1 : t.defense,
      localHeat: clamp(t.localHeat + 8, 0, 100),
    };
  });

  const nextRivals = { ...state.rivals };
  let bossSpeechLine = '';
  let eliminatedVictimNews: NewsItem | null = null;
  let enemyMoraleDelta = 0;
  let rivalEliminatedName: string | null = null;
  let counterAttackRiskMsg: string | null = null;

  if (previousOwner !== 'neutro' && nextRivals[previousOwner]) {
    const prevRival = nextRivals[previousOwner];
    const prevMem = prevRival.memory || createDefaultBossMemory(previousOwner, state.playerFaction);
    const attrs = prevRival.attributes || FACTION_BOSSES[previousOwner].baseAttributes;
    const retalBoost = Math.round(
      10 + attrs.vengeanceDrive * 0.2 + (target.baseIncome >= 1300 && attrs.greed >= 75 ? 6 : 0)
    );
    const bossNick = prevRival.bossNickname || FACTION_BOSSES[previousOwner].nickname;
    const prevMeta = getFactionMeta(previousOwner);
    const quote = pickBossQuote(previousOwner, won ? 'defeat' : 'defendWin', target.name, rng);
    bossSpeechLine = ` ${bossNick}: "${quote}"`;

    const remainingTerrs = nextTerritories.filter((t) => t.owner === previousOwner).length;
    const nowEliminated = won && remainingTerrs === 0;
    const nextMorale = nowEliminated
      ? 0
      : won
      ? clamp(prevRival.morale - 7, 15, 100)
      : clamp(prevRival.morale + 4, 15, 100);
    enemyMoraleDelta = nextMorale - prevRival.morale;

    nextRivals[previousOwner] = {
      ...prevRival,
      relation: 'Hostil',
      truceWeeks: 0,
      aggression: clamp(prevRival.aggression + retalBoost, 0, 100),
      retaliationUntilWeek: state.week + 3,
      morale: nextMorale,
      soldiers: nowEliminated ? 0 : Math.max(2, prevRival.soldiers - Math.min(prevRival.soldiers - 2, enemyCasualties)),
      eliminated: nowEliminated ? true : prevRival.eliminated,
      bossStatus: nowEliminated ? 'Eliminado' : prevRival.bossStatus,
      lastActionOnPlayer: nowEliminated
        ? `Perdeu o último reduto (${target.name}) e foi eliminada`
        : won
        ? `Perdeu ${target.name} para você · Prepara retaliação`
        : `Repeliu seu ataque em ${target.name}`,
      lastActionWeek: state.week,
      lastQuote: quote,
      memory: {
        ...prevMem,
        attacksFromPlayer: prevMem.attacksFromPlayer + 1,
        territoriesLostToPlayer: prevMem.territoriesLostToPlayer + (won ? 1 : 0),
        battlesLostVsPlayer: prevMem.battlesLostVsPlayer + (won ? 1 : 0),
        battlesWonVsPlayer: prevMem.battlesWonVsPlayer + (won ? 0 : 1),
        trust: clamp(prevMem.trust - (won ? 18 : 10), 0, 100),
        vengeance: clamp(
          prevMem.vengeance + (won ? Math.round(12 + attrs.vengeanceDrive * 0.18) : 10),
          0,
          100
        ),
      },
    };

    if (nowEliminated) {
      rivalEliminatedName = `${prevMeta.name} (${bossNick})`;
      eliminatedVictimNews = makeNews(
        state.week,
        'Morte',
        `${prevMeta.name} é eliminada do mapa após queda de ${target.name}`,
        `Sem nenhum território remanescente, a estrutura de ${bossNick} colapsou diante do avanço de ${FACTIONS[state.playerFaction].name}.`,
        `${prevMeta.name} eliminada definitivamente`,
        true,
        rng
      );
    } else {
      counterAttackRiskMsg = `Risco de retaliação de ${prevMeta.name} (${bossNick}) pelas próximas 3 semanas`;
    }
  }

  const respectDelta = won ? (actualDead + actualWounded >= 4 ? 5 : 4) : -4;
  const nextSoldiers = Math.max(0, state.soldiers - totalRemovedFromActive);
  const enemyLabel =
    previousOwner === 'neutro' ? 'Resistência Neutra' : getFactionMeta(previousOwner).name;

  const logMsg = won
    ? `Vitória em ${target.name} (${enemyLabel})! Enviados ${odds.soldiersUsed}, mortos ${actualDead}, feridos ${actualWounded}, presos ${actualImprisoned}. Calor +${odds.heatGain}%, Respeito +${respectDelta}.${bossSpeechLine}`
    : `Ataque repelido em ${target.name} (${enemyLabel}). Mortos ${actualDead}, feridos ${actualWounded}, presos ${actualImprisoned}. Calor +${odds.heatGain}%, Respeito ${respectDelta}.${bossSpeechLine}`;

  let nextNews = state.newsFeed;
  let unreadAdd = 0;
  if (eliminatedVictimNews) {
    nextNews = [eliminatedVictimNews, ...nextNews].slice(0, 60);
    unreadAdd += 1;
  } else if (won && previousOwner !== 'neutro') {
    const prevMeta = getFactionMeta(previousOwner);
    const bossNick = nextRivals[previousOwner]?.bossNickname || FACTION_BOSSES[previousOwner].nickname;
    const playerName = FACTIONS[state.playerFaction].name;
    nextNews = [
      makeNews(
        state.week,
        'Invasão',
        `${playerName} toma ${target.name} de ${bossNick} (${prevMeta.name})`,
        `Moradores relataram intenso tiroteio na região de ${target.zone}. ${bossNick} recuou e disparou: "${nextRivals[previousOwner].lastQuote}"`,
        `${target.name} anexado · Moral de ${prevMeta.name} ${enemyMoraleDelta}`,
        true,
        rng
      ),
      ...nextNews,
    ].slice(0, 60);
    unreadAdd += 1;
  }

  const nextPendingThreats = state.pendingThreats.filter((th) => {
    if (nextRivals[th.attackerFactionId]?.eliminated) return false;
    const stillStaging =
      nextTerritories.find((t) => t.id === th.stagingTerritoryId)?.owner === th.attackerFactionId;
    return stillStaging;
  });

  const battleTitle = won
    ? actualDead + actualWounded >= 4
      ? 'VITÓRIA SANGRENTA'
      : 'VITÓRIA'
    : 'ATAQUE REPELIDO';
  const battleSummary = won
    ? `Você tomou ${target.name} (${enemyLabel}). ${
        rivalEliminatedName ? `${rivalEliminatedName} foi eliminada do mapa!` : 'Setor sob sua bandeira.'
      }`
    : `Seus homens recuaram de ${target.name} diante da contenção de ${enemyLabel}.`;

  const consequences: ActionResultConsequence[] = [
    { label: `Custo da operação: -${formatBRL(odds.cost)}`, tone: 'neutral' },
    {
      label: won
        ? `Território conquistado (${target.name}) · Defesa inicial ${newDefenseAfterWin}`
        : `Território permanece com ${enemyLabel}${enemyDefenseDamaged ? ' (defesa inimiga abalada -1)' : ''}`,
      tone: won ? 'positive' : 'negative',
    },
    { label: `Calor +${odds.heatGain}% · Respeito ${respectDelta >= 0 ? `+${respectDelta}` : respectDelta}`, tone: won ? 'warning' : 'negative' },
    ...(previousOwner !== 'neutro'
      ? [
          {
            label: `Moral de ${enemyLabel}: ${enemyMoraleDelta >= 0 ? `+${enemyMoraleDelta}` : enemyMoraleDelta} · Relação: Hostil`,
            tone: enemyMoraleDelta < 0 ? ('positive' as const) : ('warning' as const),
          },
        ]
      : []),
    ...(weaponsLostLabels.length > 0
      ? [{ label: `Armas perdidas: ${weaponsLostLabels.join(', ')}`, tone: 'negative' as const }]
      : []),
    ...(weaponCapturedLabel
      ? [{ label: `Armas tomadas do inimigo: +${weaponCapturedLabel}`, tone: 'positive' as const }]
      : []),
    ...(actualWounded > 0
      ? [{ label: `${actualWounded} soldado(s) ferido(s) afastado(s) até a próxima semana`, tone: 'warning' as const }]
      : []),
    ...(actualImprisoned > 0
      ? [{ label: `${actualImprisoned} soldado(s) preso(s) saiu do efetivo ativo`, tone: 'negative' as const }]
      : []),
    ...(counterAttackRiskMsg
      ? [{ label: counterAttackRiskMsg, tone: 'warning' as const }]
      : []),
  ];

  const actionResult = makeActionResult(
    state.week,
    `Batalha em ${target.name}`,
    battleTitle,
    won ? 'success' : 'danger',
    battleSummary,
    consequences,
    {
      factionId: previousOwner !== 'neutro' ? previousOwner : undefined,
      metrics: [
        { label: 'Enviados', value: `${odds.soldiersUsed}`, tone: 'neutral' },
        { label: 'Mortos', value: `${actualDead}`, tone: actualDead > 0 ? 'negative' : 'neutral' },
        { label: 'Feridos', value: `${actualWounded}`, tone: actualWounded > 0 ? 'warning' : 'neutral' },
        { label: 'Presos', value: `${actualImprisoned}`, tone: actualImprisoned > 0 ? 'negative' : 'neutral' },
        { label: 'Baixas inim.', value: `~${enemyCasualties}`, tone: 'positive' },
      ],
      rng,
    }
  );

  const nextImportantDeaths = rivalEliminatedName
    ? [...state.turnStats.importantDeaths, `${rivalEliminatedName} (eliminada)`]
    : state.turnStats.importantDeaths;

  const nextTurnStats = {
    ...state.turnStats,
    conqueredNames: won ? [...state.turnStats.conqueredNames, target.name] : state.turnStats.conqueredNames,
    battlesWonThisTurn: (state.turnStats.battlesWonThisTurn || 0) + (won ? 1 : 0),
    soldiersLost: state.turnStats.soldiersLost + actualDead,
    soldiersWounded: (state.turnStats.soldiersWounded || 0) + actualWounded,
    soldiersImprisoned: (state.turnStats.soldiersImprisoned || 0) + actualImprisoned,
    importantDeaths: nextImportantDeaths,
  };

  let nextEpicMoments = state.epicMoments || [];
  if (rivalEliminatedName) {
    nextEpicMoments = recordEpicMoment(nextEpicMoments, {
      week: state.week,
      title: `Queda de ${rivalEliminatedName}`,
      detail: `Você tomou ${target.name} e derrubou a facção definitivamente.`,
      impactScore: 95,
    });
  } else if (won && (target.baseIncome >= 1600 || odds.winChance <= 42)) {
    nextEpicMoments = recordEpicMoment(nextEpicMoments, {
      week: state.week,
      title: `Conquista épica de ${target.name}`,
      detail: `Vitória improvável (${odds.winChance}% de chance) contra ${enemyLabel}.`,
      impactScore: 70,
    });
  }

  const updated: GameDataState = {
    ...state,
    rngState: rng.state(),
    cash: state.cash - odds.cost,
    soldiers: nextSoldiers,
    woundedSoldiers: (state.woundedSoldiers || 0) + actualWounded,
    imprisonedSoldiers: (state.imprisonedSoldiers || 0) + actualImprisoned,
    weapons: nextWeapons,
    respect: clamp(state.respect + respectDelta, 0, 100),
    heat: clamp(state.heat + odds.heatGain, 0, 100),
    actionsRemaining: state.actionsRemaining - 1,
    territories: nextTerritories,
    rivals: nextRivals,
    pendingThreats: nextPendingThreats,
    lastActionResult: actionResult,
    lastCapturedTerritoryId: won ? target.id : state.lastCapturedTerritoryId,
    epicMoments: nextEpicMoments,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    turnStats: nextTurnStats,
    newsFeed: nextNews,
    unreadNewsCount: state.unreadNewsCount + unreadAdd,
    battlesWon: state.battlesWon + (won ? 1 : 0),
    logs: [makeLog(state.week, won ? 'combat' : 'alert', logMsg, rng), ...state.logs].slice(0, 80),
  };

  return evaluateEndConditions(updated);
}

export function blitzBorderTerritories(state: GameDataState, originTerritoryId: string): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const origin = state.territories.find((t) => t.id === originTerritoryId);
  if (!origin || origin.owner !== state.playerFaction) return state;

  const candidates = origin.neighbors
    .map((nId) => state.territories.find((t) => t.id === nId))
    .filter((t): t is Territory => Boolean(t && t.owner !== state.playerFaction))
    .slice(0, 3);

  if (candidates.length === 0 || state.soldiers < 6) return state;

  const perTargetSoldiers = Math.max(3, Math.floor(state.soldiers / candidates.length));
  const totalCost = candidates.reduce(
    (acc, t) => acc + calculateInvasionOdds(state, t, perTargetSoldiers).cost,
    0
  );
  if (state.cash < totalCost) return state;

  const rng = createRng(state.rngState);
  let conqueredCount = 0;
  let dead = 0;
  let wounded = 0;
  let imprisoned = 0;
  let enemyCasualties = 0;
  let heatGain = 0;
  const conqueredNames: string[] = [];
  const repelledNames: string[] = [];
  const attackedRivals = new Set<FactionId>();
  const nextRivals = { ...state.rivals };
  const conqueredIds = new Set<string>();

  candidates.forEach((target) => {
    const odds = calculateInvasionOdds(state, target, perTargetSoldiers);
    const won = rng.next() * 100 <= odds.winChance;
    heatGain += Math.ceil(odds.heatGain * 0.75);
    if (won) {
      conqueredCount += 1;
      conqueredIds.add(target.id);
      conqueredNames.push(target.name);
      enemyCasualties += Math.max(2, Math.round(target.defense * 0.4));
      if (odds.winChance <= 72) dead += 1;
      else if (odds.winChance <= 85) wounded += 1;
    } else {
      repelledNames.push(target.name);
      enemyCasualties += 1;
      dead += 1;
      if (rng.next() < 0.5) wounded += 1;
      if (target.owner === 'policia' && rng.next() < 0.45) imprisoned += 1;
    }
    if (target.owner !== 'neutro' && nextRivals[target.owner]) {
      attackedRivals.add(target.owner);
      const prevRival = nextRivals[target.owner];
      const prevMem = prevRival.memory || createDefaultBossMemory(target.owner, state.playerFaction);
      const quote = pickBossQuote(target.owner, won ? 'defeat' : 'defendWin', target.name, rng);
      nextRivals[target.owner] = {
        ...prevRival,
        relation: 'Hostil',
        truceWeeks: 0,
        aggression: clamp(prevRival.aggression + 18, 0, 100),
        retaliationUntilWeek: state.week + 3,
        morale: won ? clamp(prevRival.morale - 5, 15, 100) : prevRival.morale,
        soldiers: Math.max(2, prevRival.soldiers - (won ? 2 : 1)),
        lastActionOnPlayer: won ? `Sofreu avanço em ${target.name}` : `Resistiu ao avanço em ${target.name}`,
        lastActionWeek: state.week,
        lastQuote: quote,
        memory: {
          ...prevMem,
          attacksFromPlayer: prevMem.attacksFromPlayer + 1,
          territoriesLostToPlayer: prevMem.territoriesLostToPlayer + (won ? 1 : 0),
          battlesLostVsPlayer: prevMem.battlesLostVsPlayer + (won ? 1 : 0),
          battlesWonVsPlayer: prevMem.battlesWonVsPlayer + (won ? 0 : 1),
          trust: clamp(prevMem.trust - (won ? 15 : 8), 0, 100),
          vengeance: clamp(prevMem.vengeance + (won ? 16 : 8), 0, 100),
        },
      };
    }
  });

  const totalSent = Math.min(state.soldiers, perTargetSoldiers * candidates.length);
  const totalRemoved = Math.min(state.soldiers, dead + wounded + imprisoned);
  const actualDead = Math.min(dead, totalRemoved);
  const actualWounded = Math.min(wounded, Math.max(0, totalRemoved - actualDead));
  const actualImprisoned = Math.min(imprisoned, Math.max(0, totalRemoved - actualDead - actualWounded));

  let nextWeapons = { ...state.weapons };
  let weaponsLostLabels: string[] = [];
  if (repelledNames.length >= 2) {
    const wLoss = applyWeaponLoss(nextWeapons, 1);
    nextWeapons = wLoss.nextWeapons;
    weaponsLostLabels = wLoss.lostLabels;
  }

  const nextTerritories = state.territories.map((t) => {
    if (!conqueredIds.has(t.id)) return t;
    return {
      ...t,
      owner: state.playerFaction,
      hasStructure: false,
      businesses: [],
      staff: {},
      defense: Math.max(8, t.defense - 1),
      localHeat: clamp(t.localHeat + 10, 0, 100),
    };
  });

  let nextNews = state.newsFeed;
  let unreadAdd = 0;
  const eliminatedDeaths: string[] = [];

  ALL_FACTION_IDS.forEach((fId) => {
    if (fId === state.playerFaction) return;
    const r = nextRivals[fId];
    if (r && !r.eliminated && nextTerritories.every((t) => t.owner !== fId)) {
      const meta = getFactionMeta(fId);
      nextRivals[fId] = {
        ...r,
        eliminated: true,
        bossStatus: 'Eliminado',
        morale: 0,
        soldiers: 0,
        lastActionOnPlayer: 'Eliminada após ofensiva coordenada',
        lastActionWeek: state.week,
      };
      eliminatedDeaths.push(`${meta.name} (${r.bossNickname}) eliminada`);
      nextNews = [
        makeNews(
          state.week,
          'Morte',
          `${meta.name} cai após ofensiva relâmpago`,
          `Todos os redutos de ${r.bossNickname} foram tomados durante a operação de ${FACTIONS[state.playerFaction].name}.`,
          `${meta.name} eliminada do mapa`,
          true,
          rng
        ),
        ...nextNews,
      ].slice(0, 60);
      unreadAdd += 1;
    }
  });

  const respectDelta = conqueredCount * 3 - (candidates.length - conqueredCount);
  const logMsg =
    conqueredCount > 0
      ? `Blitz de ${origin.name}: tomados ${conqueredCount}/${candidates.length} setores (${conqueredNames.join(', ')}). Mortos ${actualDead}, feridos ${actualWounded}, presos ${actualImprisoned}.`
      : `Blitz de ${origin.name} repelida (${repelledNames.join(', ')}). Mortos ${actualDead}, feridos ${actualWounded}, presos ${actualImprisoned}.`;

  if (conqueredCount >= 2) {
    nextNews = [
      makeNews(
        state.week,
        'Invasão',
        `Ofensiva relâmpago de ${FACTIONS[state.playerFaction].name} expande domínio em ${origin.zone}`,
        `A partir de ${origin.name}, colunas armadas tomaram ${conqueredNames.join(', ')} em sequência.`,
        `${conqueredCount} setores conquistados`,
        true,
        rng
      ),
      ...nextNews,
    ].slice(0, 60);
    unreadAdd += 1;
  }

  const nextPendingThreats = state.pendingThreats.filter(
    (th) => !conqueredIds.has(th.stagingTerritoryId) && !nextRivals[th.attackerFactionId]?.eliminated
  );

  const blitzTitle =
    conqueredCount === candidates.length
      ? 'BLITZ VITORIOSA'
      : conqueredCount > 0
      ? 'BLITZ PARCIAL'
      : 'BLITZ REPELIDA';

  const actionResult = makeActionResult(
    state.week,
    `Blitz a partir de ${origin.name}`,
    blitzTitle,
    conqueredCount > 0 ? (repelledNames.length > 0 ? 'warning' : 'success') : 'danger',
    `Ataque coordenado em ${candidates.length} alvos vizinhos: ${conqueredCount} conquistado(s) e ${repelledNames.length} repelido(s).`,
    [
      { label: `Custo total da ofensiva: -${formatBRL(totalCost)}`, tone: 'neutral' },
      ...(conqueredNames.length > 0
        ? [{ label: `Conquistados: ${conqueredNames.join(', ')}`, tone: 'positive' as const }]
        : []),
      ...(repelledNames.length > 0
        ? [{ label: `Repelidos: ${repelledNames.join(', ')}`, tone: 'negative' as const }]
        : []),
      {
        label: `Calor +${heatGain}% · Respeito ${respectDelta >= 0 ? `+${respectDelta}` : respectDelta}`,
        tone: conqueredCount > 0 ? 'warning' : 'negative',
      },
      ...(weaponsLostLabels.length > 0
        ? [{ label: `Armas perdidas: ${weaponsLostLabels.join(', ')}`, tone: 'negative' as const }]
        : []),
      ...(attackedRivals.size > 0
        ? [
            {
              label: `Risco de contra-ataque: ${Array.from(attackedRivals)
                .map((id) => getFactionMeta(id).name)
                .join(', ')} em retaliação`,
              tone: 'warning' as const,
            },
          ]
        : []),
    ],
    {
      metrics: [
        { label: 'Enviados', value: `${totalSent}`, tone: 'neutral' },
        { label: 'Mortos', value: `${actualDead}`, tone: actualDead > 0 ? 'negative' : 'neutral' },
        { label: 'Feridos', value: `${actualWounded}`, tone: actualWounded > 0 ? 'warning' : 'neutral' },
        { label: 'Presos', value: `${actualImprisoned}`, tone: actualImprisoned > 0 ? 'negative' : 'neutral' },
        { label: 'Baixas inim.', value: `~${enemyCasualties}`, tone: 'positive' },
      ],
      rng,
    }
  );

  const blitzTurnStats = {
    ...state.turnStats,
    conqueredNames: [...state.turnStats.conqueredNames, ...conqueredNames],
    battlesWonThisTurn: (state.turnStats.battlesWonThisTurn || 0) + conqueredCount,
    soldiersLost: state.turnStats.soldiersLost + actualDead,
    soldiersWounded: (state.turnStats.soldiersWounded || 0) + actualWounded,
    soldiersImprisoned: (state.turnStats.soldiersImprisoned || 0) + actualImprisoned,
    importantDeaths: [...state.turnStats.importantDeaths, ...eliminatedDeaths],
  };

  let blitzEpicMoments = state.epicMoments || [];
  if (conqueredCount >= 2) {
    blitzEpicMoments = recordEpicMoment(blitzEpicMoments, {
      week: state.week,
      title: `Blitz relâmpago em ${origin.zone}`,
      detail: `${conqueredCount} setores tomados em sequência: ${conqueredNames.join(', ')}.`,
      impactScore: 75 + conqueredCount * 5,
    });
  }

  const lastCapId = conqueredIds.size > 0 ? Array.from(conqueredIds)[conqueredIds.size - 1] : state.lastCapturedTerritoryId;

  const updated: GameDataState = {
    ...state,
    rngState: rng.state(),
    cash: state.cash - totalCost,
    soldiers: Math.max(0, state.soldiers - totalRemoved),
    woundedSoldiers: (state.woundedSoldiers || 0) + actualWounded,
    imprisonedSoldiers: (state.imprisonedSoldiers || 0) + actualImprisoned,
    weapons: nextWeapons,
    respect: clamp(state.respect + respectDelta, 0, 100),
    heat: clamp(state.heat + heatGain, 0, 100),
    actionsRemaining: state.actionsRemaining - 1,
    territories: nextTerritories,
    rivals: nextRivals,
    pendingThreats: nextPendingThreats,
    lastActionResult: actionResult,
    lastCapturedTerritoryId: lastCapId,
    epicMoments: blitzEpicMoments,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, blitzTurnStats),
    turnStats: blitzTurnStats,
    newsFeed: nextNews,
    unreadNewsCount: state.unreadNewsCount + unreadAdd,
    battlesWon: state.battlesWon + conqueredCount,
    logs: [
      makeLog(state.week, conqueredCount > 0 ? 'combat' : 'alert', logMsg, rng),
      ...state.logs,
    ].slice(0, 80),
  };

  return evaluateEndConditions(updated);
}

export function orderAssassination(
  state: GameDataState,
  contractId: string,
  targetFactionId?: FactionId
): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const contract = ASSASSINATION_CONTRACTS.find((c) => c.id === contractId);
  if (!contract || state.cash < contract.cost) return state;

  const rng = createRng(state.rngState);
  const won = rng.next() * 100 <= contract.successChance;
  const nextRivals = { ...state.rivals };

  const targetRival =
    targetFactionId && nextRivals[targetFactionId] && !nextRivals[targetFactionId].eliminated
      ? nextRivals[targetFactionId]
      : undefined;
  const targetMeta = targetFactionId ? getFactionMeta(targetFactionId) : null;
  const bossDef = targetFactionId ? FACTION_BOSSES[targetFactionId] : null;

  const targetDisplayName =
    contract.weakensRivals && targetRival
      ? `${targetRival.bossName} ("${targetRival.bossNickname}")`
      : contract.targetRole;
  const targetFactionDisplay =
    contract.weakensRivals && targetMeta
      ? targetMeta.name
      : contract.id === 'eliminar_x9' || contract.id === 'eliminar_investigador'
      ? 'Forças de Investigação'
      : 'Operadores Internos';

  let ourDead = 0;
  let ourWounded = 0;
  let ourImprisoned = 0;
  let executorStatus = 'Executor escapou sem deixar rastros';
  let targetOutcomeText = 'Alvo morto na emboscada';

  const riskyContract = contract.id === 'eliminar_lider_rival' || contract.id === 'eliminar_investigador';

  if (won) {
    if (riskyContract && state.soldiers > 0 && rng.next() < 0.45) {
      ourDead = 1;
      executorStatus = 'Executor escapou sob tiroteio';
    } else if (state.soldiers > 0 && rng.next() < 0.25) {
      ourWounded = 1;
      executorStatus = 'Executor escapou ferido';
    }
  } else {
    const targetFateRoll = rng.next();
    targetOutcomeText =
      targetFateRoll < 0.38
        ? 'Alvo ficou ferido na emboscada'
        : targetFateRoll < 0.72
        ? 'Alvo fugiu sob escolta'
        : 'Alvo sobreviveu ileso';

    const execFateRoll = rng.next();
    if (execFateRoll < 0.45) {
      executorStatus = 'Executor foi preso pela escolta';
      if (state.soldiers > 0) ourImprisoned = 1;
      if (state.soldiers > 1) ourDead = 1;
    } else if (execFateRoll < 0.8) {
      executorStatus = 'Executor morreu na troca de tiros';
      ourDead = Math.min(state.soldiers, state.soldiers >= 4 && rng.next() < 0.5 ? 2 : 1);
    } else {
      executorStatus = 'Executor escapou ferido';
      ourDead = Math.min(state.soldiers, 1);
      if (state.soldiers - ourDead > 0) ourWounded = 1;
    }
  }

  const totalRemoved = Math.min(state.soldiers, ourDead + ourWounded + ourImprisoned);
  const actualDead = Math.min(ourDead, totalRemoved);
  const actualWounded = Math.min(ourWounded, Math.max(0, totalRemoved - actualDead));
  const actualImprisoned = Math.min(ourImprisoned, Math.max(0, totalRemoved - actualDead - actualWounded));

  const discovered =
    Boolean(targetRival && contract.weakensRivals) &&
    (won ? rng.next() < 0.68 : rng.next() < 0.85);

  let successionNote = '';
  let newRelationLabel: string | null = null;
  let rivalImpactNote = '';
  let importantDeathEntry: string | null = null;

  if (won) {
    importantDeathEntry = `${targetDisplayName} (${targetFactionDisplay})`;
  }

  if (won && contract.weakensRivals && targetFactionId && targetRival && bossDef) {
    const mem = targetRival.memory || createDefaultBossMemory(targetFactionId, state.playerFaction);
    const quote = pickBossQuote(targetFactionId, 'betrayal', undefined, rng);
    const triggerSuccession = targetRival.bossStatus === 'Ativo';
    const nextBossName = triggerSuccession ? bossDef.successorName : targetRival.bossName;
    const nextBossNick = triggerSuccession ? bossDef.successorNickname : targetRival.bossNickname;

    if (triggerSuccession) {
      successionNote = ` ${nextBossName} ("${nextBossNick}") assumiu como sucessor.`;
    }
    const nextRel = discovered ? 'Hostil' : targetRival.relation;
    newRelationLabel = nextRel;
    rivalImpactNote = `${targetMeta!.name} enfraquecida (-4 Defesa por ${triggerSuccession ? 4 : 3} sem., Moral -${triggerSuccession ? 24 : 18})${
      discovered ? ' · Jurou vingança' : ' · Autoria oculta'
    }`;

    nextRivals[targetFactionId] = {
      ...targetRival,
      bossName: nextBossName,
      bossNickname: nextBossNick,
      bossStatus: triggerSuccession ? 'Sucessor' : targetRival.bossStatus,
      relation: nextRel,
      truceWeeks: discovered ? 0 : targetRival.truceWeeks,
      weakenedWeeks: triggerSuccession ? 4 : 3,
      scandalWeeks:
        targetFactionId === 'bicho' || targetFactionId === 'policia' || targetFactionId === 'maquina_politica'
          ? 2
          : targetRival.scandalWeeks || 0,
      aggression: clamp(targetRival.aggression + (discovered ? 25 : 8), 0, 100),
      retaliationUntilWeek: discovered ? state.week + 4 : targetRival.retaliationUntilWeek,
      morale: clamp(targetRival.morale - (triggerSuccession ? 24 : 18), 10, 100),
      lastActionOnPlayer: triggerSuccession
        ? discovered
          ? `Chefe abatido · Sucessor ${nextBossNick} jurou vingança`
          : `Chefe abatido por atirador não identificado · ${nextBossNick} assumiu`
        : 'Liderança abatida · Comando abalado',
      lastActionWeek: state.week,
      lastQuote: quote,
      memory: {
        ...mem,
        assassinationsAndSpyCaught: mem.assassinationsAndSpyCaught + (discovered ? 1 : 0),
        humiliations: mem.humiliations + 1,
        trust: clamp(mem.trust - (discovered ? 32 : 8), 0, 100),
        vengeance: clamp(mem.vengeance + (discovered ? 36 : 8), 0, 100),
      },
    };
  } else if (won && contract.weakensRivals && !targetFactionId) {
    ALL_FACTION_IDS.forEach((fId) => {
      if (fId === state.playerFaction) return;
      const cur = nextRivals[fId];
      if (!cur || cur.eliminated) return;
      const mem = cur.memory || createDefaultBossMemory(fId, state.playerFaction);
      nextRivals[fId] = {
        ...cur,
        weakenedWeeks: Math.max(cur.weakenedWeeks, 3),
        morale: clamp(cur.morale - 12, 10, 100),
        memory: {
          ...mem,
          vengeance: clamp(mem.vengeance + 10, 0, 100),
        },
      };
    });
    rivalImpactNote = 'Cúpulas rivais abaladas (-4 Defesa por 3 semanas)';
  } else if (!won && targetFactionId && targetRival) {
    const mem = targetRival.memory || createDefaultBossMemory(targetFactionId, state.playerFaction);
    const woundedTarget = targetOutcomeText.includes('ferido');
    const nextRel = discovered ? 'Hostil' : targetRival.relation;
    newRelationLabel = nextRel;
    rivalImpactNote = `${targetMeta!.name} em alerta máximo${woundedTarget ? ' (alvo ferido, -6 Moral)' : ''}`;

    nextRivals[targetFactionId] = {
      ...targetRival,
      relation: nextRel,
      truceWeeks: discovered ? 0 : targetRival.truceWeeks,
      weakenedWeeks: woundedTarget ? Math.max(targetRival.weakenedWeeks, 1) : targetRival.weakenedWeeks,
      morale: woundedTarget ? clamp(targetRival.morale - 6, 10, 100) : targetRival.morale,
      aggression: clamp(targetRival.aggression + (discovered ? 18 : 6), 0, 100),
      retaliationUntilWeek: discovered ? state.week + 3 : targetRival.retaliationUntilWeek,
      lastActionOnPlayer: discovered
        ? `Sobreviveu a atentado seu · Em alerta`
        : `Sobreviveu a emboscada na rua`,
      lastActionWeek: state.week,
      memory: {
        ...mem,
        assassinationsAndSpyCaught: mem.assassinationsAndSpyCaught + (discovered ? 1 : 0),
        trust: clamp(mem.trust - (discovered ? 20 : 6), 0, 100),
        vengeance: clamp(mem.vengeance + (discovered ? 22 : 6), 0, 100),
      },
    };
  }

  const heatDelta = won ? contract.heatDeltaOnSuccess : contract.heatDeltaOnFail;
  const respectDelta = won ? contract.respectGain : -4;
  const cashGain = won ? contract.cashReward : 0;
  const nextHeat = clamp(state.heat + heatDelta, 0, 100);
  const nextRespect = clamp(state.respect + respectDelta, 0, 100);

  const casualtyDetails: string[] = [];
  if (actualDead > 0) casualtyDetails.push(`${actualDead} morto(s)`);
  if (actualWounded > 0) casualtyDetails.push(`${actualWounded} ferido(s)`);
  if (actualImprisoned > 0) casualtyDetails.push(`${actualImprisoned} preso(s)`);
  const casualtyText = casualtyDetails.length > 0 ? casualtyDetails.join(', ') : 'nenhuma baixa nossa';

  const logMsg = won
    ? `ALVO MORTO: ${targetDisplayName} (${targetFactionDisplay}) eliminado. ${executorStatus}. Baixas: ${casualtyText}. Calor ${heatDelta >= 0 ? `+${heatDelta}` : heatDelta}%, Respeito +${respectDelta}.${successionNote}`
    : `ALVO SOBREVIVEU: ${targetDisplayName} (${targetFactionDisplay}) — ${targetOutcomeText}. ${executorStatus}. Baixas: ${casualtyText}. Calor +${heatDelta}%, Respeito ${respectDelta}.`;

  const news = makeNews(
    state.week,
    'Morte',
    won
      ? `Execução no submundo: ${targetDisplayName} é morto`
      : `Atentado frustrado contra ${targetDisplayName} provoca tiroteio`,
    won
      ? `${targetDisplayName} (${targetFactionDisplay}) foi executado.${successionNote || ''} ${
          discovered ? 'Pistas ligaram o atentado à sua facção.' : 'A polícia investiga sem pistas conclusivas.'
        }`
      : `${targetOutcomeText}. ${executorStatus} e forças de segurança intensificaram barreiras na cidade.`,
    won
      ? `${targetDisplayName} morto · Calor ${heatDelta >= 0 ? `+${heatDelta}` : heatDelta}%`
      : `Atentado falhou · Calor +${heatDelta}%`,
    true,
    rng
  );

  const consequences: ActionResultConsequence[] = [
    { label: `Alvo: ${targetDisplayName} · Facção: ${targetFactionDisplay}`, tone: 'neutral' },
    { label: `Desfecho: ${targetOutcomeText}`, tone: won ? 'positive' : 'negative' },
    { label: `Executor: ${executorStatus}`, tone: won ? 'positive' : 'warning' },
    {
      label: `Mandante descoberto: ${
        targetRival && contract.weakensRivals
          ? discovered
            ? 'Sim (retaliação provável)'
            : 'Não (autoria mantida em sigilo)'
          : won
          ? 'Não identificado'
          : 'Suspeita policial levantada'
      }`,
      tone: discovered ? 'negative' : 'positive',
    },
    {
      label: `Custo do contrato: -${formatBRL(contract.cost)}${
        cashGain > 0 ? ` · Valor recuperado: +${formatBRL(cashGain)}` : ''
      }`,
      tone: cashGain > contract.cost ? 'positive' : 'neutral',
    },
    {
      label: `Calor ${heatDelta >= 0 ? `+${heatDelta}` : heatDelta}% (${state.heat}% → ${nextHeat}%) · Respeito ${respectDelta >= 0 ? `+${respectDelta}` : respectDelta}`,
      tone: heatDelta <= 0 ? 'positive' : won ? 'warning' : 'negative',
    },
    ...(newRelationLabel && targetMeta
      ? [{ label: `Relação com ${targetMeta.name}: ${newRelationLabel}`, tone: newRelationLabel === 'Hostil' ? ('negative' as const) : ('neutral' as const) }]
      : []),
    ...(rivalImpactNote
      ? [{ label: rivalImpactNote, tone: won ? ('positive' as const) : ('warning' as const) }]
      : []),
    ...(successionNote
      ? [{ label: `Sucessão:${successionNote}`, tone: 'warning' as const }]
      : []),
  ];

  const actionResult = makeActionResult(
    state.week,
    'Encomenda de Assassinato',
    won ? 'ALVO MORTO' : 'ALVO SOBREVIVEU',
    won ? 'success' : 'danger',
    won
      ? `${targetDisplayName}, de ${targetFactionDisplay}, foi assassinado. ${executorStatus}.${successionNote}`
      : `${targetDisplayName}, de ${targetFactionDisplay}: ${targetOutcomeText}. ${executorStatus}.`,
    consequences,
    {
      factionId: contract.weakensRivals && targetFactionId ? targetFactionId : undefined,
      metrics: [
        { label: 'Mortos nossos', value: `${actualDead}`, tone: actualDead > 0 ? 'negative' : 'neutral' },
        { label: 'Feridos', value: `${actualWounded}`, tone: actualWounded > 0 ? 'warning' : 'neutral' },
        { label: 'Presos', value: `${actualImprisoned}`, tone: actualImprisoned > 0 ? 'negative' : 'neutral' },
        { label: 'Calor', value: `${heatDelta >= 0 ? `+${heatDelta}` : heatDelta}%`, tone: heatDelta <= 0 ? 'positive' : 'negative' },
        { label: 'Respeito', value: `${respectDelta >= 0 ? `+${respectDelta}` : respectDelta}`, tone: respectDelta >= 0 ? 'positive' : 'negative' },
      ],
      rng,
    }
  );

  const assHeatDrop = heatDelta < 0 ? Math.abs(heatDelta) : 0;
  const assTurnStats = {
    ...state.turnStats,
    heatReducedAmount: (state.turnStats.heatReducedAmount || 0) + assHeatDrop,
    soldiersLost: state.turnStats.soldiersLost + actualDead,
    soldiersWounded: (state.turnStats.soldiersWounded || 0) + actualWounded,
    soldiersImprisoned: (state.turnStats.soldiersImprisoned || 0) + actualImprisoned,
    importantDeaths: importantDeathEntry
      ? [...(state.turnStats.importantDeaths || []), importantDeathEntry]
      : state.turnStats.importantDeaths || [],
  };

  const assEpicMoments =
    won && contract.weakensRivals && targetDisplayName
      ? recordEpicMoment(state.epicMoments, {
          week: state.week,
          title: `Execução de ${targetDisplayName}`,
          detail: `${targetFactionDisplay} entrou em crise de sucessão após operação cirúrgica.`,
          impactScore: 85,
        })
      : state.epicMoments || [];

  const updated: GameDataState = {
    ...state,
    rngState: rng.state(),
    cash: state.cash - contract.cost + cashGain,
    soldiers: Math.max(0, state.soldiers - totalRemoved),
    woundedSoldiers: (state.woundedSoldiers || 0) + actualWounded,
    imprisonedSoldiers: (state.imprisonedSoldiers || 0) + actualImprisoned,
    respect: nextRespect,
    heat: nextHeat,
    actionsRemaining: state.actionsRemaining - 1,
    rivals: nextRivals,
    lastActionResult: actionResult,
    epicMoments: assEpicMoments,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, assTurnStats),
    turnStats: assTurnStats,
    newsFeed: [news, ...state.newsFeed].slice(0, 60),
    unreadNewsCount: state.unreadNewsCount + 1,
    logs: [makeLog(state.week, won ? 'combat' : 'alert', logMsg, rng), ...state.logs].slice(0, 80),
  };

  return evaluateEndConditions(updated);
}

export function processPoliceHeatRaidStep(params: {
  state: GameDataState;
  nextWeek: number;
  territories: Territory[];
  heat: number;
  respect: number;
  soldiers: number;
  weapons: Record<string, number>;
  rng: SeededRng;
}): {
  territories: Territory[];
  heat: number;
  respect: number;
  soldiers: number;
  weapons: Record<string, number>;
  attacksSuffered: WeeklyAttackResult[];
  territoriesLost: string[];
  soldiersLost: number;
  soldiersImprisoned: number;
  logs: LogEntry[];
  news: NewsItem[];
} {
  const { state, nextWeek, rng } = params;
  let nextTerritories = params.territories;
  let nextHeat = params.heat;
  let nextRespect = params.respect;
  let nextSoldiers = params.soldiers;
  let nextWeapons = { ...params.weapons };
  const attacksSuffered: WeeklyAttackResult[] = [];
  const territoriesLost: string[] = [];
  const logs: LogEntry[] = [];
  const news: NewsItem[] = [];
  let soldiersLost = 0;
  let soldiersImprisoned = 0;

  if (nextHeat >= 78 && rng.next() < 0.38) {
    const playerTerrs = nextTerritories.filter((t) => t.owner === state.playerFaction);
    if (playerTerrs.length > 1) {
      const weakest = [...playerTerrs].sort((a, b) => a.defense - b.defense)[0];
      const raidDefense =
        weakest.defense +
        getSectorStaffInfluence(weakest).defenseBonus +
        Math.floor(
          getPlayerPower({ ...state, soldiers: nextSoldiers, heat: nextHeat, respect: nextRespect, territories: nextTerritories }) / 4
        );
      if (raidDefense < 18) {
        const lostBizNames = (weakest.businesses || []).map((b) => TERRITORY_BUSINESSES[b].name);
        nextTerritories = nextTerritories.map((t) =>
          t.id === weakest.id ? { ...t, owner: 'policia', hasStructure: false, businesses: [], staff: {} } : t
        );
        nextRespect = clamp(nextRespect - 5, 0, 100);
        const totalRaidHit = Math.min(nextSoldiers, 2);
        const raidImprisoned = totalRaidHit >= 2 ? 1 : totalRaidHit === 1 && rng.next() < 0.65 ? 1 : 0;
        const raidDead = Math.max(0, totalRaidHit - raidImprisoned);
        nextSoldiers = Math.max(0, nextSoldiers - (raidDead + raidImprisoned));
        soldiersLost += raidDead;
        soldiersImprisoned += raidImprisoned;
        const { nextWeapons: afterRaidWeapons, lostLabels: raidWeaponsLost } = applyWeaponLoss(nextWeapons, 1);
        nextWeapons = afterRaidWeapons;
        territoriesLost.push(weakest.name);
        const raidParts: string[] = [];
        if (raidDead > 0) raidParts.push(`${raidDead} morto(s)`);
        if (raidImprisoned > 0) raidParts.push(`${raidImprisoned} preso(s)`);
        const raidCasText = raidParts.length > 0 ? raidParts.join(', ') : 'sem baixas';
        attacksSuffered.push({
          id: `raid-${nextWeek}`,
          attackerFactionId: 'policia',
          territoryId: weakest.id,
          territoryName: weakest.name,
          outcome: 'lost',
          riskAtExecution: 'Crítico',
          playerSoldiersLost: raidDead,
          playerSoldiersWounded: 0,
          playerSoldiersImprisoned: raidImprisoned,
          attackerSoldiersLost: 1,
          respectDelta: -5,
          businessesLost: lostBizNames,
          weaponsLost: raidWeaponsLost,
          structureLost: weakest.hasStructure,
          summary: `Cerco policial de alto Calor (${nextHeat}%) retomou ${weakest.name}. Baixas: ${raidCasText}.${
            raidWeaponsLost.length > 0 ? ` Armas apreendidas: ${raidWeaponsLost.join(', ')}.` : ''
          }`,
        });
        logs.push(
          makeLog(
            nextWeek,
            'alert',
            `Cerco tático! Com Calor em ${nextHeat}%, você perdeu ${weakest.name} (${raidCasText}).`,
            rng
          )
        );
        news.push(
          makeNews(
            nextWeek,
            'Segurança',
            `Megaoperação policial retoma ${weakest.name} após escalada de violência`,
            `Forças táticas cercaram o setor com apoio de inteligência devido ao alto Calor (${nextHeat}%).`,
            `Perda de ${weakest.name} · ${raidCasText}`,
            true,
            rng
          )
        );
      } else {
        nextHeat = clamp(nextHeat - 6, 0, 100);
        logs.push(makeLog(nextWeek, 'combat', `Incursão policial contida em ${weakest.name}.`, rng));
      }
    }
  }

  return {
    territories: nextTerritories,
    heat: nextHeat,
    respect: nextRespect,
    soldiers: nextSoldiers,
    weapons: nextWeapons,
    attacksSuffered,
    territoriesLost,
    soldiersLost,
    soldiersImprisoned,
    logs,
    news,
  };
}
