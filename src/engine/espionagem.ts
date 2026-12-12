import { ALL_FACTION_IDS, getFactionMeta, isMajorFaction } from '../data/gameData';
import { FACTION_BOSSES } from '../data/bosses';
import { ActionResultConsequence, BossMemory, FactionId, GameDataState } from '../types/game';
import { createDefaultBossMemory, formatBRL, clamp, makeActionResult, makeLog } from './helpers';
import { predictBossNextTarget } from './ia-rivais';
import { syncWeeklyObjectivesProgress } from './meta';
import { createRng } from './rng';

export function getSpyRivalCost(rivalId: FactionId): number {
  return isMajorFaction(rivalId) ? 2800 : 1500;
}

export function getSpyAllCost(state: GameDataState): number {
  return ALL_FACTION_IDS.filter(
    (id) =>
      id !== state.playerFaction &&
      !state.rivals[id]?.eliminated &&
      (state.rivals[id]?.spiedUntilWeek ?? 0) < state.week
  ).reduce((acc, id) => acc + (isMajorFaction(id) ? 2400 : 1200), 0);
}

export function spyOnRival(state: GameDataState, rivalId: FactionId): GameDataState {
  if (rivalId === state.playerFaction) return state;
  const current = state.rivals[rivalId];
  if (!current || current.eliminated) return state;

  const cost = getSpyRivalCost(rivalId);
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const rivalMeta = getFactionMeta(rivalId);
  const bossNick = current.bossNickname || FACTION_BOSSES[rivalId].nickname;
  const currentMem = current.memory || createDefaultBossMemory(rivalId, state.playerFaction);
  const detectChance = current.attributes?.intelligence >= 80 ? 0.26 : 0.16;
  const detectedLeak = rng.next() < detectChance;
  const nextMem: BossMemory = detectedLeak
    ? {
        ...currentMem,
        assassinationsAndSpyCaught: currentMem.assassinationsAndSpyCaught + 1,
        trust: clamp(currentMem.trust - 8, 0, 100),
        vengeance: clamp(currentMem.vengeance + 8, 0, 100),
      }
    : currentMem;

  const nextTarget = predictBossNextTarget(state, rivalId);
  const untilWeek = state.week + 6;
  const consequences: ActionResultConsequence[] = [
    { label: `Custo da infiltração: -${formatBRL(cost)}`, tone: 'neutral' },
    { label: `Caixa rival revelado: ${formatBRL(current.cash)} · Efetivo: ${current.soldiers} soldados`, tone: 'positive' },
    { label: `Moral: ${current.morale}% · Intenção: ${current.intendedActionSummary || 'Consolidar fronteiras'}`, tone: 'neutral' },
    {
      label: nextTarget
        ? `Próximo alvo provável revelado: ${nextTarget.name}`
        : 'Nenhum território seu na mira imediata desta facção',
      tone: nextTarget ? 'warning' : 'positive',
    },
    ...(detectedLeak
      ? [
          {
            label: `${bossNick} desconfiou da escuta (Confiança -8 · Vingança +8)`,
            tone: 'negative' as const,
          },
        ]
      : [{ label: `Cobertura segura até a Semana ${untilWeek}`, tone: 'positive' as const }]),
  ];

  const actionResult = makeActionResult(
    state.week,
    'Espionagem Avançada',
    detectedLeak ? 'ESPIONAGEM COM ALERTA' : 'INFORMANTE INFILTRADO',
    detectedLeak ? 'warning' : 'success',
    `Informante infiltrado em ${rivalMeta.name} (${bossNick}). Caixa, soldados, moral e próximo alvo revelados por 6 semanas.`,
    consequences,
    { factionId: rivalId, rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    espionageCount: (state.turnStats.espionageCount || 0) + 1,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    rivals: {
      ...state.rivals,
      [rivalId]: {
        ...current,
        spiedUntilWeek: untilWeek,
        memory: nextMem,
        lastQuote: detectedLeak
          ? `"Tem X-9 bisbilhotando meu comando. Já anotei sua conta!"`
          : current.lastQuote,
      },
    },
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        detectedLeak ? 'alert' : 'info',
        detectedLeak
          ? `Espionagem em ${rivalMeta.name} revelou dados de ${bossNick}, mas escuta foi farejada (-8 Confiança).${
              nextTarget ? ` Alvo: ${nextTarget.name}.` : ''
            }`
          : `Informante infiltrado em ${rivalMeta.name} (${bossNick}) até Sem. ${untilWeek} (-${formatBRL(cost)}).${
              nextTarget ? ` Alvo provável: ${nextTarget.name}.` : ''
            }`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function spyOnAllRivals(state: GameDataState): GameDataState {
  const targets = ALL_FACTION_IDS.filter(
    (id) =>
      id !== state.playerFaction &&
      !state.rivals[id]?.eliminated &&
      (state.rivals[id]?.spiedUntilWeek ?? 0) < state.week
  );
  if (targets.length === 0) return state;

  const cost = getSpyAllCost(state);
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const untilWeek = state.week + 6;
  const nextRivals = { ...state.rivals };
  targets.forEach((id) => {
    nextRivals[id] = {
      ...nextRivals[id],
      spiedUntilWeek: untilWeek,
    };
  });

  const actionResult = makeActionResult(
    state.week,
    'Espionagem Avançada',
    'VARREDURA CONCLUÍDA',
    'success',
    `Rede de informantes infiltrada em ${targets.length} facções ativas simultaneamente.`,
    [
      { label: `Custo total: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Dados, estoques e planos revelados até a Semana ${untilWeek}`, tone: 'positive' },
    ],
    { rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    espionageCount: (state.turnStats.espionageCount || 0) + targets.length,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    rivals: nextRivals,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'info',
        `Varredura de inteligência concluída em ${targets.length} facções ativas (${formatBRL(cost)}).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}
