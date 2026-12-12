import {
  ALL_FACTION_IDS,
  DIFFICULTY_CONFIG,
  FACTIONS,
  MINOR_FACTIONS,
  MINOR_FACTION_IDS,
  TERRITORY_BUSINESSES,
  getFactionMeta,
  isMajorFaction,
} from '../data/gameData';
import { FACTION_BOSSES } from '../data/bosses';
import {
  ActionResultConsequence,
  BossWeeklyActionType,
  CityPoliticsState,
  CoalitionState,
  DifficultyId,
  FactionId,
  GameDataState,
  LogEntry,
  MajorFactionId,
  MinorFactionId,
  NewsItem,
  RivalState,
  RivalThreat,
  Territory,
  ThreatRiskLevel,
  WeeklyAttackResult,
} from '../types/game';
import { evaluateEndConditions } from './fim-de-jogo';
import {
  applyWeaponLoss,
  clamp,
  createDefaultBossMemory,
  formatBRL,
  generateRandomizedBossAttributes,
  getArsenalPower,
  getPlayerTerritories,
  getSectorStaffInfluence,
  getVengeanceLabel,
  makeActionResult,
  makeLog,
  makeNews,
  pickBossQuote,
} from './helpers';
import { createRng, SeededRng } from './rng';

export function buildInitialRivalState(
  fId: FactionId,
  playerFaction: MajorFactionId,
  rng?: SeededRng
): RivalState {
  const boss = FACTION_BOSSES[fId];
  const attrs = generateRandomizedBossAttributes(boss.baseAttributes, rng);
  const major = isMajorFaction(fId);

  const randInt = (n: number) => (rng ? rng.int(n) : Math.floor(n / 2));

  if (major) {
    const fCfg = FACTIONS[fId];
    const isInitialHostile =
      playerFaction === 'policia' && (fId === 'trafico' || fId === 'milicia');

    const baseTrust: Record<MajorFactionId, number> = {
      trafico: playerFaction === 'policia' ? 24 : 44,
      milicia: playerFaction === 'policia' ? 28 : 45,
      policia: playerFaction !== 'policia' ? 36 : 45,
      bicho: playerFaction === 'policia' ? 44 : 52,
      agiota: playerFaction === 'policia' ? 40 : 48,
    };

    const baseAggro = clamp(
      Math.round(attrs.aggressiveness * 0.58 + (isInitialHostile ? 14 : 4)),
      18,
      82
    );

    return {
      factionId: fId,
      tier: 'major',
      bossName: boss.name,
      bossNickname: boss.nickname,
      bossStatus: 'Ativo',
      relation: isInitialHostile ? 'Hostil' : 'Neutro',
      strength: 18 + randInt(6),
      truceWeeks: 0,
      weakenedWeeks: 0,
      cash: fCfg.startingCash + randInt(5000),
      soldiers: fCfg.startingSoldiers + randInt(6),
      weapons: {
        pistolas: 12 + randInt(8),
        fuzis: fId === 'policia' || fId === 'trafico' ? 5 : 2,
        blindados: fId === 'policia' ? 1 : 0,
      },
      drugStock: {
        maconha: fId === 'trafico' ? 65 : fId === 'policia' ? 15 : 25,
        cocaina: fId === 'trafico' || fId === 'agiota' ? 28 : 12,
        crack: fId === 'trafico' ? 35 : 10,
      },
      morale: 62 + randInt(20),
      heat: fCfg.startingHeat,
      spiedUntilWeek: 0,
      aggression: baseAggro,
      lastActionOnPlayer: 'Observando seus primeiros movimentos',
      lastActionWeek: 1,
      retaliationUntilWeek: 0,
      scandalWeeks: 0,
      commsCutWeeks: 0,
      strikeWeeks: 0,
      weeklyDecision: fId === 'bicho' ? 'negocio' : fId === 'milicia' ? 'fortificar' : 'recrutar',
      weeklyDecisionLabel:
        fId === 'bicho'
          ? 'Expandindo bancas discretas'
          : fId === 'milicia'
          ? 'Consolidando pontos de cobrança'
          : 'Organizando o efetivo inicial',
      intendedActionSummary:
        fId === 'bicho'
          ? 'Consolidar caixa limpo antes de avançar'
          : fId === 'milicia'
          ? 'Fortificar pontos rentáveis de cobrança'
          : 'Reforçar o bonde nas divisas',
      lastQuote: boss.quotes.deal[0],
      eliminated: false,
      absorbedBy: null,
      announcedAsNewPower: true,
      attributes: attrs,
      memory: createDefaultBossMemory(
        fId,
        playerFaction,
        baseTrust[fId],
        isInitialHostile ? 48 : 20
      ),
    };
  }

  const mCfg = MINOR_FACTIONS[fId as MinorFactionId];
  const minorTrust = clamp(Math.round(38 + attrs.loyalty * 0.25), 25, 68);
  const minorAggro = clamp(Math.round(attrs.aggressiveness * 0.45), 14, 58);

  return {
    factionId: fId,
    tier: 'minor',
    bossName: boss.name,
    bossNickname: boss.nickname,
    bossStatus: 'Ativo',
    relation: 'Neutro',
    strength: 9 + randInt(4),
    truceWeeks: 0,
    weakenedWeeks: 0,
    cash: mCfg.startingCash + randInt(1800),
    soldiers: mCfg.startingSoldiers + randInt(3),
    weapons: {
      pistolas: 5 + randInt(4),
      fuzis: fId === 'donos_porto' || fId === 'cla_interior' || fId === 'irmandade_carcere' ? 2 : 0,
      blindados: 0,
    },
    drugStock: {
      maconha: fId === 'filhos_baixada' || fId === 'cla_interior' ? 22 : 8,
      cocaina: fId === 'donos_porto' || fId === 'circulo_asfalto' ? 12 : 4,
      crack: fId === 'filhos_baixada' ? 12 : 4,
    },
    morale: 54 + randInt(18),
    heat: mCfg.startingHeat,
    spiedUntilWeek: 0,
    aggression: minorAggro,
    lastActionOnPlayer: 'Consolidando reduto local',
    lastActionWeek: 1,
    retaliationUntilWeek: 0,
    scandalWeeks: 0,
    commsCutWeeks: 0,
    strikeWeeks: 0,
    weeklyDecision: attrs.fortifyTendency > attrs.expansionTendency ? 'fortificar' : 'negocio',
    weeklyDecisionLabel: 'Consolidando áreas iniciais',
    intendedActionSummary:
      attrs.negotiationTendency >= 70
        ? 'Buscar aliados ou financiamento na cidade'
        : 'Fortalecer controle nos dois bairros iniciais',
    lastQuote: boss.quotes.deal[0],
    eliminated: false,
    absorbedBy: null,
    announcedAsNewPower: false,
    attributes: attrs,
    memory: createDefaultBossMemory(fId, playerFaction, minorTrust, 14),
  };
}

export function getRivalEstimatedPower(state: GameDataState, rivalId: FactionId): number {
  const r = state.rivals[rivalId];
  if (!r || r.eliminated) return 0;
  const diff = DIFFICULTY_CONFIG[state.difficulty];
  const weaponPts =
    r.weapons.pistolas * 0.8 + r.weapons.fuzis * 3.2 + r.weapons.blindados * 8.5;
  const moraleBonus = (r.morale - 50) * 0.14;
  const weakenedPenalty = r.weakenedWeeks > 0 ? -5 : 0;
  const commsPenalty = (r.commsCutWeeks || 0) > 0 ? -4 : 0;
  const strikePenalty = (r.strikeWeeks || 0) > 0 ? -4 : 0;
  const scandalPenalty = (r.scandalWeeks || 0) > 0 ? -3 : 0;
  const coalitionBonus =
    state.coalition?.active && state.coalition.memberIds.includes(rivalId) ? 5 : 0;
  return Math.max(
    r.tier === 'minor' ? 5 : 8,
    Math.round(
      r.soldiers * 0.9 +
        weaponPts * 0.55 +
        moraleBonus +
        diff.enemyDefBonus +
        weakenedPenalty +
        commsPenalty +
        strikePenalty +
        scandalPenalty +
        coalitionBonus
    )
  );
}

export function getRiskLevelFromProb(winProb: number): ThreatRiskLevel {
  if (winProb >= 70) return 'Crítico';
  if (winProb >= 50) return 'Alto';
  if (winProb >= 30) return 'Médio';
  return 'Baixo';
}

export function evaluateThreatRisk(
  state: GameDataState,
  threat: RivalThreat
): {
  winProb: number;
  riskLevel: ThreatRiskLevel;
  attackPower: number;
  defensePower: number;
  targetName: string;
  attackerName: string;
} {
  const target = state.territories.find((t) => t.id === threat.targetTerritoryId);
  const attackerCfg = getFactionMeta(threat.attackerFactionId);
  const rival = state.rivals[threat.attackerFactionId];
  if (!target || !rival) {
    return {
      winProb: 15,
      riskLevel: 'Baixo',
      attackPower: 10,
      defensePower: 20,
      targetName: threat.targetTerritoryId,
      attackerName: attackerCfg.name,
    };
  }

  const staffInf = getSectorStaffInfluence(target);
  const arsenal = getArsenalPower(state);
  const garrisonSupport = Math.min(20, Math.round(state.soldiers * 0.36 + arsenal * 0.14));
  const structureBonus = target.hasStructure
    ? state.playerFaction === 'milicia'
      ? 4.5
      : 3.5
    : 0;
  const respectBonus = Math.floor(state.respect / 16);
  const defendedBonus = target.defendedWeek === state.week ? 2.5 : 0;

  const defensePower = Math.round(
    (target.defense + staffInf.defenseBonus) * 1.4 +
      structureBonus +
      garrisonSupport +
      respectBonus +
      defendedBonus
  );

  const retaliationBonus =
    rival.retaliationUntilWeek && rival.retaliationUntilWeek >= state.week ? 3 : 0;
  const attackPower = Math.round(
    getRivalEstimatedPower(state, threat.attackerFactionId) * 0.65 +
      threat.attackPowerBonus +
      retaliationBonus
  );

  const winProb = clamp(
    Math.round(48 + (attackPower - defensePower) * 3.6 - staffInf.threatWinProbPenalty),
    8,
    92
  );
  return {
    winProb,
    riskLevel: getRiskLevelFromProb(winProb),
    attackPower,
    defensePower,
    targetName: target.name,
    attackerName: attackerCfg.name,
  };
}

export function getRivalCurrentRisk(
  state: GameDataState,
  rivalId: FactionId
): { risk: ThreatRiskLevel; activeThreat?: RivalThreat } {
  const activeThreat = state.pendingThreats.find((t) => t.attackerFactionId === rivalId);
  if (activeThreat) {
    return {
      risk: evaluateThreatRisk(state, activeThreat).riskLevel,
      activeThreat,
    };
  }
  const r = state.rivals[rivalId];
  if (!r || r.eliminated || r.relation === 'Aliado') return { risk: 'Baixo' };
  const playerIds = new Set(getPlayerTerritories(state).map((t) => t.id));
  const sharesBorder = state.territories.some(
    (t) => t.owner === rivalId && t.neighbors.some((nId) => playerIds.has(nId))
  );
  if (!sharesBorder) return { risk: 'Baixo' };
  if (r.relation === 'Hostil' && r.aggression >= 75) return { risk: 'Alto' };
  if (r.relation === 'Hostil' || r.aggression >= 60) return { risk: 'Médio' };
  return { risk: 'Baixo' };
}

export function selectRivalTargetTerritory(
  state: GameDataState,
  rivalId: FactionId,
  territories: Territory[],
  policePressureMod: number,
  alreadyTargetedIds: Set<string>
): { target: Territory; staging: Territory; reason: string } | null {
  const byId = new Map<string, Territory>();
  territories.forEach((t) => byId.set(t.id, t));

  const rival = state.rivals[rivalId];
  const attrs = rival?.attributes || FACTION_BOSSES[rivalId].baseAttributes;
  const rivalTerrs = territories.filter((t) => t.owner === rivalId);
  const candidates: Array<{
    target: Territory;
    staging: Territory;
    score: number;
    reason: string;
  }> = [];

  const seenTarget = new Set<string>();

  rivalTerrs.forEach((staging) => {
    staging.neighbors.forEach((nId) => {
      const target = byId.get(nId);
      if (!target || target.owner !== state.playerFaction || seenTarget.has(target.id)) return;
      seenTarget.add(target.id);

      const biz = target.businesses || [];
      let score =
        (28 - target.defense) * (1.0 + (100 - attrs.intelligence) * 0.004) +
        (target.baseIncome / 450) * (0.6 + attrs.greed * 0.008) +
        target.neighbors.length * 0.9;
      let reason = 'Fronteira vulnerável';

      if (alreadyTargetedIds.has(target.id)) score -= 18;
      if (!target.hasStructure) score += 4;

      if (rivalId === 'trafico' || rivalId === 'filhos_baixada') {
        score += (30 - target.defense) * 0.7;
        if (target.zone === 'Zona Norte' || target.zone === 'Baixada Fluminense') score += 5;
        reason = 'Ofensiva direta na divisa';
      } else if (rivalId === 'milicia' || rivalId === 'imperio_vans') {
        score += target.baseIncome / 280;
        if (biz.includes('gatonet') || biz.includes('transporte')) {
          score += 8;
          reason = 'Disputa por rotas de Gatonet e Vans';
        } else {
          reason = 'Expansão de área lucrativa de cobrança';
        }
      } else if (rivalId === 'policia') {
        const illegalCount = biz.filter((b) =>
          ['maconha', 'cocaina', 'crack', 'prostituicao'].includes(b)
        ).length;
        score += illegalCount * 7 + target.localHeat * 0.35 + policePressureMod * 3;
        reason =
          illegalCount > 0
            ? 'Operação tática contra negócios ilegais'
            : 'Cerco por escalada do Calor na região';
      } else if (rivalId === 'bicho' || rivalId === 'circulo_asfalto' || rivalId === 'maquina_politica') {
        if (['Centro', 'Zona Norte', 'Niterói & Leste', 'Zona Sul'].includes(target.zone)) {
          score += 6;
        }
        score += target.baseIncome / 280;
        reason = 'Disputa por ponto comercial estratégico';
      } else if (rivalId === 'agiota') {
        score += target.baseIncome / 220 + (biz.includes('prostituicao') ? 7 : 0);
        reason = 'Execução territorial por alto faturamento';
      } else if (rivalId === 'donos_porto') {
        if (target.zone === 'Centro') score += 7;
        reason = 'Ampliação de corredor portuário';
      } else if (rivalId === 'irmandade_carcere') {
        if (target.zone === 'Zona Oeste') score += 6;
        reason = 'Retaliação coordenada pelo pavilhão';
      } else if (rivalId === 'cla_interior') {
        if (target.zone === 'Baixada Fluminense') score += 7;
        reason = 'Controle de acesso rodoviário';
      } else if (rivalId === 'guardioes_fe') {
        const illegalCount = biz.filter((b) => ['cocaina', 'crack', 'prostituicao'].includes(b)).length;
        score += illegalCount * 4;
        reason = 'Pressão comunitária em setor vizinho';
      }

      candidates.push({ target, staging, score, reason });
    });
  });

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  const top = candidates[0];
  return { target: top.target, staging: top.staging, reason: top.reason };
}

export function predictBossNextTarget(state: GameDataState, rivalId: FactionId): Territory | null {
  const activeThreat = state.pendingThreats.find((t) => t.attackerFactionId === rivalId);
  if (activeThreat) {
    return state.territories.find((t) => t.id === activeThreat.targetTerritoryId) || null;
  }
  const pick = selectRivalTargetTerritory(
    state,
    rivalId,
    state.territories,
    state.politics.policePressureMod,
    new Set()
  );
  return pick ? pick.target : null;
}

export function getBossPactOffer(
  state: GameDataState,
  rivalId: FactionId
): { cost: number; accepted: boolean; reason: string } {
  const r = state.rivals[rivalId];
  const boss = FACTION_BOSSES[rivalId];
  if (!r) return { cost: 4000, accepted: true, reason: '' };
  if (r.eliminated) {
    return { cost: 4000, accepted: false, reason: 'Facção foi eliminada do mapa.' };
  }
  const bossNick = r.bossNickname || boss.nickname;
  const mem = r.memory || createDefaultBossMemory(rivalId, state.playerFaction);
  const attrs = r.attributes || boss.baseAttributes;

  if (r.relation === 'Aliado') {
    return { cost: 4000, accepted: false, reason: 'Pacto já está em vigor.' };
  }

  if (mem.vengeance >= 82 && mem.trust < 20) {
    return {
      cost: 6500,
      accepted: false,
      reason: `${bossNick} exige que você o apazigue antes de aceitar um pacto (Vingança ${getVengeanceLabel(mem.vengeance)}).`,
    };
  }
  if (mem.alliancesBrokenByPlayer >= 2 && mem.trust < 28) {
    return {
      cost: 6500,
      accepted: false,
      reason: `${bossNick} não confia mais após pactos rompidos (Confiança ${mem.trust}%).`,
    };
  }
  if (rivalId === 'policia' && state.heat >= 82) {
    return {
      cost: 7000,
      accepted: false,
      reason: 'Calor crítico acima de 82%: comando policial não assina acordo sob holofotes.',
    };
  }

  let mult = r.tier === 'minor' ? 0.55 : 1.0;
  if (mem.trust >= 65) mult -= 0.18;
  else if (mem.trust < 30) mult += 0.32;
  if (mem.vengeance >= 60) mult += 0.22;
  if (mem.unpaidDebts > 0) mult += 0.18 * Math.min(2, mem.unpaidDebts);
  if (attrs.negotiationTendency < 40) mult += 0.15;
  if (attrs.negotiationTendency >= 78) mult -= 0.12;
  if (attrs.greed >= 85) mult += 0.1;

  const cost = Math.max(r.tier === 'minor' ? 1500 : 2800, Math.round((4000 * mult) / 100) * 100);
  return { cost, accepted: true, reason: '' };
}

export function getBossAppeaseCost(state: GameDataState, rivalId: FactionId): number {
  const r = state.rivals[rivalId];
  if (!r) return 2500;
  const mem = r.memory || createDefaultBossMemory(rivalId, state.playerFaction);
  const attrs = r.attributes || FACTION_BOSSES[rivalId].baseAttributes;
  let base = r.tier === 'minor' ? 1400 : 2500;
  if (attrs.greed >= 80) base += mem.unpaidDebts * 600 + 300;
  if (attrs.negotiationTendency >= 80) base -= 250;
  if (mem.vengeance >= 70) base += 500;
  if (mem.trust >= 60) base -= 350;
  return Math.max(r.tier === 'minor' ? 1000 : 1800, Math.round(base / 100) * 100);
}

export function getAbsorbMinorCost(state: GameDataState, rivalId: FactionId): number {
  const r = state.rivals[rivalId];
  if (!r) return 5000;
  const terrs = state.territories.filter((t) => t.owner === rivalId).length;
  const mem = r.memory || createDefaultBossMemory(rivalId, state.playerFaction);
  const discount = r.relation === 'Aliado' || mem.trust >= 65 ? 0.75 : 1.0;
  return Math.round((2600 + terrs * 1600) * discount);
}

export function getAbsorbMinorChance(state: GameDataState, rivalId: FactionId): number {
  const r = state.rivals[rivalId];
  if (!r || r.tier !== 'minor' || r.eliminated) return 0;
  const terrs = state.territories.filter((t) => t.owner === rivalId).length;
  if (terrs === 0 || terrs > 4) return 0;
  const mem = r.memory || createDefaultBossMemory(rivalId, state.playerFaction);
  const arsenal = getArsenalPower(state);
  const playerPow = Math.max(
    4,
    state.soldiers +
      Math.round(arsenal * 0.45) +
      Math.floor(state.respect / 12) +
      Math.floor(getPlayerTerritories(state).length / 10)
  );
  const rivalPow = getRivalEstimatedPower(state, rivalId);
  let chance = 38 + Math.round((mem.trust - 40) * 0.65) + Math.round(state.respect * 0.2);
  if (r.relation === 'Aliado') chance += 22;
  if (playerPow > rivalPow * 1.6) chance += 14;
  if (r.morale < 45 || r.weakenedWeeks > 0) chance += 12;
  if (r.attributes.loyalty >= 80 && mem.trust < 70) chance -= 15;
  chance -= Math.max(0, (terrs - 1) * 7);
  return clamp(chance, 15, 95);
}

export function negotiateRival(
  state: GameDataState,
  rivalId: FactionId,
  action: 'pacto' | 'acalmar' | 'sabotar' | 'guerra' | 'financiar' | 'absorver'
): GameDataState {
  if (rivalId === state.playerFaction) return state;
  if (action !== 'acalmar' && state.actionsRemaining <= 0) return state;
  const rival = state.rivals[rivalId];
  if (!rival || rival.eliminated) return state;

  const rng = createRng(state.rngState);
  const rivalMeta = getFactionMeta(rivalId);
  const boss = FACTION_BOSSES[rivalId];
  const bossNick = rival.bossNickname || boss.nickname;
  const mem = rival.memory || createDefaultBossMemory(rivalId, state.playerFaction);

  if (action === 'pacto') {
    const offer = getBossPactOffer(state, rivalId);
    if (!offer.accepted) {
      const rejectQuote = pickBossQuote(rivalId, 'threat', undefined, rng);
      const actionResult = makeActionResult(
        state.week,
        `Diplomacia com ${rivalMeta.name}`,
        'ACORDO RECUSADO',
        'danger',
        `${bossNick} recusou o acordo e manteve desconfiança na fronteira.`,
        [
          { label: `Motivo: ${offer.reason}`, tone: 'negative' },
          { label: `Relação mantida: ${rival.relation} · Confiança: ${mem.trust}%`, tone: 'warning' },
          { label: `Fala de ${bossNick}: "${rejectQuote}"`, tone: 'neutral' },
        ],
        { factionId: rivalId, rng }
      );
      return {
        ...state,
        rngState: rng.state(),
        rivals: {
          ...state.rivals,
          [rivalId]: {
            ...rival,
            lastQuote: rejectQuote,
            lastActionOnPlayer: `Recusou pacto (${bossNick})`,
            lastActionWeek: state.week,
          },
        },
        lastActionResult: actionResult,
        logs: [
          makeLog(state.week, 'alert', `${bossNick} recusou o pacto (${offer.reason}).`, rng),
          ...state.logs,
        ].slice(0, 80),
      };
    }

    if (state.cash < offer.cost) return state;
    const allianceQuote = pickBossQuote(rivalId, 'alliance', undefined, rng);
    const nextTrust = clamp(mem.trust + 18, 0, 100);
    const nextVengeance = clamp(mem.vengeance - 18, 0, 100);

    const actionResult = makeActionResult(
      state.week,
      `Diplomacia com ${rivalMeta.name}`,
      'ACORDO SELADO',
      'success',
      `${bossNick} aceitou a trégua por 4 semanas. Fronteiras estabilizadas.`,
      [
        { label: `Custo do pacto: -${formatBRL(offer.cost)}`, tone: 'neutral' },
        { label: `Relação: ${rival.relation} → Aliado (4 semanas)`, tone: 'positive' },
        { label: `Confiança: ${mem.trust}% → ${nextTrust}% · Vingança: ${mem.vengeance}% → ${nextVengeance}%`, tone: 'positive' },
        { label: `Respeito +2 · Ameaças desta facção canceladas`, tone: 'positive' },
      ],
      { factionId: rivalId, rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      cash: state.cash - offer.cost,
      respect: clamp(state.respect + 2, 0, 100),
      actionsRemaining: state.actionsRemaining - 1,
      pendingThreats: state.pendingThreats.filter((t) => t.attackerFactionId !== rivalId),
      rivals: {
        ...state.rivals,
        [rivalId]: {
          ...rival,
          relation: 'Aliado',
          truceWeeks: 4,
          aggression: clamp(rival.aggression - 25, 10, 100),
          retaliationUntilWeek: 0,
          lastActionOnPlayer: `Pacto firmado com ${bossNick} (4 sem.)`,
          lastActionWeek: state.week,
          lastQuote: allianceQuote,
          memory: {
            ...mem,
            alliancesMade: mem.alliancesMade + 1,
            moneyLoanedOrPaid: mem.moneyLoanedOrPaid + offer.cost,
            trust: nextTrust,
            vengeance: nextVengeance,
          },
        },
      },
      lastActionResult: actionResult,
      logs: [
        makeLog(
          state.week,
          'info',
          `Pacto selado com ${bossNick} (${rivalMeta.name}) por 4 sem. (-${formatBRL(offer.cost)}, Confiança ${nextTrust}%).`,
          rng
        ),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  if (action === 'acalmar') {
    const cost = getBossAppeaseCost(state, rivalId);
    if (state.cash < cost) return state;
    const nextAggro = clamp(rival.aggression - 22, 10, 100);
    const nextTrust = clamp(mem.trust + 12, 0, 100);
    const nextVengeance = clamp(mem.vengeance - 14, 0, 100);
    const nextRel =
      rival.relation === 'Hostil' && (nextAggro < 58 || nextVengeance < 48) ? 'Neutro' : rival.relation;
    const dealQuote = pickBossQuote(rivalId, 'deal', undefined, rng);

    const actionResult = makeActionResult(
      state.week,
      `Apaziguamento com ${rivalMeta.name}`,
      'TENSÃO APAZIGUADA',
      'success',
      `${bossNick} aceitou o tributo e recuou a mobilização na divisa.`,
      [
        { label: `Tributo pago: -${formatBRL(cost)}`, tone: 'neutral' },
        { label: `Relação: ${rival.relation} → ${nextRel}`, tone: nextRel !== rival.relation ? 'positive' : 'neutral' },
        { label: `Confiança: ${mem.trust}% → ${nextTrust}% · Vingança: ${mem.vengeance}% → ${nextVengeance}%`, tone: 'positive' },
        { label: 'Tropas recuaram das fronteiras nesta semana', tone: 'positive' },
      ],
      { factionId: rivalId, rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      cash: state.cash - cost,
      pendingThreats: state.pendingThreats.filter((t) => t.attackerFactionId !== rivalId),
      rivals: {
        ...state.rivals,
        [rivalId]: {
          ...rival,
          relation: nextRel,
          aggression: nextAggro,
          truceWeeks: Math.max(rival.truceWeeks, 1),
          lastActionOnPlayer: `Aceitou tributo de ${formatBRL(cost)} e recuou tropas`,
          lastActionWeek: state.week,
          lastQuote: dealQuote,
          memory: {
            ...mem,
            moneyLoanedOrPaid: mem.moneyLoanedOrPaid + cost,
            trust: nextTrust,
            vengeance: nextVengeance,
          },
        },
      },
      lastActionResult: actionResult,
      logs: [
        makeLog(
          state.week,
          'info',
          `${bossNick} (${rivalMeta.name}) apaziguado por ${formatBRL(cost)}. Relação: ${nextRel}, Confiança ${nextTrust}%.`,
          rng
        ),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  if (action === 'financiar') {
    const cost = 2500;
    if (state.cash < cost) return state;
    const dealQuote = pickBossQuote(rivalId, 'alliance', undefined, rng);
    const nextTrust = clamp(mem.trust + 22, 0, 100);
    const nextVengeance = clamp(mem.vengeance - 16, 0, 100);
    const becomesAlly = nextTrust >= 66 || rival.relation === 'Aliado';
    const nextRel = becomesAlly ? 'Aliado' : 'Neutro';
    const nextRespect = clamp(state.respect + 2, 0, 100);

    const actionResult = makeActionResult(
      state.week,
      `Financiamento de ${rivalMeta.name}`,
      'FACÇÃO FINANCIADA',
      'success',
      `Você injetou recursos em ${rivalMeta.name} (${bossNick}), reforçando seu caixa e tropa.`,
      [
        { label: `Investimento seu: -${formatBRL(cost)}`, tone: 'neutral' },
        { label: `Relação: ${rival.relation} → ${nextRel}`, tone: becomesAlly ? 'positive' : 'neutral' },
        { label: `Confiança: ${mem.trust}% → ${nextTrust}% (+22%)`, tone: 'positive' },
        { label: `${rivalMeta.name} ganhou +3 soldados e +R$ 3.000 · Respeito +2`, tone: 'positive' },
      ],
      { factionId: rivalId, rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      cash: state.cash - cost,
      respect: nextRespect,
      actionsRemaining: state.actionsRemaining - 1,
      pendingThreats: state.pendingThreats.filter((t) => t.attackerFactionId !== rivalId),
      rivals: {
        ...state.rivals,
        [rivalId]: {
          ...rival,
          relation: nextRel,
          truceWeeks: becomesAlly ? Math.max(rival.truceWeeks, 4) : Math.max(rival.truceWeeks, 2),
          cash: rival.cash + 3000,
          soldiers: rival.soldiers + 3,
          morale: clamp(rival.morale + 6, 15, 98),
          aggression: clamp(rival.aggression - 16, 10, 100),
          lastActionOnPlayer: `Recebeu financiamento seu (+3 soldados e caixa)`,
          lastActionWeek: state.week,
          lastQuote: dealQuote,
          memory: {
            ...mem,
            moneyLoanedOrPaid: mem.moneyLoanedOrPaid + cost,
            helpReceived: mem.helpReceived + 1,
            trust: nextTrust,
            vengeance: nextVengeance,
          },
        },
      },
      lastActionResult: actionResult,
      logs: [
        makeLog(
          state.week,
          'info',
          `Financiamento enviado a ${rivalMeta.name} (${bossNick}) por ${formatBRL(cost)}. Confiança ${nextTrust}%.`,
          rng
        ),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  if (action === 'absorver') {
    if (rival.tier !== 'minor') return state;
    const minorTerrs = state.territories.filter((t) => t.owner === rivalId);
    if (minorTerrs.length === 0 || minorTerrs.length > 4) return state;

    const cost = getAbsorbMinorCost(state, rivalId);
    if (state.cash < cost) return state;
    const chance = getAbsorbMinorChance(state, rivalId);
    const won = rng.next() * 100 <= chance;

    if (won) {
      const gainedSoldiers = Math.max(2, Math.floor(rival.soldiers * 0.6));
      const gainedNames = minorTerrs.map((t) => t.name);
      const nextTerritories = state.territories.map((t) =>
        t.owner === rivalId ? { ...t, owner: state.playerFaction } : t
      );
      const allianceQuote = pickBossQuote(rivalId, 'alliance', undefined, rng);
      const news = makeNews(
        state.week,
        'Invasão',
        `${FACTIONS[state.playerFaction].name} absorve ${rivalMeta.name} em bloco`,
        `Com acordo e demonstração de força, ${bossNick} entregou o controle de ${gainedNames.join(', ')} e integrou ${gainedSoldiers} soldados ao seu império.`,
        `+${gainedNames.length} territórios · +${gainedSoldiers} soldados · ${rivalMeta.name} absorvida`,
        true,
        rng
      );

      const actionResult = makeActionResult(
        state.week,
        `Absorção de ${rivalMeta.name}`,
        'FACÇÃO ABSORVIDA',
        'success',
        `${rivalMeta.name} (${bossNick}) rendeu-se e foi incorporada integralmente ao seu império.`,
        [
          { label: `Custo do acordo: -${formatBRL(cost)}`, tone: 'neutral' },
          { label: `Territórios anexados (+${gainedNames.length}): ${gainedNames.join(', ')}`, tone: 'positive' },
          { label: `Soldados incorporados: +${gainedSoldiers} (Efetivo: ${state.soldiers + gainedSoldiers})`, tone: 'positive' },
          { label: `Respeito +5 · ${rivalMeta.name} saída de cena como aliada incorporada`, tone: 'positive' },
        ],
        { factionId: rivalId, rng }
      );

      const updated: GameDataState = {
        ...state,
        rngState: rng.state(),
        cash: state.cash - cost,
        soldiers: state.soldiers + gainedSoldiers,
        respect: clamp(state.respect + 5, 0, 100),
        actionsRemaining: state.actionsRemaining - 1,
        territories: nextTerritories,
        pendingThreats: state.pendingThreats.filter((th) => th.attackerFactionId !== rivalId),
        rivals: {
          ...state.rivals,
          [rivalId]: {
            ...rival,
            eliminated: true,
            absorbedBy: state.playerFaction,
            bossStatus: 'Eliminado',
            soldiers: 0,
            morale: 0,
            relation: 'Aliado',
            lastActionOnPlayer: `Absorvida pacificamente pelo seu império`,
            lastActionWeek: state.week,
            lastQuote: allianceQuote,
          },
        },
        lastActionResult: actionResult,
        turnStats: {
          ...state.turnStats,
          conqueredNames: [...state.turnStats.conqueredNames, ...gainedNames],
          soldiersRecruited: state.turnStats.soldiersRecruited + gainedSoldiers,
          importantDeaths: [
            ...(state.turnStats.importantDeaths || []),
            `${rivalMeta.name} absorvida em bloco`,
          ],
        },
        newsFeed: [news, ...state.newsFeed].slice(0, 60),
        unreadNewsCount: state.unreadNewsCount + 1,
        logs: [
          makeLog(
            state.week,
            'income',
            `Absorção bem-sucedida! ${rivalMeta.name} (${bossNick}) entregou ${gainedNames.length} bairros e +${gainedSoldiers} soldados.`,
            rng
          ),
          ...state.logs,
        ].slice(0, 80),
      };
      return evaluateEndConditions(updated);
    }

    const rejectQuote = pickBossQuote(rivalId, 'betrayal', undefined, rng);
    const lostCost = Math.round(cost * 0.4);
    const nextTrust = clamp(mem.trust - 16, 0, 100);
    const actionResult = makeActionResult(
      state.week,
      `Absorção de ${rivalMeta.name}`,
      'ABSORÇÃO RECUSADA',
      'danger',
      `${bossNick} rejeitou a anexação (${chance}% de chance) e fechou as divisas.`,
      [
        { label: `Gasto perdido na tentativa: -${formatBRL(lostCost)}`, tone: 'negative' },
        { label: `Relação: ${rival.relation} → Hostil · Confiança: ${mem.trust}% → ${nextTrust}%`, tone: 'negative' },
        { label: `Fala de ${bossNick}: "${rejectQuote}"`, tone: 'neutral' },
      ],
      { factionId: rivalId, rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      cash: state.cash - lostCost,
      actionsRemaining: state.actionsRemaining - 1,
      rivals: {
        ...state.rivals,
        [rivalId]: {
          ...rival,
          relation: 'Hostil',
          truceWeeks: 0,
          aggression: clamp(rival.aggression + 20, 0, 100),
          lastActionOnPlayer: `Recusou absorção (${chance}% chance)`,
          lastActionWeek: state.week,
          lastQuote: rejectQuote,
          memory: {
            ...mem,
            trust: nextTrust,
            vengeance: clamp(mem.vengeance + 18, 0, 100),
          },
        },
      },
      lastActionResult: actionResult,
      logs: [
        makeLog(
          state.week,
          'alert',
          `${bossNick} (${rivalMeta.name}) recusou a absorção e tornou-se Hostil (-${formatBRL(lostCost)}).`,
          rng
        ),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  if (action === 'sabotar') {
    const cost = rival.tier === 'minor' ? 1800 : 3000;
    if (state.cash < cost) return state;
    const threatQuote = pickBossQuote(rivalId, 'threat', undefined, rng);
    const triggersScandal = ['bicho', 'policia', 'circulo_asfalto', 'guardioes_fe', 'maquina_politica'].includes(rivalId);
    const drainsCash = ['milicia', 'agiota', 'donos_porto', 'rede_fantasma', 'cla_interior'].includes(rivalId);
    const triggersStrike = rivalId === 'imperio_vans';
    const cutsComms = rivalId === 'irmandade_carcere';
    const soldierDrop = rivalId === 'trafico' || rivalId === 'filhos_baixada' ? Math.max(0, rival.soldiers - Math.max(3, rival.soldiers - 3)) : 0;
    const moraleDrop = triggersScandal ? 14 : 9;
    const effectLabel = triggersScandal
      ? 'Escândalo público exposto (Moral e ofensiva abaladas por 2 semanas)'
      : triggersStrike
      ? 'Greve sabotada paralisou frota de vans por 2 semanas'
      : cutsComms
      ? 'Comunicação do presídio cortada por 2 semanas'
      : drainsCash
      ? 'Caixa rival drenado em -R$ 4.800'
      : `${soldierDrop} soldados inimigos fora de combate`;

    const actionResult = makeActionResult(
      state.week,
      `Sabotagem contra ${rivalMeta.name}`,
      'SABOTAGEM EXECUTADA',
      'warning',
      `Operação velada atingiu o ponto fraco de ${bossNick} (${rivalMeta.name}).`,
      [
        { label: `Custo: -${formatBRL(cost)}`, tone: 'neutral' },
        { label: `Impacto no rival: ${effectLabel} · Moral -${moraleDrop}%`, tone: 'positive' },
        { label: `Calor +5% · Respeito +4`, tone: 'warning' },
        { label: `Relação com ${rivalMeta.name}: Hostil (prepara resposta por 3 sem.)`, tone: 'negative' },
      ],
      { factionId: rivalId, rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      cash: state.cash - cost,
      heat: clamp(state.heat + 5, 0, 100),
      respect: clamp(state.respect + 4, 0, 100),
      actionsRemaining: state.actionsRemaining - 1,
      rivals: {
        ...state.rivals,
        [rivalId]: {
          ...rival,
          relation: 'Hostil',
          truceWeeks: 0,
          cash: drainsCash ? Math.max(1000, rival.cash - 4800) : rival.cash,
          soldiers: rival.soldiers - soldierDrop,
          scandalWeeks: triggersScandal ? 2 : rival.scandalWeeks || 0,
          strikeWeeks: triggersStrike ? 2 : rival.strikeWeeks || 0,
          commsCutWeeks: cutsComms ? 2 : rival.commsCutWeeks || 0,
          strength: Math.max(6, rival.strength - 5),
          weakenedWeeks: Math.max(rival.weakenedWeeks, triggersScandal || cutsComms ? 3 : 2),
          aggression: clamp(rival.aggression + 20, 0, 100),
          retaliationUntilWeek: state.week + 3,
          morale: clamp(rival.morale - moraleDrop, 10, 100),
          lastActionOnPlayer: triggersScandal
            ? 'Alvo de escândalo após sabotagem sua'
            : triggersStrike
            ? 'Linhas de vans paralisadas por greve sabotada'
            : cutsComms
            ? 'Comunicação do presídio bloqueada'
            : drainsCash
            ? 'Caixa drenado por sabotagem sua'
            : 'Sabotada por você · Planeja resposta',
          lastActionWeek: state.week,
          lastQuote: threatQuote,
          memory: {
            ...mem,
            assassinationsAndSpyCaught: mem.assassinationsAndSpyCaught + 1,
            trust: clamp(mem.trust - 22, 0, 100),
            vengeance: clamp(mem.vengeance + 24, 0, 100),
          },
        },
      },
      lastActionResult: actionResult,
      logs: [
        makeLog(
          state.week,
          'combat',
          `Sabotagem contra ${bossNick} (${rivalMeta.name}): ${effectLabel}. Calor +5%, Respeito +4.`,
          rng
        ),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  const brokeAlliance = rival.relation === 'Aliado';
  const warQuote = pickBossQuote(rivalId, brokeAlliance ? 'betrayal' : 'attack', undefined, rng);
  const warNews = makeNews(
    state.week,
    'Invasão',
    `${FACTIONS[state.playerFaction].name} declara guerra a ${bossNick} (${rivalMeta.name})`,
    `${brokeAlliance ? 'Pacto rompido de forma abrupta! ' : ''}${bossNick} respondeu nas ruas: "${warQuote}"`,
    `Guerra aberta com ${rivalMeta.name}`,
    true,
    rng
  );

  const actionResult = makeActionResult(
    state.week,
    `Conflito com ${rivalMeta.name}`,
    'GUERRA DECLARADA',
    'danger',
    `${brokeAlliance ? 'Você rompeu a aliança e declarou ' : 'Você declarou '}guerra aberta contra ${bossNick} (${rivalMeta.name}).`,
    [
      { label: `Relação: ${rival.relation} → Hostil`, tone: 'negative' },
      { label: `Respeito +5 · Calor +5%`, tone: 'warning' },
      { label: `${bossNick} mobilizará retaliações pelas próximas 5 semanas`, tone: 'negative' },
      { label: `Resposta: "${warQuote}"`, tone: 'neutral' },
    ],
    { factionId: rivalId, rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    respect: clamp(state.respect + 5, 0, 100),
    heat: clamp(state.heat + 5, 0, 100),
    actionsRemaining: state.actionsRemaining - 1,
    rivals: {
      ...state.rivals,
      [rivalId]: {
        ...rival,
        relation: 'Hostil',
        truceWeeks: 0,
        aggression: clamp(rival.aggression + 25, 0, 100),
        retaliationUntilWeek: state.week + 5,
        lastActionOnPlayer: brokeAlliance ? 'Traído por você na aliança!' : 'Guerra aberta declarada',
        lastActionWeek: state.week,
        lastQuote: warQuote,
        memory: {
          ...mem,
          alliancesBrokenByPlayer: mem.alliancesBrokenByPlayer + (brokeAlliance ? 1 : 0),
          trust: clamp(mem.trust - (brokeAlliance ? 35 : 18), 0, 100),
          vengeance: clamp(mem.vengeance + (brokeAlliance ? 35 : 20), 0, 100),
        },
      },
    },
    lastActionResult: actionResult,
    newsFeed: [warNews, ...state.newsFeed].slice(0, 60),
    unreadNewsCount: state.unreadNewsCount + 1,
    logs: [
      makeLog(
        state.week,
        'alert',
        `Guerra aberta contra ${bossNick} (${rivalMeta.name})! "${warQuote}"`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function decideBossWeeklyAction(
  fId: FactionId,
  r: RivalState,
  rivalTerrsCount: number,
  nextWeek: number,
  playerHeat: number,
  playerCash: number,
  creditDebt: number,
  politics: CityPoliticsState,
  difficulty: DifficultyId,
  hasWeakAdjacentMinor = false,
  rng?: SeededRng
): { action: BossWeeklyActionType; label: string; intendedSummary: string } {
  const mem = r.memory;
  const a = r.attributes || FACTION_BOSSES[fId].baseAttributes;
  const lowCashThreshold = r.tier === 'minor' ? 2400 : 5200;

  if ((r.commsCutWeeks || 0) > 0) {
    return {
      action: 'recuar',
      label: 'Comunicação bloqueada no presídio; tropa sem ordens',
      intendedSummary: 'Restabelecer contato após bloqueio de visitas',
    };
  }
  if ((r.strikeWeeks || 0) > 0) {
    return {
      action: 'recuar',
      label: 'Frota parada por greve e fiscalização',
      intendedSummary: 'Contornar paralisação nas linhas de transporte',
    };
  }

  const scores: Record<BossWeeklyActionType, number> = {
    invadir: a.aggressiveness * 0.52 + a.expansionTendency * 0.44 + mem.vengeance * 0.32 - a.patience * 0.14,
    fortificar: a.fortifyTendency * 0.65 + (r.morale < 55 ? 20 : 0) + (nextWeek % 3 === 0 ? 12 : 0),
    recrutar: (r.soldiers < (r.tier === 'minor' ? 10 : 20) ? 38 : 14) + a.aggressiveness * 0.25 + (r.cash >= 2800 ? 12 : -40),
    comprar_armas: (r.weapons.fuzis < (r.tier === 'minor' ? 2 : 6) ? 30 : 8) + a.intelligence * 0.22 + (r.cash >= 5000 ? 14 : -45),
    negocio: a.greed * 0.45 + a.patience * 0.28 + (r.cash < lowCashThreshold * 1.4 ? 22 : 0),
    subornar: a.charisma * 0.42 + a.intelligence * 0.34 - a.aggressiveness * 0.15 + (r.relation !== 'Aliado' && nextWeek > 3 ? 12 : -45),
    financiar_rival: a.intelligence * 0.44 + a.greed * 0.28 + a.betrayalTendency * 0.25 + (r.relation === 'Hostil' && r.cash >= 6500 ? 18 : -50),
    espionar: a.intelligence * 0.52 + a.patience * 0.2 + (r.cash >= 2000 ? 10 : -35),
    operacao_policial: fId === 'policia' ? 35 + playerHeat * 0.65 + (politics.currentGovernor === 'Linha Dura' ? 28 : 0) : -100,
    cobrar_divida: a.greed * 0.56 + (creditDebt > 0 || mem.unpaidDebts > 0 || playerCash < 8000 ? 28 : 4) + (r.relation === 'Aliado' ? -45 : 8),
    sabotar: a.betrayalTendency * 0.45 + a.intelligence * 0.32 + mem.vengeance * 0.25 + (r.relation !== 'Aliado' && nextWeek > 3 ? 10 : -45),
    propor_acordo: a.negotiationTendency * 0.62 + a.charisma * 0.24 - mem.vengeance * 0.35 + (r.relation === 'Neutro' ? 14 : -45),
    recuar: (r.morale < 36 ? 38 : 0) + (r.heat >= 72 ? a.fearOfPolice * 0.55 : 0) + ((r.scandalWeeks || 0) > 0 ? 45 : 0) + (r.cash < lowCashThreshold ? 24 : 0),
    absorver_menor:
      r.tier === 'major' && hasWeakAdjacentMinor && r.cash >= 5500
        ? a.expansionTendency * 0.45 + a.greed * 0.35 + 18
        : -100,
  };

  if (fId === 'trafico') {
    scores.invadir += (r.retaliationUntilWeek || 0) >= nextWeek ? 24 : 10;
    scores.recuar -= a.vengeanceDrive * 0.25;
  } else if (fId === 'milicia') {
    if (r.cash < lowCashThreshold) {
      scores.cobrar_divida += 32;
      scores.recuar += 22;
      scores.invadir -= 28;
    } else {
      scores.fortificar += 14;
    }
  } else if (fId === 'policia') {
    if (politics.currentGovernor === 'Negociador' && playerHeat < 46) {
      scores.recuar += 26;
      scores.propor_acordo += 22;
      scores.invadir -= 22;
    }
    if (playerHeat >= 60) {
      scores.operacao_policial += 24;
      scores.invadir += 14;
    }
  } else if (fId === 'bicho') {
    if (nextWeek <= 5 && r.relation === 'Neutro') {
      scores.invadir -= 30;
      scores.negocio += 20;
      scores.subornar += 16;
    }
  } else if (fId === 'agiota') {
    if (r.cash < 5500) {
      scores.cobrar_divida += 28;
      scores.recuar += 22;
      scores.invadir -= 24;
    }
  } else if (fId === 'rede_fantasma') {
    scores.espionar += 24;
    scores.sabotar += 22;
    scores.invadir -= 18;
  } else if (fId === 'guardioes_fe' || fId === 'velha_guarda') {
    scores.fortificar += 16;
    scores.propor_acordo += 14;
    scores.sabotar -= 22;
  } else if (fId === 'maquina_politica') {
    if (politics.currentGovernor === 'Linha Dura') scores.recuar += 22;
    scores.subornar += 20;
  }

  if (difficulty === 'implacavel') {
    scores.invadir += 10;
    scores.recrutar += 8;
  }
  if (nextWeek <= 3) {
    scores.invadir -= 18;
    scores.sabotar -= 25;
  }
  if (rivalTerrsCount <= 1) {
    scores.fortificar += 14;
  }

  const ranked = (Object.keys(scores) as BossWeeklyActionType[])
    .filter((k) => scores[k] > -50)
    .sort((x, y) => scores[y] - scores[x]);

  const roll = rng ? rng.next() : 0.5;
  const picked =
    ranked.length >= 2 && scores[ranked[0]] - scores[ranked[1]] < 8 && roll < 0.35
      ? ranked[1]
      : ranked[0] || 'negocio';

  const labelMap: Record<BossWeeklyActionType, { label: string; intended: string }> = {
    invadir: {
      label: 'Mobilizou tropas para ofensiva na divisa',
      intended: 'Expandir território contra vizinhos vulneráveis',
    },
    fortificar: {
      label: 'Fortificou barricadas e defesas locais',
      intended: 'Reforçar defesas nos bairros sob controle',
    },
    recrutar: {
      label: 'Recrutou novos combatentes para o bonde',
      intended: 'Ampliar tropa antes do próximo confronto',
    },
    comprar_armas: {
      label: 'Adquiriu armamento pesado e munição',
      intended: 'Elevar poder bélico do arsenal',
    },
    negocio: {
      label: 'Expandiu negócios clandestinos e lavagem',
      intended: 'Acumular caixa com operações locais',
    },
    subornar: {
      label: 'Comprou influência e plantou notas contra rivais',
      intended: 'Pressionar adversários via contatos e mídia',
    },
    financiar_rival: {
      label: 'Financiou terceiros nos bastidores contra você',
      intended: 'Armar e pagar outro rival para desgastar você',
    },
    espionar: {
      label: 'Infiltrou olheiros para mapear pontos fracos',
      intended: 'Coletar inteligência sobre bairros vulneráveis',
    },
    operacao_policial: {
      label: 'Deflagrou blitz e apreensão em rotas ilegais',
      intended: 'Executar operação contra bocas e esquemas ilegais',
    },
    cobrar_divida: {
      label: 'Executou cobrança de taxas e juros na praça',
      intended: 'Asfixiar caixa alheio e cobrar contratos',
    },
    sabotar: {
      label: 'Executou sabotagem velada em estruturas vizinhas',
      intended: 'Desestabilizar finanças e defesa adversária',
    },
    propor_acordo: {
      label: 'Abriu canal reservado de negociação',
      intended: 'Propor pacto ou acordo financeiro',
    },
    recuar: {
      label: 'Recolheu tropas para conter desgaste e recuperar fôlego',
      intended: 'Recuar temporariamente e evitar exposição',
    },
    absorver_menor: {
      label: 'Pressionou facção menor vizinha para anexação',
      intended: 'Absorver grupo menor enfraquecido na fronteira',
    },
  };

  return {
    action: picked,
    label: labelMap[picked].label,
    intendedSummary: labelMap[picked].intended,
  };
}

export function resolvePendingRivalAttacksStep(params: {
  state: GameDataState;
  nextWeek: number;
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  soldiers: number;
  respect: number;
  weapons: Record<string, number>;
  counterAttackBonus: Partial<Record<FactionId, number>>;
  rng: SeededRng;
}): {
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  soldiers: number;
  respect: number;
  weapons: Record<string, number>;
  counterAttackBonus: Partial<Record<FactionId, number>>;
  attacksSuffered: WeeklyAttackResult[];
  territoriesLost: string[];
  soldiersLost: number;
  soldiersWounded: number;
  soldiersImprisoned: number;
  logs: LogEntry[];
  news: NewsItem[];
} {
  const { state, nextWeek, rng } = params;
  let nextTerritories = params.territories;
  const nextRivals = { ...params.rivals };
  let nextSoldiers = params.soldiers;
  let nextRespect = params.respect;
  let nextWeapons = { ...params.weapons };
  const nextCounterAttackBonus = { ...params.counterAttackBonus };
  const attacksSuffered: WeeklyAttackResult[] = [];
  const territoriesLost: string[] = [];
  const logs: LogEntry[] = [];
  const news: NewsItem[] = [];
  let soldiersLost = 0;
  let soldiersWounded = 0;
  let soldiersImprisoned = 0;

  const maxAttacksCap =
    state.difficulty === 'iniciante' ? 1 : state.difficulty === 'veterano' ? 2 : 3;
  let attacksExecuted = 0;

  for (const threat of state.pendingThreats || []) {
    if (attacksExecuted >= maxAttacksCap) break;

    const target = nextTerritories.find((t) => t.id === threat.targetTerritoryId);
    const staging = nextTerritories.find((t) => t.id === threat.stagingTerritoryId);
    const attacker = nextRivals[threat.attackerFactionId];
    const attackerCfg = getFactionMeta(threat.attackerFactionId);

    if (
      !attacker ||
      attacker.eliminated ||
      !target ||
      target.owner !== state.playerFaction ||
      !staging ||
      staging.owner !== threat.attackerFactionId
    ) {
      continue;
    }

    const bossNick = attacker.bossNickname || FACTION_BOSSES[threat.attackerFactionId].nickname;
    const currentPlayerTerrCount = nextTerritories.filter((t) => t.owner === state.playerFaction).length;

    if (currentPlayerTerrCount <= 1 && state.difficulty !== 'implacavel' && nextSoldiers > 0) {
      attacksSuffered.push({
        id: `atk-${nextWeek}-${threat.id}`,
        attackerFactionId: threat.attackerFactionId,
        territoryId: target.id,
        territoryName: target.name,
        outcome: 'aborted',
        riskAtExecution: 'Baixo',
        playerSoldiersLost: 0,
        playerSoldiersWounded: 0,
        playerSoldiersImprisoned: 0,
        attackerSoldiersLost: 1,
        respectDelta: 1,
        businessesLost: [],
        weaponsLost: [],
        structureLost: false,
        summary: `${attackerCfg.name} hesitou diante do último reduto defensivo em ${target.name}.`,
      });
      continue;
    }

    if (attacker.relation === 'Aliado') {
      attacksSuffered.push({
        id: `atk-${nextWeek}-${threat.id}`,
        attackerFactionId: threat.attackerFactionId,
        territoryId: target.id,
        territoryName: target.name,
        outcome: 'aborted',
        riskAtExecution: 'Baixo',
        playerSoldiersLost: 0,
        playerSoldiersWounded: 0,
        playerSoldiersImprisoned: 0,
        attackerSoldiersLost: 0,
        respectDelta: 0,
        businessesLost: [],
        weaponsLost: [],
        structureLost: false,
        summary: `Pacto aliado impediu ataque de ${attackerCfg.name} contra ${target.name}.`,
      });
      continue;
    }

    const liveEval = evaluateThreatRisk(
      { ...state, soldiers: nextSoldiers, respect: nextRespect, territories: nextTerritories, rivals: nextRivals },
      threat
    );

    const abortChance =
      (threat.attackerFactionId === 'trafico' || threat.attackerFactionId === 'filhos_baixada') &&
      (attacker.memory?.vengeance || 0) >= 60
        ? 0.35
        : 0.78;
    if (liveEval.winProb <= 18 && rng.next() < abortChance) {
      const retreatQuote = pickBossQuote(threat.attackerFactionId, 'retreat', target.name, rng);
      nextRivals[threat.attackerFactionId] = {
        ...attacker,
        morale: clamp(attacker.morale - 4, 12, 100),
        lastActionOnPlayer: `Desistiu de atacar ${target.name} (defesa reforçada)`,
        lastActionWeek: nextWeek,
        lastQuote: retreatQuote,
      };
      attacksSuffered.push({
        id: `atk-${nextWeek}-${threat.id}`,
        attackerFactionId: threat.attackerFactionId,
        territoryId: target.id,
        territoryName: target.name,
        outcome: 'aborted',
        riskAtExecution: liveEval.riskLevel,
        playerSoldiersLost: 0,
        playerSoldiersWounded: 0,
        playerSoldiersImprisoned: 0,
        attackerSoldiersLost: 0,
        respectDelta: 2,
        businessesLost: [],
        weaponsLost: [],
        structureLost: false,
        summary: `${bossNick} (${attackerCfg.name}) recuou de ${target.name} ao constatar defesa sólida (${liveEval.defensePower} pts).`,
        bossQuote: retreatQuote,
      });
      nextRespect = clamp(nextRespect + 2, 0, 100);
      logs.push(
        makeLog(
          nextWeek,
          'combat',
          `${bossNick} desistiu da invasão contra ${target.name}! "${retreatQuote}"`,
          rng
        )
      );
      continue;
    }

    attacksExecuted += 1;
    const roll = rng.next() * 100;
    const attackerWon = roll <= liveEval.winProb;
    const armorMitigation = Math.min(2, Math.floor((nextWeapons.colete_tatico || 0) / 5));
    const attMem = attacker.memory || createDefaultBossMemory(threat.attackerFactionId, state.playerFaction);

    if (attackerWon) {
      const lostBizNames = (target.businesses || []).map((b) => TERRITORY_BUSINESSES[b].name);
      const structureLost = target.hasStructure;

      nextTerritories = nextTerritories.map((t) =>
        t.id === target.id
          ? {
              ...t,
              owner: threat.attackerFactionId,
              hasStructure: false,
              businesses: [],
              staff: {},
              defense: Math.max(8, t.defense - 2),
              localHeat: clamp(t.localHeat + 10, 0, 100),
            }
          : t
      );

      const totalHit = Math.min(
        nextSoldiers,
        Math.max(1, 3 - armorMitigation + (liveEval.winProb >= 70 ? 1 : 0))
      );
      const dead = totalHit >= 2 ? totalHit - 1 : totalHit;
      const rem = Math.max(0, totalHit - dead);
      const imprisoned =
        rem > 0 && (threat.attackerFactionId === 'policia' || rng.next() < 0.35) ? 1 : 0;
      const wounded = Math.max(0, rem - imprisoned);

      const { nextWeapons: afterLossWeapons, lostLabels } = applyWeaponLoss(nextWeapons, 1);
      nextWeapons = afterLossWeapons;

      const attackerLoss = 1 + rng.int(2);
      const respectDrop = -5;
      const winQuote = pickBossQuote(threat.attackerFactionId, 'attack', target.name, rng);

      nextSoldiers = Math.max(0, nextSoldiers - (dead + wounded + imprisoned));
      soldiersLost += dead;
      soldiersWounded += wounded;
      soldiersImprisoned += imprisoned;
      nextRespect = clamp(nextRespect + respectDrop, 0, 100);
      territoriesLost.push(target.name);

      const moraleBoost = threat.attackerFactionId === 'trafico' ? 11 : 6;
      nextRivals[threat.attackerFactionId] = {
        ...attacker,
        soldiers: Math.max(4, attacker.soldiers - attackerLoss),
        morale: clamp(attacker.morale + moraleBoost, 15, 100),
        lastActionOnPlayer: `Tomou ${target.name} de você`,
        lastActionWeek: nextWeek,
        lastQuote: winQuote,
        memory: {
          ...attMem,
          battlesWonVsPlayer: attMem.battlesWonVsPlayer + 1,
          vengeance: clamp(attMem.vengeance - 10, 10, 100),
        },
      };

      const casualtyParts: string[] = [];
      if (dead > 0) casualtyParts.push(`${dead} morto(s)`);
      if (wounded > 0) casualtyParts.push(`${wounded} ferido(s)`);
      if (imprisoned > 0) casualtyParts.push(`${imprisoned} preso(s)`);
      const casualtyText = casualtyParts.length > 0 ? casualtyParts.join(', ') : 'sem baixas';
      const weaponText = lostLabels.length > 0 ? ` Armas perdidas: ${lostLabels.join(', ')}.` : '';
      const bizText =
        lostBizNames.length > 0 ? ` Negócios perdidos: ${lostBizNames.join(', ')}.` : '';
      const summary = `${bossNick} (${attackerCfg.name}) invadiu e tomou ${target.name} (risco ${liveEval.riskLevel}). Baixas: ${casualtyText}. ${respectDrop} Respeito.${weaponText}${bizText}`;

      attacksSuffered.push({
        id: `atk-${nextWeek}-${threat.id}`,
        attackerFactionId: threat.attackerFactionId,
        territoryId: target.id,
        territoryName: target.name,
        outcome: 'lost',
        riskAtExecution: liveEval.riskLevel,
        playerSoldiersLost: dead,
        playerSoldiersWounded: wounded,
        playerSoldiersImprisoned: imprisoned,
        attackerSoldiersLost: attackerLoss,
        respectDelta: respectDrop,
        businessesLost: lostBizNames,
        weaponsLost: lostLabels,
        structureLost,
        summary,
        bossQuote: winQuote,
      });

      logs.push(makeLog(nextWeek, 'alert', `DERROTA DEFENSIVA: ${summary} "${winQuote}"`, rng));
      news.push(
        makeNews(
          nextWeek,
          'Invasão',
          `${bossNick} toma ${target.name} para ${attackerCfg.name} após confronto`,
          `Sem resistência suficiente no perímetro de ${target.zone}, forças de ${attackerCfg.name} ocuparam o setor. ${bossNick} declarou: "${winQuote}"`,
          `Você perdeu ${target.name} · ${casualtyText}`,
          true,
          rng
        )
      );
    } else {
      const totalHit = Math.min(
        nextSoldiers,
        Math.max(0, (liveEval.winProb >= 45 ? 2 : 1) - armorMitigation)
      );
      const dead = totalHit >= 2 ? 1 : totalHit === 1 && rng.next() < 0.45 ? 1 : 0;
      const wounded = Math.max(0, totalHit - dead);
      const attackerLoss = 3 + rng.int(3);
      const respectGain = 4;
      const loseQuote = pickBossQuote(threat.attackerFactionId, 'defeat', target.name, rng);

      nextTerritories = nextTerritories.map((t) =>
        t.id === target.id
          ? {
              ...t,
              defendedWeek: nextWeek,
              localHeat: clamp(t.localHeat + 5, 0, 100),
            }
          : t
      );

      nextSoldiers = Math.max(0, nextSoldiers - (dead + wounded));
      soldiersLost += dead;
      soldiersWounded += wounded;
      nextRespect = clamp(nextRespect + respectGain, 0, 100);
      nextCounterAttackBonus[threat.attackerFactionId] = nextWeek + 1;

      nextRivals[threat.attackerFactionId] = {
        ...attacker,
        soldiers: Math.max(4, attacker.soldiers - attackerLoss),
        morale: clamp(attacker.morale - 9, 12, 100),
        lastActionOnPlayer: `Ataque repelido em ${target.name} (contra-ataque aberto)`,
        lastActionWeek: nextWeek,
        lastQuote: loseQuote,
        memory: {
          ...attMem,
          battlesLostVsPlayer: attMem.battlesLostVsPlayer + 1,
          humiliations: attMem.humiliations + 1,
          vengeance: clamp(attMem.vengeance + (threat.attackerFactionId === 'trafico' ? 20 : 12), 0, 100),
          trust: clamp(attMem.trust - 6, 0, 100),
        },
      };

      const defCasualties: string[] = [];
      if (dead > 0) defCasualties.push(`${dead} morto(s)`);
      if (wounded > 0) defCasualties.push(`${wounded} ferido(s)`);
      const defCasText = defCasualties.length > 0 ? ` Suas baixas: ${defCasualties.join(', ')}.` : ' Sem baixas suas.';
      const summary = `Defesa vitoriosa em ${target.name} contra ${bossNick}! Inimigo perdeu ${attackerLoss} soldados e moral (-9).${defCasText} Contra-ataque liberado (-40% custo).`;

      attacksSuffered.push({
        id: `atk-${nextWeek}-${threat.id}`,
        attackerFactionId: threat.attackerFactionId,
        territoryId: target.id,
        territoryName: target.name,
        outcome: 'defended',
        riskAtExecution: liveEval.riskLevel,
        playerSoldiersLost: dead,
        playerSoldiersWounded: wounded,
        playerSoldiersImprisoned: 0,
        attackerSoldiersLost: attackerLoss,
        respectDelta: respectGain,
        businessesLost: [],
        weaponsLost: [],
        structureLost: false,
        summary,
        bossQuote: loseQuote,
      });

      logs.push(makeLog(nextWeek, 'combat', `DEFESA VITORIOSA: ${summary} "${loseQuote}"`, rng));
      news.push(
        makeNews(
          nextWeek,
          'Segurança',
          `Ofensiva de ${bossNick} (${attackerCfg.name}) é repelida em ${target.name}`,
          `A linha de contenção resistiu ao cerco em ${target.zone}. ${bossNick} reagiu após a baixa: "${loseQuote}"`,
          `${target.name} defendido · +4 Respeito · Contra-ataque liberado`,
          true,
          rng
        )
      );
    }
  }

  return {
    territories: nextTerritories,
    rivals: nextRivals,
    soldiers: nextSoldiers,
    respect: nextRespect,
    weapons: nextWeapons,
    counterAttackBonus: nextCounterAttackBonus,
    attacksSuffered,
    territoriesLost,
    soldiersLost,
    soldiersWounded,
    soldiersImprisoned,
    logs,
    news,
  };
}

export function simulateRivalsTurnStep(params: {
  state: GameDataState;
  nextWeek: number;
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  cash: number;
  heat: number;
  politics: CityPoliticsState;
  rng: SeededRng;
}): {
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  cash: number;
  heat: number;
  bossProposalQueue: FactionId[];
  importantDeaths: string[];
  logs: LogEntry[];
  news: NewsItem[];
} {
  const { state, nextWeek, politics, rng } = params;
  let nextTerritories = params.territories;
  const nextRivals = { ...params.rivals };
  let nextCash = params.cash;
  let nextHeat = params.heat;
  const bossProposalQueue: FactionId[] = [];
  const importantDeaths: string[] = [];
  const logs: LogEntry[] = [];
  const news: NewsItem[] = [];

  ALL_FACTION_IDS.forEach((fId) => {
    if (fId === state.playerFaction) return;
    const r = nextRivals[fId];
    if (!r || r.eliminated) return;

    const meta = getFactionMeta(fId);
    const boss = FACTION_BOSSES[fId];
    let currentBossName = r.bossName || boss.name;
    let currentBossNick = r.bossNickname || boss.nickname;
    let currentBossStatus = r.bossStatus || 'Ativo';
    const attrs = r.attributes || boss.baseAttributes;
    const mem = r.memory || createDefaultBossMemory(fId, state.playerFaction);
    const rivalTerrs = nextTerritories.filter((t) => t.owner === fId);

    if (rivalTerrs.length === 0) {
      nextRivals[fId] = {
        ...r,
        eliminated: true,
        soldiers: 0,
        lastActionOnPlayer: `${meta.name} perdeu todos os territórios`,
        lastActionWeek: nextWeek,
      };
      news.push(
        makeNews(
          nextWeek,
          'Invasão',
          `${meta.name} perde sua última área e é eliminada da disputa`,
          `Sem bases operacionais na cidade, o grupo liderado por ${currentBossNick} saiu de cena.`,
          `${meta.name} eliminada do mapa`,
          false,
          rng
        )
      );
      return;
    }

    const isMinor = r.tier === 'minor' || !isMajorFaction(fId);
    const rivalTerrIdSet = new Set(rivalTerrs.map((t) => t.id));
    const weakAdjacentMinorId = !isMinor
      ? MINOR_FACTION_IDS.find((mId) => {
          const mr = nextRivals[mId];
          if (!mr || mr.eliminated || mr.memory?.protectionPactWith === state.playerFaction) return false;
          const mTerrs = nextTerritories.filter((t) => t.owner === mId);
          return (
            mTerrs.length >= 1 &&
            mTerrs.length <= 2 &&
            mTerrs.some((mt) => mt.neighbors.some((nId) => rivalTerrIdSet.has(nId)))
          );
        })
      : undefined;

    const incomePerTerr = isMinor
      ? 680
      : fId === 'milicia' || fId === 'agiota'
      ? 1150
      : fId === 'bicho'
      ? 1050
      : 900;
    const soldierUpkeep = isMinor ? 48 : fId === 'agiota' ? 80 : fId === 'trafico' ? 50 : 65;
    const soldierCap = isMinor ? 26 : 78;
    const cashFloor = isMinor ? 950 : 1800;
    const rivalIncome = rivalTerrs.length * incomePerTerr - r.soldiers * soldierUpkeep;

    let nextRivalCash = Math.max(cashFloor, r.cash + rivalIncome);
    let nextRivalSoldiers = r.soldiers;
    const nextRivalWeapons = { ...r.weapons };
    const nextRivalDrugs = {
      maconha: clamp(
        r.drugStock.maconha + (fId === 'trafico' ? 8 : isMinor ? 2 : 3) - Math.floor(rivalTerrs.length * 0.3),
        4,
        isMinor ? 90 : 250
      ),
      cocaina: clamp(
        r.drugStock.cocaina + (fId === 'trafico' ? 4 : 1) - Math.floor(rivalTerrs.length * 0.15),
        2,
        isMinor ? 65 : 160
      ),
      crack: clamp(
        r.drugStock.crack + (fId === 'trafico' ? 5 : 1) - Math.floor(rivalTerrs.length * 0.15),
        2,
        isMinor ? 65 : 160
      ),
    };
    let nextMorale = clamp(r.morale + (rivalTerrs.length >= 4 ? 1 : -1), 16, 98);
    let nextRivalHeat = r.heat;
    let nextAggression = r.aggression;
    let nextTrust = mem.trust;
    let nextVengeance = mem.vengeance;
    let alliancesBrokenByBoss = mem.alliancesBrokenByBoss;
    let nextProtectionPact = mem.protectionPactWith;
    let lastAction = r.lastActionOnPlayer;
    let lastActionWeek = r.lastActionWeek;
    let lastQuote = r.lastQuote || boss.quotes.deal[0];
    const nextScandalWeeks = Math.max(0, (r.scandalWeeks || 0) - 1);
    const nextCommsCutWeeks = Math.max(0, (r.commsCutWeeks || 0) - 1);
    const nextStrikeWeeks = Math.max(0, (r.strikeWeeks || 0) - 1);
    let nextAnnouncedNewPower = Boolean(r.announcedAsNewPower);

    const decision = decideBossWeeklyAction(
      fId,
      r,
      rivalTerrs.length,
      nextWeek,
      nextHeat,
      nextCash,
      state.finance.creditDebt,
      politics,
      state.difficulty,
      Boolean(weakAdjacentMinorId),
      rng
    );

    if (decision.action === 'recrutar' && nextRivalCash >= (isMinor ? 1900 : 2800)) {
      const recruitQty = isMinor ? 3 : fId === 'trafico' ? 6 : 4;
      const cost = isMinor ? 1900 : fId === 'trafico' ? 2800 : 3600;
      nextRivalCash -= cost;
      nextRivalSoldiers = Math.min(soldierCap, nextRivalSoldiers + recruitQty);
      if (fId === 'trafico' || fId === 'filhos_baixada') nextRivalHeat = clamp(nextRivalHeat + 4, 5, 95);
    } else if (decision.action === 'comprar_armas' && nextRivalCash >= (isMinor ? 3200 : 5200)) {
      const cost = isMinor ? 3200 : 5200;
      nextRivalCash -= cost;
      nextRivalWeapons.fuzis += isMinor ? 1 : 2;
      if (fId === 'policia' && nextRivalCash >= 7500) {
        nextRivalCash -= 4500;
        nextRivalWeapons.blindados += 1;
      }
    } else if (decision.action === 'fortificar' && rivalTerrs.length > 0 && nextRivalCash >= (isMinor ? 1400 : 2400)) {
      nextRivalCash -= isMinor ? 1400 : 2400;
      const weakestOwn = [...rivalTerrs].sort((a, b) => a.defense - b.defense)[0];
      if (weakestOwn) {
        nextTerritories = nextTerritories.map((t) =>
          t.id === weakestOwn.id ? { ...t, defense: Math.min(34, t.defense + 3) } : t
        );
      }
      nextMorale = clamp(nextMorale + 3, 16, 98);
    } else if (decision.action === 'negocio') {
      nextRivalCash += isMinor ? 1950 : fId === 'bicho' ? 4200 : 3200;
      if (fId === 'trafico' || fId === 'donos_porto') {
        nextRivalDrugs.cocaina = Math.min(180, nextRivalDrugs.cocaina + (isMinor ? 5 : 14));
        nextRivalHeat = clamp(nextRivalHeat + 3, 5, 95);
      }
    } else if (decision.action === 'recuar') {
      nextMorale = clamp(nextMorale - 2, 16, 98);
      nextRivalHeat = clamp(nextRivalHeat - 7, 5, 92);
      nextRivalCash += isMinor ? 750 : 1200;
      lastQuote = pickBossQuote(fId, 'retreat', undefined, rng);
      lastAction = `${currentBossNick}: ${decision.label}`;
      lastActionWeek = nextWeek;
    } else if (decision.action === 'espionar') {
      nextRivalCash = Math.max(cashFloor, nextRivalCash - (isMinor ? 900 : 1500));
      nextAggression = clamp(nextAggression + 3, 10, 100);
      lastAction = `${currentBossNick} monitora seus pontos vulneráveis`;
      lastActionWeek = nextWeek;
    } else if (decision.action === 'subornar' && nextWeek > 4 && r.relation !== 'Aliado') {
      nextRivalCash = Math.max(cashFloor, nextRivalCash - (isMinor ? 1300 : 2200));
      if (rng.next() < 0.55) {
        nextHeat = clamp(nextHeat + 2, 0, 100);
      }
      lastQuote = pickBossQuote(fId, 'deal', undefined, rng);
      lastAction = `${currentBossNick} subornou contatos (+2% Calor para você)`;
      lastActionWeek = nextWeek;
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `${currentBossNick} (${meta.name}) movimentou subornos na imprensa (+2% Calor).`,
          rng
        )
      );
    } else if (decision.action === 'sabotar' && nextWeek > 4 && r.relation !== 'Aliado' && nextRivalCash >= 1800) {
      nextRivalCash = Math.max(cashFloor, nextRivalCash - 1600);
      const sabLoss = Math.min(1100, Math.max(350, Math.round(Math.max(0, nextCash) * 0.03)));
      nextCash -= sabLoss;
      if (rng.next() < 0.55) {
        nextHeat = clamp(nextHeat + 2, 0, 100);
      }
      lastQuote = pickBossQuote(fId, 'threat', undefined, rng);
      lastAction = `${currentBossNick} sabotou rotas locais (-${formatBRL(sabLoss)}, +2% Calor)`;
      lastActionWeek = nextWeek;
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `SABOTAGEM: ${currentBossNick} (${meta.name}) atingiu pontos operacionais (-${formatBRL(sabLoss)}, +2% Calor).`,
          rng
        )
      );
    } else if (decision.action === 'operacao_policial' && fId === 'policia' && nextWeek > 4 && r.relation !== 'Aliado') {
      const illegalTerrs = nextTerritories.filter(
        (t) =>
          t.owner === state.playerFaction &&
          (t.businesses || []).some((b) => ['maconha', 'cocaina', 'crack', 'prostituicao'].includes(b))
      );
      if (illegalTerrs.length > 0 && rng.next() < 0.35) {
        const hit = illegalTerrs[0];
        nextHeat = clamp(nextHeat + 2, 0, 100);
        nextCash = Math.max(-18000, nextCash - 900);
        lastQuote = pickBossQuote('policia', 'attack', hit.name, rng);
        lastAction = `Blitz da Força Tática em ${hit.name} (-R$ 900)`;
        lastActionWeek = nextWeek;
        logs.push(
          makeLog(
            nextWeek,
            'alert',
            `${currentBossNick} comandou blitz contra negócios ilegais em ${hit.name} (-R$ 900, +2% Calor).`,
            rng
          )
        );
      }
    } else if (decision.action === 'financiar_rival' && r.relation !== 'Aliado' && nextRivalCash >= 6000) {
      const hostileOther = ALL_FACTION_IDS.find(
        (otherId) =>
          otherId !== state.playerFaction &&
          otherId !== fId &&
          !nextRivals[otherId]?.eliminated &&
          nextRivals[otherId]?.relation === 'Hostil'
      );
      if (hostileOther) {
        const otherMeta = getFactionMeta(hostileOther);
        nextRivalCash -= 4000;
        nextRivals[hostileOther] = {
          ...nextRivals[hostileOther],
          cash: nextRivals[hostileOther].cash + 4000,
          soldiers: nextRivals[hostileOther].soldiers + 4,
          aggression: clamp(nextRivals[hostileOther].aggression + 10, 0, 100),
        };
        lastQuote = pickBossQuote(fId, 'deal', undefined, rng);
        lastAction = `${currentBossNick} financiou tropas de ${otherMeta.name} contra você`;
        lastActionWeek = nextWeek;
        logs.push(
          makeLog(
            nextWeek,
            'alert',
            `${currentBossNick} (${meta.name}) financiou ${otherMeta.name} nos bastidores!`,
            rng
          )
        );
      }
    } else if (decision.action === 'cobrar_divida' && nextWeek > 3 && r.relation !== 'Aliado') {
      const fee = Math.min(1400, Math.max(400, Math.round(Math.max(0, nextCash) * (isMinor ? 0.025 : 0.04))));
      nextCash -= fee;
      nextRivalCash += fee;
      lastQuote = pickBossQuote(fId, 'threat', undefined, rng);
      lastAction = `${currentBossNick} aplicou cobrança e bloqueio de crédito (-${formatBRL(fee)})`;
      lastActionWeek = nextWeek;
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `${currentBossNick} (${meta.name}) apertou o cerco financeiro (-${formatBRL(fee)}). "${lastQuote}"`,
          rng
        )
      );
    } else if (decision.action === 'absorver_menor' && weakAdjacentMinorId && nextRivalCash >= 5500) {
      const minorState = nextRivals[weakAdjacentMinorId];
      const minorMeta = getFactionMeta(weakAdjacentMinorId);
      const minorTerrs = nextTerritories.filter((t) => t.owner === weakAdjacentMinorId);
      if (minorState && minorTerrs.length > 0) {
        nextRivalCash -= 4200;
        nextRivalSoldiers = Math.min(soldierCap, nextRivalSoldiers + Math.max(2, Math.floor(minorState.soldiers * 0.5)));
        nextTerritories = nextTerritories.map((t) =>
          t.owner === weakAdjacentMinorId ? { ...t, owner: fId } : t
        );
        nextRivals[weakAdjacentMinorId] = {
          ...minorState,
          eliminated: true,
          absorbedBy: fId,
          soldiers: 0,
          cash: 0,
          lastActionOnPlayer: `Absorvida por ${meta.name}`,
          lastActionWeek: nextWeek,
        };
        lastQuote = pickBossQuote(fId, 'attack', undefined, rng);
        lastAction = `${currentBossNick} absorveu ${minorMeta.name} (+${minorTerrs.length} áreas)`;
        lastActionWeek = nextWeek;
        news.push(
          makeNews(
            nextWeek,
            'Invasão',
            `${meta.name} absorve ${minorMeta.name} e anexa ${minorTerrs.length} bairros`,
            `${currentBossNick} impôs anexação sobre o grupo menor enfraquecido na fronteira.`,
            `${minorMeta.name} eliminada · ${meta.name} +${minorTerrs.length} territórios`,
            true,
            rng
          )
        );
        logs.push(
          makeLog(nextWeek, 'alert', `${meta.name} absorveu a facção menor ${minorMeta.name}!`, rng)
        );
      }
    } else if (decision.action === 'propor_acordo' && r.relation !== 'Aliado') {
      bossProposalQueue.push(fId);
      lastQuote = pickBossQuote(fId, 'deal', undefined, rng);
      lastAction = `${currentBossNick} abriu canal de negociação`;
      lastActionWeek = nextWeek;
    }

    const nextTruce = Math.max(0, r.truceWeeks - 1);

    let expandChance = state.difficulty === 'implacavel' ? 0.84 : 0.72;
    if (isMinor) expandChance *= nextWeek <= 5 ? 0.45 : 0.72;
    if (decision.action === 'recuar' || decision.action === 'fortificar') expandChance *= 0.35;
    if (fId === 'bicho' && nextWeek <= 4) expandChance *= 0.45;
    if (decision.action === 'invadir') expandChance = Math.min(0.95, expandChance + 0.15);

    const currentOwnTerrs = nextTerritories.filter((t) => t.owner === fId);
    if (rng.next() < expandChance && currentOwnTerrs.length > 0) {
      const adjacentNeutrals = currentOwnTerrs
        .flatMap((t) => t.neighbors)
        .map((nId) => nextTerritories.find((t) => t.id === nId))
        .filter((t): t is Territory => Boolean(t && t.owner === 'neutro'));

      if (adjacentNeutrals.length > 0) {
        const playerTerrsRef = nextTerritories.filter((t) => t.owner === state.playerFaction);
        const seekBorderBias =
          r.relation === 'Hostil' || state.difficulty === 'implacavel' || mem.vengeance >= 55
            ? 0.65
            : 0.36;
        let chosen: Territory;

        if (playerTerrsRef.length > 0 && rng.next() < seekBorderBias) {
          const sortedByDist = [...adjacentNeutrals].sort((a, b) => {
            const distA = Math.min(
              ...playerTerrsRef.map((p) => (p.x - a.x) ** 2 + (p.y - a.y) ** 2)
            );
            const distB = Math.min(
              ...playerTerrsRef.map((p) => (p.x - b.x) ** 2 + (p.y - b.y) ** 2)
            );
            return distA - distB;
          });
          chosen = sortedByDist[0];
        } else if (attrs.greed >= 75) {
          chosen = [...adjacentNeutrals].sort((a, b) => b.baseIncome - a.baseIncome)[0];
        } else {
          chosen = rng.pick(adjacentNeutrals) || adjacentNeutrals[0];
        }

        nextTerritories = nextTerritories.map((t) =>
          t.id === chosen.id ? { ...t, owner: fId } : t
        );
        if (rng.next() < (isMinor ? 0.18 : 0.28)) {
          news.push(
            makeNews(
              nextWeek,
              'Invasão',
              `${currentBossNick} (${meta.name}) assume ${chosen.name}`,
              `Colunas ligadas a ${currentBossNick} ocuparam pontos estratégicos em ${chosen.zone} durante a madrugada.`,
              `${meta.name} +1 território (${chosen.zone})`,
              false,
              rng
            )
          );
        }
      } else {
        const adjacentRivals = currentOwnTerrs
          .flatMap((t) => t.neighbors)
          .map((nId) => nextTerritories.find((t) => t.id === nId))
          .filter(
            (t): t is Territory =>
              Boolean(t && t.owner !== 'neutro' && t.owner !== fId && t.owner !== state.playerFaction)
          );
        if (adjacentRivals.length > 0 && rng.next() < (isMinor ? 0.22 : 0.32)) {
          const target = rng.pick(adjacentRivals) || adjacentRivals[0];
          const victimId = target.owner as FactionId;
          const victimMeta = getFactionMeta(victimId);
          const victimState = nextRivals[victimId];
          const victimNick = victimState?.bossNickname || FACTION_BOSSES[victimId].nickname;

          nextTerritories = nextTerritories.map((t) =>
            t.id === target.id ? { ...t, owner: fId } : t
          );
          nextMorale = clamp(nextMorale + 4, 15, 98);
          nextRivalSoldiers = Math.max(3, nextRivalSoldiers - 2);

          if (victimState) {
            const victimMem = victimState.memory || createDefaultBossMemory(victimId, state.playerFaction);
            const victimRemaining = nextTerritories.filter((t) => t.owner === victimId).length;
            const victimEliminated = victimRemaining === 0;
            nextRivals[victimId] = {
              ...victimState,
              morale: clamp(victimState.morale - 4, 12, 98),
              eliminated: victimEliminated,
              memory: {
                ...victimMem,
                interFactionGrudge: {
                  ...(victimMem.interFactionGrudge || {}),
                  [fId]: clamp((victimMem.interFactionGrudge?.[fId] || 0) + 18, 0, 100),
                },
              },
            };
            if (victimEliminated) {
              news.push(
                makeNews(
                  nextWeek,
                  'Invasão',
                  `${victimMeta.name} perde último bairro para ${meta.name} e sai do mapa`,
                  `Após confronto em ${target.name}, o reduto de ${victimNick} foi completamente tomado.`,
                  `${victimMeta.name} eliminada por ${meta.name}`,
                  true,
                  rng
                )
              );
            }
          }

          news.push(
            makeNews(
              nextWeek,
              'Morte',
              `Guerra entre ${currentBossNick} (${meta.name}) e ${victimNick} em ${target.name}`,
              `Disputa de fronteira terminou com troca de comando no bairro.`,
              `${target.name} agora pertence a ${meta.name}`,
              true,
              rng
            )
          );
        }
      }
    }

    const postExpandCount = nextTerritories.filter((t) => t.owner === fId).length;
    if (isMinor && !nextAnnouncedNewPower && postExpandCount >= 5) {
      nextAnnouncedNewPower = true;
      nextMorale = clamp(nextMorale + 7, 20, 98);
      news.push(
        makeNews(
          nextWeek,
          'Invasão',
          `NOVA FORÇA NA CIDADE: ${meta.name} alcança ${postExpandCount} territórios`,
          `Antes vista como facção menor, a organização comandada por ${currentBossNick} cresceu rápido e agora ameaça as grandes cúpulas do Rio.`,
          `${meta.name} virou ameaça regional (${postExpandCount} bairros)`,
          true,
          rng
        )
      );
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `ASCENSÃO RIVAL: ${meta.name} (${currentBossNick}) chegou a ${postExpandCount} bairros e virou nova força na cidade!`,
          rng
        )
      );
    }

    if (nextRivalHeat >= 88 && currentBossStatus === 'Ativo' && rng.next() < 0.22) {
      importantDeaths.push(`${boss.nickname} caiu · ${boss.successorNickname} assumiu ${meta.name}`);
      currentBossName = boss.successorName;
      currentBossNick = boss.successorNickname;
      currentBossStatus = 'Sucessor';
      nextMorale = clamp(nextMorale - 8, 15, 98);
      nextRivalHeat = clamp(nextRivalHeat - 18, 10, 92);
      lastQuote = pickBossQuote(fId, 'threat', undefined, rng);
      lastAction = `Sucessão: ${currentBossNick} assumiu ${meta.name}`;
      lastActionWeek = nextWeek;
      news.push(
        makeNews(
          nextWeek,
          'Segurança',
          `SUCESSÃO NO CRIME: ${boss.nickname} cai e ${currentBossNick} assume ${meta.name}`,
          `Com o Calor em nível crítico, a cúpula de ${meta.name} passou o bastão às pressas para ${currentBossName}.`,
          `${currentBossNick} agora comanda ${meta.name}`,
          true,
          rng
        )
      );
    }

    const playerTerrsNow = nextTerritories.filter((t) => t.owner === state.playerFaction).length;
    if (r.relation !== 'Aliado' && playerTerrsNow >= 16) {
      nextAggression = clamp(nextAggression + (playerTerrsNow >= 45 ? 3 : 1), 10, 100);
    }

    let nextRel = nextTruce === 0 && r.relation === 'Aliado' ? 'Neutro' : r.relation;
    const betrayalScore =
      (attrs.betrayalTendency - attrs.loyalty * 0.6) * 0.004 +
      (mem.unpaidDebts >= 1 ? 0.14 : 0) +
      (nextTrust <= 32 ? 0.14 : 0);
    const betrayalTriggered =
      r.relation === 'Aliado' &&
      ((fId === 'agiota' && (mem.unpaidDebts >= 1 || nextTrust <= 28) && rng.next() < 0.35) ||
        (fId === 'policia' &&
          (politics.currentGovernor === 'Linha Dura' || nextHeat >= 78) &&
          rng.next() < 0.35) ||
        (fId === 'bicho' && playerTerrsNow >= 65 && nextTrust <= 40 && rng.next() < 0.3) ||
        (playerTerrsNow >= 75 &&
          (r.aggression >= 68 || nextVengeance >= 65 || attrs.betrayalTendency >= 72) &&
          rng.next() < clamp(0.16 + betrayalScore, 0.08, 0.42)));

    if (betrayalTriggered) {
      nextRel = 'Hostil';
      nextAggression = clamp(nextAggression + 18, 0, 100);
      nextTrust = clamp(nextTrust - 25, 0, 100);
      nextVengeance = clamp(nextVengeance + 15, 0, 100);
      alliancesBrokenByBoss += 1;
      nextProtectionPact = undefined;
      lastQuote = pickBossQuote(fId, 'betrayal', undefined, rng);
      lastAction = `${currentBossNick} traiu a aliança!`;
      lastActionWeek = nextWeek;
      news.push(
        makeNews(
          nextWeek,
          'Invasão',
          `TRAIÇÃO NO SUBMUNDO: ${currentBossNick} (${meta.name}) rompe pacto`,
          `${currentBossNick} declarou rompimento imediato da trégua: "${lastQuote}"`,
          `${meta.name} agora é Hostil`,
          true,
          rng
        )
      );
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `TRAIÇÃO! ${currentBossNick} (${meta.name}) rompeu o pacto! "${lastQuote}"`,
          rng
        )
      );
    }

    nextRivals[fId] = {
      ...r,
      bossName: currentBossName,
      bossNickname: currentBossNick,
      bossStatus: currentBossStatus,
      cash: nextRivalCash,
      soldiers: nextRivalSoldiers,
      weapons: nextRivalWeapons,
      drugStock: nextRivalDrugs,
      morale: nextMorale,
      heat: clamp(nextRivalHeat + (rng.next() < 0.5 ? 2 : -2), 5, 92),
      truceWeeks: nextTruce,
      weakenedWeeks: Math.max(0, (r.weakenedWeeks || 0) - 1),
      scandalWeeks: nextScandalWeeks,
      commsCutWeeks: nextCommsCutWeeks,
      strikeWeeks: nextStrikeWeeks,
      relation: nextRel,
      aggression: nextAggression,
      lastActionOnPlayer: lastAction,
      lastActionWeek,
      weeklyDecision: decision.action,
      weeklyDecisionLabel: decision.label,
      intendedActionSummary: decision.intendedSummary,
      lastQuote,
      announcedAsNewPower: nextAnnouncedNewPower,
      memory: {
        ...mem,
        trust: nextTrust,
        vengeance: nextVengeance,
        alliancesBrokenByBoss,
        protectionPactWith: nextProtectionPact,
      },
    };
  });

  return {
    territories: nextTerritories,
    rivals: nextRivals,
    cash: nextCash,
    heat: nextHeat,
    bossProposalQueue,
    importantDeaths,
    logs,
    news,
  };
}

export function processCoalitionStep(params: {
  state: GameDataState;
  nextWeek: number;
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  rng: SeededRng;
}): {
  coalition: CoalitionState | null;
  rivals: Record<FactionId, RivalState>;
  logs: LogEntry[];
  news: NewsItem[];
} {
  const { state, nextWeek, territories, rng } = params;
  const nextRivals = { ...params.rivals };
  const logs: LogEntry[] = [];
  const news: NewsItem[] = [];

  let nextCoalition: CoalitionState | null = state.coalition ? { ...state.coalition } : null;
  if (nextCoalition?.active) {
    nextCoalition.weeksRemaining -= 1;
    if (nextCoalition.weeksRemaining <= 0) {
      logs.push(makeLog(nextWeek, 'info', 'A coalizão rival contra seu império se desfez por disputas internas.', rng));
      nextCoalition = null;
    }
  }

  const ownedAfterClashes = territories.filter((t) => t.owner === state.playerFaction).length;
  const coalitionThreshold =
    state.difficulty === 'implacavel' ? 38 : state.difficulty === 'veterano' ? 56 : 74;
  const highVengeanceCount = ALL_FACTION_IDS.filter(
    (fId) =>
      fId !== state.playerFaction &&
      !nextRivals[fId]?.eliminated &&
      (nextRivals[fId]?.memory?.vengeance || 0) >= 65
  ).length;

  if (!nextCoalition && (ownedAfterClashes >= coalitionThreshold || highVengeanceCount >= 2) && rng.next() < 0.42) {
    const eligibleMembers = ALL_FACTION_IDS.filter(
      (fId) =>
        fId !== state.playerFaction &&
        !nextRivals[fId]?.eliminated &&
        nextRivals[fId]?.relation !== 'Aliado' &&
        territories.some((t) => t.owner === fId)
    );
    if (eligibleMembers.length >= 2) {
      const selected = eligibleMembers.slice(0, 3);
      selected.forEach((mId) => {
        const nick = nextRivals[mId].bossNickname || FACTION_BOSSES[mId].nickname;
        nextRivals[mId] = {
          ...nextRivals[mId],
          relation: 'Hostil',
          aggression: clamp(nextRivals[mId].aggression + 20, 0, 100),
          lastActionOnPlayer: `${nick} entrou na Coalizão contra você`,
          lastActionWeek: nextWeek,
        };
      });
      nextCoalition = {
        active: true,
        memberIds: selected,
        weeksRemaining: 4,
        reason:
          highVengeanceCount >= 2
            ? 'Chefes rivais juraram vingança conjunta contra suas agressões.'
            : `Chefes rivais se uniram diante do seu domínio de ${ownedAfterClashes} bairros.`,
      };
      const names = selected.map((id) => nextRivals[id].bossNickname || FACTION_BOSSES[id].nickname).join(', ');
      news.push(
        makeNews(
          nextWeek,
          'Invasão',
          `COALIZÃO FORMADA: ${names} unem forças contra ${getFactionMeta(state.playerFaction).name}`,
          `Chefes rivais selaram acordo temporário para coordenar ofensivas pelos próximos 4 turnos.`,
          `Coalizão ativa (4 semanas) · Ataques rivais mais intensos`,
          true,
          rng
        )
      );
      logs.push(makeLog(nextWeek, 'alert', `COALIZÃO FORMADA: ${names} se uniram contra você por 4 semanas!`, rng));
    }
  }

  return {
    coalition: nextCoalition,
    rivals: nextRivals,
    logs,
    news,
  };
}

export function planNextWeekThreatsStep(params: {
  state: GameDataState;
  nextWeek: number;
  territories: Territory[];
  rivals: Record<FactionId, RivalState>;
  politics: CityPoliticsState;
  coalition: CoalitionState | null;
  heat: number;
  rng: SeededRng;
}): {
  pendingThreats: RivalThreat[];
  rivals: Record<FactionId, RivalState>;
  nextWeekAlerts: string[];
  logs: LogEntry[];
} {
  const { state, nextWeek, territories, politics, coalition, heat, rng } = params;
  const nextRivals = { ...params.rivals };
  const nextPendingThreats: RivalThreat[] = [];
  const targetedSet = new Set<string>();
  const nextWeekAlerts: string[] = [];
  const logs: LogEntry[] = [];

  const maxAttacksCap =
    state.difficulty === 'iniciante' ? 1 : state.difficulty === 'veterano' ? 2 : 3;
  const ownedAfter = territories.filter((t) => t.owner === state.playerFaction).length;

  const allowThreatSelection =
    ownedAfter > 1 || (state.difficulty === 'implacavel' && ownedAfter === 1);

  if (allowThreatSelection) {
    const earlyGameMult = nextWeek <= 2 ? 0.16 : nextWeek === 3 ? 0.38 : 1.0;
    const recoveryMult =
      ownedAfter <= 4 && state.difficulty !== 'implacavel' ? 0.25 : 1.0;
    const diffMult =
      state.difficulty === 'iniciante' ? 0.65 : state.difficulty === 'veterano' ? 1.15 : 1.55;

    const rivalCandidates = ALL_FACTION_IDS.filter(
      (fId) =>
        fId !== state.playerFaction &&
        !nextRivals[fId]?.eliminated &&
        nextRivals[fId]?.relation !== 'Aliado'
    )
      .map((fId) => {
        const r = nextRivals[fId];
        const attrs = r.attributes || FACTION_BOSSES[fId].baseAttributes;
        const mem = r.memory || createDefaultBossMemory(fId, state.playerFaction);
        let attackDrive =
          r.aggression * 0.42 +
          attrs.aggressiveness * 0.14 +
          mem.vengeance * 0.3 +
          ownedAfter * 0.65 +
          (r.relation === 'Hostil' ? 22 : 4) +
          (r.retaliationUntilWeek && r.retaliationUntilWeek >= nextWeek ? 22 : 0) +
          (coalition?.active && coalition.memberIds.includes(fId) ? 20 : 0) -
          (r.weakenedWeeks > 0 ? 30 : 0) -
          ((r.commsCutWeeks || 0) > 0 || (r.strikeWeeks || 0) > 0 ? 28 : 0);

        if (r.tier === 'minor') attackDrive *= 0.72;
        if (r.weeklyDecision === 'recuar') attackDrive *= 0.25;
        if (r.weeklyDecision === 'invadir') attackDrive += 14;
        if (fId === 'bicho' && nextWeek <= 5 && r.relation !== 'Hostil') attackDrive *= 0.28;
        if ((fId === 'milicia' || fId === 'agiota' || fId === 'imperio_vans') && r.cash < (r.tier === 'minor' ? 2400 : 5500)) {
          attackDrive *= 0.45;
        }

        if (fId === 'policia') {
          attackDrive =
            (heat < 32 && r.relation !== 'Hostil' ? 8 : heat * 0.72) +
            politics.policePressureMod * 7 +
            (r.relation === 'Hostil' ? 20 : 0) -
            ((r.scandalWeeks || 0) > 0 ? 32 : 0);
        }

        const prob = clamp(
          (attackDrive / 100) * earlyGameMult * recoveryMult * diffMult,
          0.02,
          0.88
        );
        return { fId, prob };
      })
      .sort((a, b) => b.prob - a.prob);

    for (const item of rivalCandidates) {
      if (nextPendingThreats.length >= maxAttacksCap) break;
      if (rng.next() > item.prob) continue;

      const pick = selectRivalTargetTerritory(
        { ...state, rivals: nextRivals },
        item.fId,
        territories,
        politics.policePressureMod,
        targetedSet
      );
      if (!pick) continue;

      targetedSet.add(pick.target.id);
      const boss = FACTION_BOSSES[item.fId];
      const rivalObj = nextRivals[item.fId];
      const bossNick = rivalObj.bossNickname || boss.nickname;
      const meta = getFactionMeta(item.fId);
      const threatQuote = pickBossQuote(item.fId, 'threat', pick.target.name, rng);
      const threat: RivalThreat = {
        id: `threat-${nextWeek}-${item.fId}-${pick.target.id}`,
        attackerFactionId: item.fId,
        targetTerritoryId: pick.target.id,
        stagingTerritoryId: pick.staging.id,
        detectedWeek: nextWeek,
        attackPowerBonus:
          (rivalObj.retaliationUntilWeek && rivalObj.retaliationUntilWeek >= nextWeek ? 3 : 0) +
          (state.difficulty === 'iniciante' ? -1 : state.difficulty === 'veterano' ? 2 : 5),
        reason: pick.reason,
        bossQuote: threatQuote,
      };
      nextPendingThreats.push(threat);
      nextRivals[item.fId] = {
        ...rivalObj,
        lastActionOnPlayer: `Mobilizando tropas perto de ${pick.target.name}`,
        lastActionWeek: nextWeek,
        lastQuote: threatQuote,
      };

      const alertText = `⚠️ A ${meta.name} (${bossNick}) está mobilizando soldados perto de ${pick.target.name}.`;
      nextWeekAlerts.push(alertText);
      logs.push(makeLog(nextWeek, 'alert', `${alertText} "${threatQuote}"`, rng));
    }
  }

  return {
    pendingThreats: nextPendingThreats,
    rivals: nextRivals,
    nextWeekAlerts,
    logs,
  };
}
