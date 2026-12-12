import {
  DIFFICULTY_CONFIG,
  FACTIONS,
  INTERNATIONAL_DEALS,
  SECTOR_STAFF_ROLES,
  TERRITORY_BUSINESSES,
  UPGRADE_ITEMS,
  WEAPON_ITEMS,
} from '../data/gameData';
import {
  ActionResultConsequence,
  BusinessType,
  DrugStock,
  DrugType,
  FactionId,
  GameDataState,
  SectorStaffRole,
} from '../types/game';
import { evaluateEndConditions } from './fim-de-jogo';
import {
  clamp,
  formatBRL,
  getArsenalPower,
  getPlayerTerritories,
  getSectorStaffInfluence,
  makeActionResult,
  makeLog,
  makeNews,
  WEAPON_DISPLAY_NAMES,
} from './helpers';
import { syncWeeklyObjectivesProgress } from './meta';
import { createRng, SeededRng } from './rng';

export function generateWeeklyDrugPrices(rng?: SeededRng): DrugStock {
  if (!rng) {
    return {
      maconha: 145,
      cocaina: 425,
      crack: 255,
    };
  }
  return {
    maconha: 120 + rng.int(65),
    cocaina: 370 + rng.int(140),
    crack: 220 + rng.int(95),
  };
}

export function getWholesaleUnitPrice(state: GameDataState, drug: DrugType): number {
  const base = state.drugPrices[drug];
  const discountPct = Math.min(0.25, state.respect * 0.0025);
  return Math.max(60, Math.round(base * (1 - discountPct)));
}

export function getSoldierUnitCost(factionId: FactionId): number {
  return factionId === 'trafico' ? 440 : factionId === 'agiota' ? 470 : 540;
}

export function getWeeklyProjection(state: GameDataState): {
  territoryIncome: number;
  businessesIncome: number;
  fachadaIncome: number;
  prostitutionBonus: number;
  staffUpkeep: number;
  upkeepCost: number;
  netIncome: number;
  heatDelta: number;
  drugDemand: DrugStock;
} {
  const diff = DIFFICULTY_CONFIG[state.difficulty];
  const playerTerrs = getPlayerTerritories(state);

  let territoryIncome = 0;
  let businessesIncome = 0;
  let businessHeat = 0;
  let structureHeatReduction = 0;
  let staffHeatReduction = 0;
  let staffUpkeep = 0;
  const drugDemand: DrugStock = { maconha: 0, cocaina: 0, crack: 0 };

  const simStock: DrugStock = { ...state.drugStock };

  playerTerrs.forEach((t) => {
    const staffInf = getSectorStaffInfluence(t);
    staffUpkeep += staffInf.weeklyUpkeep;
    staffHeatReduction += staffInf.fogueteiro * 0.5;

    const mult = (t.hasStructure ? 1.35 : 1) * staffInf.baseIncomeMult;
    if (state.playerFaction === 'policia' && t.hasStructure) {
      structureHeatReduction = Math.min(2, structureHeatReduction + 0.5);
    }
    territoryIncome += Math.round(t.baseIncome * mult * diff.incomeMult);

    (t.businesses || []).forEach((bizId) => {
      const biz = TERRITORY_BUSINESSES[bizId];
      businessHeat += biz.heatPerWeek;

      if (biz.requiresDrug && biz.drugKgPerWeek && biz.boostedProfit) {
        const drugKey = biz.requiresDrug;
        drugDemand[drugKey] += biz.drugKgPerWeek;
        if (simStock[drugKey] >= biz.drugKgPerWeek) {
          simStock[drugKey] -= biz.drugKgPerWeek;
          businessesIncome += Math.round(
            biz.boostedProfit * staffInf.businessProfitMult * diff.incomeMult
          );
        } else {
          businessesIncome += Math.round(
            biz.baseWeeklyProfit * staffInf.businessProfitMult * diff.incomeMult
          );
        }
      } else {
        const prostMult =
          bizId === 'prostituicao' ? 1 + state.prostitutionNetworkLevel * 0.25 : 1;
        businessesIncome += Math.round(
          biz.baseWeeklyProfit * prostMult * staffInf.businessProfitMult * diff.incomeMult
        );
      }
    });
  });

  const prostitutionBonus = state.prostitutionNetworkLevel * 2400;

  let fachadaIncome = 0;
  let upgradeHeatReduction = 0;
  UPGRADE_ITEMS.forEach((item) => {
    const count = state.ownedUpgrades[item.id] || 0;
    fachadaIncome += count * item.incomeBonus;
    upgradeHeatReduction += count * item.heatReductionPerTurn;
  });

  const upkeepPerSoldier =
    state.playerFaction === 'trafico'
      ? 60
      : state.playerFaction === 'agiota'
      ? 64
      : state.playerFaction === 'policia'
      ? 84
      : state.playerFaction === 'bicho'
      ? 86
      : 82;
  const soldierUpkeep = state.soldiers * upkeepPerSoldier;
  const upkeepCost = soldierUpkeep + staffUpkeep;

  const snowballHeat = Math.floor(Math.max(0, playerTerrs.length - 45) * 0.045);
  const naturalHeatRise = Math.min(
    8,
    Math.floor(playerTerrs.length * 0.04 + businessHeat * 0.22) + snowballHeat
  );
  const baseCooling = 3;
  const rawHeatBeforeMult =
    naturalHeatRise +
    state.politics.policePressureMod -
    baseCooling -
    upgradeHeatReduction -
    Math.floor(structureHeatReduction) -
    staffHeatReduction;
  const coolMult =
    state.difficulty === 'iniciante' ? 1.2 : state.difficulty === 'implacavel' ? 0.85 : 1.0;
  const rawHeatDelta =
    rawHeatBeforeMult >= 0
      ? Math.round(rawHeatBeforeMult * diff.heatMult)
      : Math.round(rawHeatBeforeMult * coolMult);

  return {
    territoryIncome,
    businessesIncome,
    fachadaIncome,
    prostitutionBonus,
    staffUpkeep,
    upkeepCost,
    netIncome:
      territoryIncome + businessesIncome + fachadaIncome + prostitutionBonus - upkeepCost,
    heatDelta: rawHeatDelta,
    drugDemand,
  };
}

export function toggleTerritoryBusiness(
  state: GameDataState,
  territoryId: string,
  businessId: BusinessType
): GameDataState {
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner !== state.playerFaction) return state;

  const rng = createRng(state.rngState);
  const currentBiz = target.businesses || [];
  const exists = currentBiz.includes(businessId);
  const cfg = TERRITORY_BUSINESSES[businessId];
  const diff = DIFFICULTY_CONFIG[state.difficulty];

  if (exists) {
    const nextDefense = Math.max(6, target.defense - cfg.defenseBonus);
    const nextTerritories = state.territories.map((t) =>
      t.id === territoryId
        ? {
            ...t,
            businesses: currentBiz.filter((b) => b !== businessId),
            defense: nextDefense,
          }
        : t
    );

    const actionResult = makeActionResult(
      state.week,
      `Negócio em ${target.name}`,
      'NEGÓCIO FECHADO',
      'info',
      `${cfg.name} foi encerrado em ${target.name}.`,
      [
        { label: `Defesa do bairro: ${target.defense} → ${nextDefense}`, tone: cfg.defenseBonus > 0 ? 'warning' : 'neutral' },
        { label: `Redução de Calor semanal do negócio: -${cfg.heatPerWeek}%/sem`, tone: 'positive' },
      ],
      { rng }
    );

    return {
      ...state,
      rngState: rng.state(),
      territories: nextTerritories,
      lastActionResult: actionResult,
      logs: [
        makeLog(state.week, 'info', `${cfg.name} encerrado em ${target.name} (Defesa ${target.defense} → ${nextDefense}).`, rng),
        ...state.logs,
      ].slice(0, 80),
    };
  }

  if (state.cash < cfg.installCost) return state;

  const nextDefense = target.defense + cfg.defenseBonus;
  const estProfit = Math.round((cfg.boostedProfit || cfg.baseWeeklyProfit) * diff.incomeMult);
  const nextTerritories = state.territories.map((t) =>
    t.id === territoryId
      ? {
          ...t,
          businesses: [...currentBiz, businessId],
          defense: nextDefense,
        }
      : t
  );

  const actionResult = makeActionResult(
    state.week,
    `Negócio em ${target.name}`,
    'NEGÓCIO ABERTO',
    'success',
    `${cfg.name} aberto em ${target.name} e já operando.`,
    [
      { label: `Custo de abertura: -${formatBRL(cfg.installCost)}`, tone: 'neutral' },
      { label: `Renda semanal estimada: +${formatBRL(estProfit)}/sem`, tone: 'positive' },
      ...(cfg.defenseBonus > 0
        ? [{ label: `Defesa do bairro: ${target.defense} → ${nextDefense} (+${cfg.defenseBonus})`, tone: 'positive' as const }]
        : []),
      { label: `Calor gerado por semana: +${cfg.heatPerWeek}%`, tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cfg.installCost,
    territories: nextTerritories,
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'income', `${cfg.name} aberto em ${target.name} (-${formatBRL(cfg.installCost)}, ~+${formatBRL(estProfit)}/sem).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function fortifyTerritory(state: GameDataState, territoryId: string): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner !== state.playerFaction) return state;

  const cost = 1600;
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const nextDefense = Math.min(35, target.defense + 4);
  const actualGain = nextDefense - target.defense;
  const nextTerritories = state.territories.map((t) =>
    t.id === territoryId ? { ...t, defense: nextDefense } : t
  );

  const actionResult = makeActionResult(
    state.week,
    `Defesa em ${target.name}`,
    'TERRITÓRIO FORTIFICADO',
    'success',
    `Barricadas e contenção reforçadas em ${target.name}.`,
    [
      { label: `Custo: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Defesa do bairro: ${target.defense} → ${nextDefense} (+${actualGain})`, tone: 'positive' },
      { label: 'Chance maior de repelir ou fazer rivais abortarem invasões', tone: 'positive' },
    ],
    { rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    fortifyBuildCount: (state.turnStats.fortifyBuildCount || 0) + 1,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    actionsRemaining: state.actionsRemaining - 1,
    territories: nextTerritories,
    lastActionResult: actionResult,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    logs: [
      makeLog(state.week, 'info', `Contenção reforçada em ${target.name}: Defesa ${target.defense} → ${nextDefense} (-${formatBRL(cost)}).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function buildStructureOnTerritory(state: GameDataState, territoryId: string): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner !== state.playerFaction || target.hasStructure) return state;

  const cost = 3200;
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const faction = FACTIONS[state.playerFaction];
  const defGain = state.playerFaction === 'milicia' ? 3 : 2;
  const nextDefense = target.defense + defGain;
  const nextTerritories = state.territories.map((t) =>
    t.id === territoryId
      ? {
          ...t,
          hasStructure: true,
          defense: nextDefense,
        }
      : t
  );

  const nextRespect = clamp(state.respect + 2, 0, 100);
  const actionResult = makeActionResult(
    state.week,
    `Estrutura em ${target.name}`,
    'ESTRUTURA CONSTRUÍDA',
    'success',
    `${faction.structureName} inaugurada em ${target.name}.`,
    [
      { label: `Custo da obra: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Defesa do bairro: ${target.defense} → ${nextDefense} (+${defGain})`, tone: 'positive' },
      { label: 'Receita territorial ampliada em +35% por semana', tone: 'positive' },
      { label: `Respeito +2 (${state.respect} → ${nextRespect})`, tone: 'positive' },
    ],
    { rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    fortifyBuildCount: (state.turnStats.fortifyBuildCount || 0) + 1,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    respect: nextRespect,
    actionsRemaining: state.actionsRemaining - 1,
    territories: nextTerritories,
    lastActionResult: actionResult,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    logs: [
      makeLog(state.week, 'income', `${faction.structureName} construída em ${target.name} (-${formatBRL(cost)}, Defesa +${defGain}, Respeito +2).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function coolDownTerritory(state: GameDataState, territoryId: string): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner !== state.playerFaction) return state;

  const cost = 2000;
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const nextLocalHeat = Math.max(0, target.localHeat - 18);
  const nextHeat = clamp(state.heat - 11, 0, 100);
  const nextTerritories = state.territories.map((t) =>
    t.id === territoryId ? { ...t, localHeat: nextLocalHeat } : t
  );

  const actionResult = makeActionResult(
    state.week,
    `Contenção em ${target.name}`,
    'CALOR REDUZIDO',
    'success',
    `Movimento enxugado e visibilidade policial reduzida em ${target.name}.`,
    [
      { label: `Custo: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Calor global: ${state.heat}% → ${nextHeat}% (-${state.heat - nextHeat}%)`, tone: 'positive' },
      { label: `Calor local do setor: ${target.localHeat}% → ${nextLocalHeat}%`, tone: 'positive' },
    ],
    { rng }
  );

  const heatReduced = Math.max(0, state.heat - nextHeat);
  const nextTurnStats = {
    ...state.turnStats,
    heatReducedAmount: (state.turnStats.heatReducedAmount || 0) + heatReduced,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    heat: nextHeat,
    actionsRemaining: state.actionsRemaining - 1,
    territories: nextTerritories,
    lastActionResult: actionResult,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    logs: [
      makeLog(state.week, 'info', `Esfriamento tático em ${target.name}: Calor ${state.heat}% → ${nextHeat}% (-${formatBRL(cost)}).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function recruitSoldiers(state: GameDataState, qty: number): GameDataState {
  const safeQty = Math.floor(qty);
  if (safeQty <= 0) return state;

  const unitCost = getSoldierUnitCost(state.playerFaction);
  const totalCost = safeQty * unitCost;
  if (state.cash < totalCost) return state;

  const rng = createRng(state.rngState);
  const nextSoldiers = state.soldiers + safeQty;
  const heatGain = Math.min(18, Math.max(1, Math.ceil(safeQty / 8)));
  const nextHeat = clamp(state.heat + heatGain, 0, 100);

  const actionResult = makeActionResult(
    state.week,
    'Recrutamento',
    'RECRUTAMENTO CONCLUÍDO',
    'success',
    `+${safeQty} soldados recrutados para o bonde.`,
    [
      { label: `Custo: -${formatBRL(totalCost)} (${formatBRL(unitCost)}/soldado)`, tone: 'neutral' },
      { label: `Efetivo ativo: ${state.soldiers} → ${nextSoldiers}`, tone: 'positive' },
      { label: `Calor +${nextHeat - state.heat}% (${state.heat}% → ${nextHeat}%)`, tone: 'warning' },
    ],
    { rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    soldiersRecruited: state.turnStats.soldiersRecruited + safeQty,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - totalCost,
    soldiers: nextSoldiers,
    heat: nextHeat,
    lastActionResult: actionResult,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    logs: [
      makeLog(state.week, 'info', `+${safeQty} soldados recrutados (-${formatBRL(totalCost)}). Efetivo atual: ${nextSoldiers}.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function recruitSectorStaff(
  state: GameDataState,
  territoryId: string,
  role: SectorStaffRole
): GameDataState {
  const target = state.territories.find((t) => t.id === territoryId);
  if (!target || target.owner !== state.playerFaction) return state;

  const cfg = SECTOR_STAFF_ROLES[role];
  const currentStaff = target.staff || {};
  const prevCount = currentStaff[role] || 0;
  if (prevCount >= cfg.maxPerSector || state.cash < cfg.cost) return state;

  const rng = createRng(state.rngState);
  const nextCount = prevCount + 1;
  const nextTerritories = state.territories.map((t) =>
    t.id === territoryId
      ? {
          ...t,
          staff: {
            ...(t.staff || {}),
            [role]: nextCount,
          },
        }
      : t
  );

  const soldierGain = role === 'soldado_crime' ? 2 : 0;
  const respectGain = role === 'gerente_boca' ? 2 : 0;
  const nextSoldiers = state.soldiers + soldierGain;
  const nextRespect = clamp(state.respect + respectGain, 0, 100);
  const nextHeat = clamp(state.heat + cfg.heatGainOnHire, 0, 100);

  const roleConsequences: ActionResultConsequence[] = [
    { label: `Custo de contratação: -${formatBRL(cfg.cost)}`, tone: 'neutral' },
    { label: `${cfg.name} em ${target.name}: ${prevCount} → ${nextCount}/${cfg.maxPerSector}`, tone: 'positive' },
    { label: `Influência ativa no setor: ${cfg.influenceDetail}`, tone: 'positive' },
    { label: `Manutenção semanal: +${formatBRL(cfg.weeklyUpkeep)}/sem`, tone: 'warning' },
  ];
  if (soldierGain > 0) {
    roleConsequences.push({
      label: `Efetivo ativo ampliado: ${state.soldiers} → ${nextSoldiers} soldados (+2)`,
      tone: 'positive',
    });
  }
  if (respectGain > 0) {
    roleConsequences.push({
      label: `Respeito na pista: ${state.respect} → ${nextRespect} (+2)`,
      tone: 'positive',
    });
  }
  if (cfg.heatGainOnHire > 0) {
    roleConsequences.push({
      label: `Calor +${cfg.heatGainOnHire}% (${state.heat}% → ${nextHeat}%)`,
      tone: 'warning',
    });
  }

  const actionResult = makeActionResult(
    state.week,
    `Equipe de ${target.name}`,
    `${cfg.name.toUpperCase()} RECRUTADO`,
    'success',
    `${cfg.name} assumiu posto em ${target.name} e sua influência já está ativa no setor.`,
    roleConsequences,
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cfg.cost,
    soldiers: nextSoldiers,
    respect: nextRespect,
    heat: nextHeat,
    territories: nextTerritories,
    lastActionResult: actionResult,
    turnStats: {
      ...state.turnStats,
      soldiersRecruited: state.turnStats.soldiersRecruited + soldierGain,
    },
    logs: [
      makeLog(
        state.week,
        'info',
        `${cfg.name} recrutado para ${target.name} (-${formatBRL(cfg.cost)}): ${cfg.influenceDetail}.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function buyWeapon(state: GameDataState, weaponId: string, qty: number = 1): GameDataState {
  const weapon = WEAPON_ITEMS.find((w) => w.id === weaponId);
  if (!weapon || qty <= 0) return state;
  const totalCost = weapon.cost * qty;
  if (state.cash < totalCost) return state;

  const rng = createRng(state.rngState);
  const prevOwned = state.weapons[weaponId] || 0;
  const nextOwned = prevOwned + qty;
  const nextWeapons = {
    ...state.weapons,
    [weaponId]: nextOwned,
  };
  const prevPower = getArsenalPower(state);
  const nextPower = prevPower + qty * weapon.powerPerUnit;

  const actionResult = makeActionResult(
    state.week,
    'Arsenal Bélico',
    'ARMAMENTO ADQUIRIDO',
    'success',
    `+${qty}x ${weapon.name} comprado(s) e integrado(s) ao arsenal.`,
    [
      { label: `Custo: -${formatBRL(totalCost)}`, tone: 'neutral' },
      { label: `Estoque de ${weapon.name}: ${prevOwned} → ${nextOwned}`, tone: 'positive' },
      { label: `Poder do arsenal: +${prevPower} → +${nextPower} pts`, tone: 'positive' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - totalCost,
    weapons: nextWeapons,
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'combat',
        `+${qty}x ${weapon.name} comprado(s) por ${formatBRL(totalCost)}. Arsenal: +${nextPower} pts.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function buyWholesaleDrug(state: GameDataState, drug: DrugType, kg: number): GameDataState {
  if (kg <= 0) return state;
  const unitPrice = getWholesaleUnitPrice(state, drug);
  const totalCost = unitPrice * kg;
  if (state.cash < totalCost) return state;

  const rng = createRng(state.rngState);
  const labels: Record<DrugType, string> = {
    maconha: 'Maconha',
    cocaina: 'Cocaína',
    crack: 'Crack',
  };
  const prevKg = state.drugStock[drug];
  const nextKg = prevKg + kg;

  const actionResult = makeActionResult(
    state.week,
    'Mercado Atacadista',
    'CARGA COMPRADA',
    'success',
    `+${kg} kg de ${labels[drug]} comprados no atacado.`,
    [
      { label: `Custo total: -${formatBRL(totalCost)} (${formatBRL(unitPrice)}/kg)`, tone: 'neutral' },
      { label: `Estoque de ${labels[drug]}: ${prevKg} kg → ${nextKg} kg`, tone: 'positive' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - totalCost,
    drugStock: {
      ...state.drugStock,
      [drug]: nextKg,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'info',
        `+${kg} kg de ${labels[drug]} por ${formatBRL(totalCost)} (Estoque: ${nextKg} kg).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function negotiateDrugDiscount(state: GameDataState): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const cost = 900;
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const nextPrices = {
    maconha: Math.max(70, Math.round(state.drugPrices.maconha * 0.78)),
    cocaina: Math.max(210, Math.round(state.drugPrices.cocaina * 0.76)),
    crack: Math.max(130, Math.round(state.drugPrices.crack * 0.78)),
  };

  const actionResult = makeActionResult(
    state.week,
    'Negociação de Fornecimento',
    'DESCONTO GARANTIDO',
    'success',
    'Fornecedores reduziram os preços do atacado em ~22% para esta semana.',
    [
      { label: `Custo da mediação: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Maconha: ${formatBRL(state.drugPrices.maconha)} → ${formatBRL(nextPrices.maconha)}/kg`, tone: 'positive' },
      { label: `Cocaína: ${formatBRL(state.drugPrices.cocaina)} → ${formatBRL(nextPrices.cocaina)}/kg`, tone: 'positive' },
      { label: `Crack: ${formatBRL(state.drugPrices.crack)} → ${formatBRL(nextPrices.crack)}/kg`, tone: 'positive' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    actionsRemaining: state.actionsRemaining - 1,
    drugPrices: nextPrices,
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'income',
        `Preços das drogas derrubados ~22% (-${formatBRL(cost)}): Cocaína ${formatBRL(nextPrices.cocaina)}/kg.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function executeInternationalDeal(state: GameDataState, dealId: string): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const deal = INTERNATIONAL_DEALS.find((d) => d.id === dealId);
  if (!deal) return state;

  const ownedCount = getPlayerTerritories(state).length;
  if (ownedCount < deal.unlockMinTerritories) return state;
  if (state.cash < deal.cost) return state;

  if (deal.drugChanges.cocaina && deal.drugChanges.cocaina < 0) {
    if (state.drugStock.cocaina < Math.abs(deal.drugChanges.cocaina)) return state;
  }

  const rng = createRng(state.rngState);
  const won = rng.next() * 100 <= deal.successChance;
  const nextStock: DrugStock = { ...state.drugStock };
  const nextWeapons = { ...state.weapons };

  if (won) {
    nextStock.maconha = Math.max(0, nextStock.maconha + (deal.drugChanges.maconha || 0));
    nextStock.cocaina = Math.max(0, nextStock.cocaina + (deal.drugChanges.cocaina || 0));
    nextStock.crack = Math.max(0, nextStock.crack + (deal.drugChanges.crack || 0));
    if (deal.weaponsGained) {
      nextWeapons[deal.weaponsGained.weaponId] =
        (nextWeapons[deal.weaponsGained.weaponId] || 0) + deal.weaponsGained.qty;
    }
  } else if (deal.drugChanges.cocaina && deal.drugChanges.cocaina < 0) {
    nextStock.cocaina = Math.max(
      0,
      nextStock.cocaina - Math.ceil(Math.abs(deal.drugChanges.cocaina) * 0.5)
    );
  }

  const nextCash = state.cash - deal.cost + (won ? deal.rewardCash : 0);
  const heatDelta = won ? deal.heatGain : deal.heatGain + 8;
  const respectDelta = won ? deal.respectGain : -4;
  const nextHeat = clamp(state.heat + heatDelta, 0, 100);
  const nextRespect = clamp(state.respect + respectDelta, 0, 100);

  const logMsg = won
    ? `Acordo internacional concluído (${deal.partnerName}): ${deal.title}! Caixa ${nextCash >= state.cash ? '+' : ''}${formatBRL(nextCash - state.cash)}, Calor +${heatDelta}%.`
    : `Carga interceptada na rota de ${deal.partnerName}! Prejuízo de ${formatBRL(deal.cost)} e Calor +${heatDelta}%.`;

  const news = makeNews(
    state.week,
    'Economia',
    won
      ? `Remessa internacional ligada a ${deal.partnerName} movimenta o submundo`
      : `Polícia Federal intercepta carregamento na rota de ${deal.partnerName}`,
    won
      ? `Operadores fecharam com sucesso o acordo "${deal.title}", alterando estoques e liquidez na cidade.`
      : `Parte da carga foi apreendida na aduana, gerando alerta máximo nas rotas portuárias.`,
    won ? `Negócio concluído (${deal.title})` : `Carga retida · Calor +${heatDelta}%`,
    true,
    rng
  );

  const consequences: ActionResultConsequence[] = [
    { label: `Investimento na operação: -${formatBRL(deal.cost)}`, tone: 'neutral' },
    ...(won && deal.rewardCash > 0
      ? [{ label: `Receita recebida na entrega: +${formatBRL(deal.rewardCash)}`, tone: 'positive' as const }]
      : []),
    ...(won && (deal.drugChanges.maconha || 0) > 0
      ? [{ label: `Maconha: +${deal.drugChanges.maconha} kg (Estoque: ${nextStock.maconha} kg)`, tone: 'positive' as const }]
      : []),
    ...(won && (deal.drugChanges.cocaina || 0) !== 0
      ? [
          {
            label: `Cocaína: ${(deal.drugChanges.cocaina || 0) > 0 ? '+' : ''}${deal.drugChanges.cocaina} kg (Estoque: ${nextStock.cocaina} kg)`,
            tone: (deal.drugChanges.cocaina || 0) > 0 ? ('positive' as const) : ('neutral' as const),
          },
        ]
      : []),
    ...(won && (deal.drugChanges.crack || 0) > 0
      ? [{ label: `Crack: +${deal.drugChanges.crack} kg (Estoque: ${nextStock.crack} kg)`, tone: 'positive' as const }]
      : []),
    ...(won && deal.weaponsGained
      ? [{ label: `Arsenal recebido: +${deal.weaponsGained.qty}x ${WEAPON_DISPLAY_NAMES[deal.weaponsGained.weaponId] || deal.weaponsGained.weaponId}`, tone: 'positive' as const }]
      : []),
    ...(!won && state.drugStock.cocaina !== nextStock.cocaina
      ? [{ label: `Cocaína apreendida na alfândega: -${state.drugStock.cocaina - nextStock.cocaina} kg`, tone: 'negative' as const }]
      : []),
    {
      label: `Calor +${heatDelta}% (${state.heat}% → ${nextHeat}%) · Respeito ${respectDelta >= 0 ? `+${respectDelta}` : respectDelta}`,
      tone: won ? 'warning' : 'negative',
    },
  ];

  const actionResult = makeActionResult(
    state.week,
    deal.partnerName,
    won ? 'ACORDO INTERNACIONAL CONCLUÍDO' : 'CARGA INTERCEPTADA',
    won ? 'success' : 'danger',
    won
      ? `Operação "${deal.title}" com ${deal.partnerName} concluída sem bloqueio aduaneiro.`
      : `A operação "${deal.title}" com ${deal.partnerName} foi interceptada pela fiscalização.`,
    consequences,
    { rng }
  );

  const updated: GameDataState = {
    ...state,
    rngState: rng.state(),
    cash: nextCash,
    drugStock: nextStock,
    weapons: nextWeapons,
    respect: nextRespect,
    heat: nextHeat,
    actionsRemaining: state.actionsRemaining - 1,
    lastActionResult: actionResult,
    totalCashEarned: state.totalCashEarned + (won ? deal.rewardCash : 0),
    newsFeed: [news, ...state.newsFeed].slice(0, 50),
    unreadNewsCount: state.unreadNewsCount + 1,
    logs: [makeLog(state.week, won ? 'income' : 'alert', logMsg, rng), ...state.logs].slice(0, 80),
  };

  return evaluateEndConditions(updated);
}

export function upgradeProstitutionNetwork(state: GameDataState): GameDataState {
  const nextLevel = state.prostitutionNetworkLevel + 1;
  if (nextLevel > 5) return state;
  const cost = 5500 * nextLevel;
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const nextRespect = clamp(state.respect + 3, 0, 100);
  const nextHeat = clamp(state.heat + 3, 0, 100);

  const actionResult = makeActionResult(
    state.week,
    'Negócio Estratégico',
    'REDE DE PROSTITUIÇÃO EXPANDIDA',
    'success',
    `Sua rede noturna alcançou o Nível ${nextLevel}/5 pela cidade.`,
    [
      { label: `Custo: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Renda fixa semanal: +R$ 2.400/sem e +25% nos setores com Prostituição`, tone: 'positive' },
      { label: `Respeito +3 (${nextRespect}) · Calor +3% (${nextHeat}%)`, tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    prostitutionNetworkLevel: nextLevel,
    respect: nextRespect,
    heat: nextHeat,
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'income',
        `Rede de Prostituição expandida para Nível ${nextLevel}/5 (-${formatBRL(cost)}, +R$ 2.400/sem).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function buyUpgrade(state: GameDataState, upgradeId: string): GameDataState {
  const item = UPGRADE_ITEMS.find((u) => u.id === upgradeId);
  if (!item) return state;
  const currentOwned = state.ownedUpgrades[upgradeId] || 0;
  if (currentOwned >= item.maxOwned || state.cash < item.cost) return state;

  const rng = createRng(state.rngState);
  const nextOwned = currentOwned + 1;
  const nextRespect = clamp(state.respect + item.respectBonus, 0, 100);
  const actionResult = makeActionResult(
    state.week,
    item.category === 'fachada' ? 'Negócio de Fachada' : 'Influência Política',
    'INVESTIMENTO CONCLUÍDO',
    'success',
    `${item.name} adquirido (${nextOwned}/${item.maxOwned}).`,
    [
      { label: `Custo: -${formatBRL(item.cost)}`, tone: 'neutral' },
      ...(item.incomeBonus > 0
        ? [{ label: `Receita passiva: +${formatBRL(item.incomeBonus)}/sem`, tone: 'positive' as const }]
        : []),
      ...(item.heatReductionPerTurn > 0
        ? [{ label: `Redução de Calor: -${item.heatReductionPerTurn}%/sem`, tone: 'positive' as const }]
        : []),
      { label: `Respeito +${item.respectBonus} (${state.respect} → ${nextRespect})`, tone: 'positive' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - item.cost,
    respect: nextRespect,
    ownedUpgrades: {
      ...state.ownedUpgrades,
      [upgradeId]: nextOwned,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'income', `${item.name} adquirido (${nextOwned}/${item.maxOwned}) por ${formatBRL(item.cost)}.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function performSpecialOp(state: GameDataState): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const faction = FACTIONS[state.playerFaction];
  if (state.cash < faction.specialOpCost) return state;

  const rng = createRng(state.rngState);
  const ownedCount = getPlayerTerritories(state).length;
  const grossGain = 2400 + ownedCount * 450 + Math.round(state.respect * 30);
  const netDelta = grossGain - faction.specialOpCost;
  const nextRespect = clamp(state.respect + 3, 0, 100);
  const nextHeat = clamp(state.heat + faction.specialOpHeatDelta, 0, 100);

  const actionResult = makeActionResult(
    state.week,
    'Operação Especial da Facção',
    'OPERAÇÃO CONCLUÍDA',
    'success',
    `${faction.specialOpTitle} executada em seus domínios.`,
    [
      { label: `Custo operacional: -${formatBRL(faction.specialOpCost)} · Receita bruta: +${formatBRL(grossGain)}`, tone: 'neutral' },
      { label: `Lucro líquido: ${netDelta >= 0 ? '+' : ''}${formatBRL(netDelta)}`, tone: netDelta >= 0 ? 'positive' : 'negative' },
      { label: `Respeito +3 (${state.respect} → ${nextRespect})`, tone: 'positive' },
      {
        label: `Calor ${faction.specialOpHeatDelta >= 0 ? `+${faction.specialOpHeatDelta}` : faction.specialOpHeatDelta}% (${state.heat}% → ${nextHeat}%)`,
        tone: faction.specialOpHeatDelta <= 0 ? 'positive' : 'warning',
      },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash + netDelta,
    respect: nextRespect,
    heat: nextHeat,
    actionsRemaining: state.actionsRemaining - 1,
    lastActionResult: actionResult,
    totalCashEarned: state.totalCashEarned + grossGain,
    logs: [
      makeLog(
        state.week,
        'income',
        `${faction.specialOpTitle}: lucro líquido de ${formatBRL(netDelta)}, Respeito +3, Calor ${faction.specialOpHeatDelta >= 0 ? `+${faction.specialOpHeatDelta}` : faction.specialOpHeatDelta}%.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}
