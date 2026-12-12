import { FACTION_BOSSES } from '../data/bosses';
import {
  GAME_EVENTS,
  MINOR_FACTION_IDS,
  ALL_FACTION_IDS,
  getFactionMeta,
  isMajorFaction,
} from '../data/gameData';
import {
  ActionResultConsequence,
  FactionId,
  GameDataState,
  GameEvent,
  MinorFactionId,
  RivalState,
  Territory,
} from '../types/game';
import { evaluateEndConditions } from './fim-de-jogo';
import {
  clamp,
  createDefaultBossMemory,
  formatBRL,
  makeActionResult,
  makeLog,
  pickBossQuote,
} from './helpers';
import { createRng, SeededRng } from './rng';

export function createAllyRequestEvent(
  state: GameDataState,
  allyId: FactionId,
  territories: Territory[],
  rng: SeededRng
): GameEvent {
  const allyName = getFactionMeta(allyId).name;
  const bossNick = state.rivals[allyId]?.bossNickname || FACTION_BOSSES[allyId].nickname;
  const playerTerrs = territories.filter((t) => t.owner === state.playerFaction);
  const borderTerr =
    playerTerrs.length > 10
      ? playerTerrs.find((t) =>
          t.neighbors.some((nId) => territories.find((nt) => nt.id === nId)?.owner === allyId)
        )
      : undefined;

  const roll = rng.next();
  if (borderTerr && roll < 0.3 && isMajorFaction(allyId)) {
    return {
      id: `ally-req-terr-${state.week}-${allyId}`,
      title: `Exigência de ${bossNick} (${allyName})`,
      category: 'Política',
      description: `${bossNick} mandou recado direto: "${pickBossQuote(
        allyId,
        'deal',
        borderTerr.name,
        rng
      )}" Ele exige a posse de ${borderTerr.name} para manter a aliança nas divisas.`,
      choices: [
        {
          id: 'ally_cede_terr',
          label: `Ceder ${borderTerr.name} a ${bossNick}`,
          summary: `Perde ${borderTerr.name} · Aliança +4 sem. · +20 Confiança · +4 Respeito`,
          cashDelta: 0,
          respectDelta: 4,
          heatDelta: -2,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: allyId,
            relation: 'Aliado',
            aggressionDelta: -20,
            truceWeeks: 4,
            cedeTerritoryId: borderTerr.id,
            trustDelta: 20,
            vengeanceDelta: -15,
            helpAccepted: true,
          },
        },
        {
          id: 'ally_refuse_terr',
          label: 'Recusar Entrega do Setor',
          summary: `Confiança -24 · Vingança +22 · ${bossNick} pode romper pacto`,
          cashDelta: 0,
          respectDelta: 2,
          heatDelta: 2,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: allyId,
            relation: 'Neutro',
            aggressionDelta: 28,
            truceWeeks: 0,
            trustDelta: -24,
            vengeanceDelta: 22,
            unpaidDebt: true,
          },
        },
      ],
    };
  }

  if (roll < 0.65 && state.soldiers >= 8) {
    return {
      id: `ally-req-soldiers-${state.week}-${allyId}`,
      title: `Pedido de Reforço de ${bossNick} (${allyName})`,
      category: 'Submundo',
      description: `${bossNick} pediu 3 soldados emprestados para segurar uma divisa crítica esta semana. Recusar abalará a confiança dele.`,
      choices: [
        {
          id: 'ally_send_soldiers',
          label: 'Enviar 3 Soldados de Apoio',
          summary: '-3 Soldados · Aliança +3 sem. · +16 Confiança · +5 Respeito',
          cashDelta: 0,
          respectDelta: 5,
          heatDelta: 0,
          soldiersDelta: -3,
          diplomacyEffect: {
            factionId: allyId,
            relation: 'Aliado',
            aggressionDelta: -15,
            truceWeeks: 3,
            trustDelta: 16,
            vengeanceDelta: -12,
            helpAccepted: true,
          },
        },
        {
          id: 'ally_refuse_soldiers',
          label: 'Recusar Envio de Tropas',
          summary: 'Confiança -20 · Vingança +18 · Agressividade +22',
          cashDelta: 0,
          respectDelta: -2,
          heatDelta: 0,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: allyId,
            relation: 'Neutro',
            aggressionDelta: 22,
            truceWeeks: 0,
            trustDelta: -20,
            vengeanceDelta: 18,
          },
        },
      ],
    };
  }

  const reqAmount = isMajorFaction(allyId) ? 3500 : 1800;
  return {
    id: `ally-req-cash-${state.week}-${allyId}`,
    title: `Repasse Solicitado por ${bossNick} (${allyName})`,
    category: 'Política',
    description: `${bossNick} solicita ${formatBRL(reqAmount)} para cobrir arregos e sustentar a trégua na divisa.`,
    choices: [
      {
        id: 'ally_pay_cash',
        label: `Repassar ${formatBRL(reqAmount)} ao Aliado`,
        summary: `-${formatBRL(reqAmount)} · Aliança +3 sem. · +16 Confiança · +3 Respeito`,
        cashDelta: -reqAmount,
        respectDelta: 3,
        heatDelta: -2,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: allyId,
          relation: 'Aliado',
          aggressionDelta: -15,
          truceWeeks: 3,
          trustDelta: 16,
          vengeanceDelta: -14,
          paidMoney: reqAmount,
          helpAccepted: true,
        },
      },
      {
        id: 'ally_refuse_cash',
        label: 'Negar Ajuda Financeira',
        summary: 'Confiança -22 · Vingança +20 · Pacto suspenso',
        cashDelta: 0,
        respectDelta: -2,
        heatDelta: 0,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: allyId,
          relation: 'Neutro',
          aggressionDelta: 24,
          truceWeeks: 0,
          trustDelta: -22,
          vengeanceDelta: 20,
          unpaidDebt: true,
        },
      },
    ],
  };
}

export function createMinorProtectionEvent(
  state: GameDataState,
  minorId: MinorFactionId,
  rng: SeededRng
): GameEvent {
  const meta = getFactionMeta(minorId);
  const bossNick = state.rivals[minorId]?.bossNickname || FACTION_BOSSES[minorId].nickname;
  return {
    id: `minor-protect-${state.week}-${minorId}`,
    title: `${meta.name} pede proteção`,
    category: 'Submundo',
    description: `${bossNick}, líder de ${meta.name}, mandou emissário pedindo proteção contra facções maiores pressionando seus bairros: "${pickBossQuote(
      minorId,
      'deal',
      undefined,
      rng
    )}"`,
    choices: [
      {
        id: 'minor_grant_protection',
        label: `Garantir Proteção (R$ 2.200)`,
        summary: '-R$ 2.200 · Aliança 4 sem. · +24 Confiança · +4 Respeito',
        cashDelta: -2200,
        respectDelta: 4,
        heatDelta: 1,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: minorId,
          relation: 'Aliado',
          truceWeeks: 4,
          aggressionDelta: -22,
          trustDelta: 24,
          vengeanceDelta: -16,
          paidMoney: 2200,
          helpAccepted: true,
          protectionGranted: true,
        },
      },
      {
        id: 'minor_refuse_protection',
        label: 'Recusar Envolvimento',
        summary: 'Confiança -10 · Sem custo',
        cashDelta: 0,
        respectDelta: 0,
        heatDelta: 0,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: minorId,
          trustDelta: -10,
          aggressionDelta: 8,
        },
      },
    ],
  };
}

export function createBossProposalEvent(
  state: GameDataState,
  bossFactionId: FactionId,
  rng: SeededRng
): GameEvent {
  const cfg = getFactionMeta(bossFactionId);
  const bossNick = state.rivals[bossFactionId]?.bossNickname || FACTION_BOSSES[bossFactionId].nickname;

  if (bossFactionId === 'agiota') {
    return {
      id: `boss-offer-${state.week}-agiota`,
      title: `Proposta de Crédito de ${bossNick} (${cfg.name})`,
      category: 'Oportunidade',
      description: `${bossNick} enviou um mensageiro: "${pickBossQuote(
        'agiota',
        'deal',
        undefined,
        rng
      )}" Ele oferece R$ 8.000 de capital imediato em troca de R$ 11.000 na conta de crédito.`,
      choices: [
        {
          id: 'agiota_accept_loan',
          label: 'Aceitar Financiamento de R$ 8.000',
          summary: '+R$ 8.000 Caixa · +R$ 11.000 Dívida · +12 Confiança',
          cashDelta: 8000,
          respectDelta: 0,
          heatDelta: 0,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: 'agiota',
            relation: 'Aliado',
            truceWeeks: 2,
            aggressionDelta: -18,
            trustDelta: 12,
            vengeanceDelta: -10,
            creditDebtDelta: 11000,
          },
        },
        {
          id: 'agiota_reject_loan',
          label: 'Recusar os Juros do Sindicato',
          summary: 'Sem dívida · Confiança -6',
          cashDelta: 0,
          respectDelta: 2,
          heatDelta: 0,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: 'agiota',
            aggressionDelta: 6,
            trustDelta: -6,
          },
        },
      ],
    };
  }

  if (bossFactionId === 'policia') {
    return {
      id: `boss-offer-${state.week}-policia`,
      title: `Acordo Reservado com ${bossNick}`,
      category: 'Política',
      description: `${bossNick} procurou seus intermediários nos bastidores: "${pickBossQuote(
        'policia',
        'deal',
        undefined,
        rng
      )}"`,
      choices: [
        {
          id: 'policia_accept_backroom',
          label: 'Pagar Taxa de Silêncio (R$ 3.800)',
          summary: '-R$ 3.800 · -12% Calor · Trégua 3 sem. · +18 Confiança',
          cashDelta: -3800,
          respectDelta: 2,
          heatDelta: -12,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: 'policia',
            relation: 'Aliado',
            truceWeeks: 3,
            aggressionDelta: -25,
            trustDelta: 18,
            vengeanceDelta: -18,
            paidMoney: 3800,
          },
        },
        {
          id: 'policia_refuse_backroom',
          label: 'Recusar Acordo Policial',
          summary: '+4 Respeito · Relação Hostil · Vingança +14',
          cashDelta: 0,
          respectDelta: 4,
          heatDelta: 3,
          soldiersDelta: 0,
          diplomacyEffect: {
            factionId: 'policia',
            relation: 'Hostil',
            aggressionDelta: 15,
            trustDelta: -12,
            vengeanceDelta: 14,
          },
        },
      ],
    };
  }

  const dealCost = cfg.tier === 'minor' ? 1600 : 2800;
  return {
    id: `boss-offer-${state.week}-${bossFactionId}`,
    title: `Mesa de Negociação com ${bossNick} (${cfg.name})`,
    category: 'Submundo',
    description: `${bossNick} pediu uma conversa discreta antes que a divisa pegue fogo: "${pickBossQuote(
      bossFactionId,
      'deal',
      undefined,
      rng
    )}"`,
    choices: [
      {
        id: 'boss_accept_truce',
        label: `Selar Acordo de Paz (${formatBRL(dealCost)})`,
        summary: `-${formatBRL(dealCost)} · Aliança 3 sem. · +18 Confiança · -16 Vingança`,
        cashDelta: -dealCost,
        respectDelta: 3,
        heatDelta: -2,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: bossFactionId,
          relation: 'Aliado',
          truceWeeks: 3,
          aggressionDelta: -22,
          trustDelta: 18,
          vengeanceDelta: -16,
          paidMoney: dealCost,
        },
      },
      {
        id: 'boss_reject_truce',
        label: 'Recusar e Manter Fronteira Armada',
        summary: '+3 Respeito · Confiança -10 · Agressividade +12',
        cashDelta: 0,
        respectDelta: 3,
        heatDelta: 2,
        soldiersDelta: 0,
        diplomacyEffect: {
          factionId: bossFactionId,
          aggressionDelta: 12,
          trustDelta: -10,
          vengeanceDelta: 10,
        },
      },
    ],
  };
}

export function selectWeeklyEventStep(params: {
  state: GameDataState;
  rivals: Record<FactionId, RivalState>;
  territories: Territory[];
  bossProposalQueue: FactionId[];
  heat: number;
  nextWeek?: number;
  rng: SeededRng;
}): { event: GameEvent | null; remainingDelayedEvents: NonNullable<GameDataState['delayedEvents']> } {
  const { state, rivals, territories, bossProposalQueue, heat, rng } = params;
  const targetWeek = params.nextWeek ?? state.week + 1;
  const currentDelayed = [...(state.delayedEvents || [])];

  // 1. Due delayed chain events fire with highest priority
  const dueIdx = currentDelayed.findIndex((d) => d.triggerWeek <= targetWeek);
  if (dueIdx >= 0) {
    const dueItem = currentDelayed[dueIdx];
    const remainingDelayedEvents = currentDelayed.filter((_, idx) => idx !== dueIdx);
    return { event: dueItem.event, remainingDelayedEvents };
  }

  const allies = ALL_FACTION_IDS.filter(
    (fId) => fId !== state.playerFaction && !rivals[fId]?.eliminated && rivals[fId]?.relation === 'Aliado'
  );
  const minorNeedProtection = MINOR_FACTION_IDS.find((mId) => {
    const mr = rivals[mId];
    if (!mr || mr.eliminated || mr.relation !== 'Neutro' || mr.memory?.protectionPactWith === state.playerFaction) {
      return false;
    }
    const mTerrs = territories.filter((t) => t.owner === mId);
    return mTerrs.length >= 1 && mTerrs.length <= 3;
  });

  if (allies.length > 0 && rng.next() < 0.32) {
    const pickedAlly = rng.pick(allies);
    if (pickedAlly) {
      return {
        event: createAllyRequestEvent(state, pickedAlly, territories, rng),
        remainingDelayedEvents: currentDelayed,
      };
    }
  }
  if (bossProposalQueue.length > 0 && rng.next() < 0.62) {
    return {
      event: createBossProposalEvent(state, bossProposalQueue[0], rng),
      remainingDelayedEvents: currentDelayed,
    };
  }
  if (minorNeedProtection && rng.next() < 0.25) {
    return {
      event: createMinorProtectionEvent(state, minorNeedProtection, rng),
      remainingDelayedEvents: currentDelayed,
    };
  }

  const eventChance = state.mode === 'caos' ? 0.78 : 0.56;
  if (rng.next() < eventChance) {
    const eligible = GAME_EVENTS.filter((ev) => !ev.minHeat || heat >= ev.minHeat);
    if (eligible.length > 0) {
      const jackpots = eligible.filter((ev) => ev.isJackpot);
      const regular = eligible.filter((ev) => !ev.isJackpot);
      const jackpotProb = state.mode === 'caos' ? 0.14 : 0.08;
      if (jackpots.length > 0 && rng.next() < jackpotProb) {
        return {
          event: rng.pick(jackpots) || null,
          remainingDelayedEvents: currentDelayed,
        };
      }
      const pool = regular.length > 0 ? regular : eligible;
      return {
        event: rng.pick(pool) || null,
        remainingDelayedEvents: currentDelayed,
      };
    }
  }
  return { event: null, remainingDelayedEvents: currentDelayed };
}

export function resolveEventChoice(state: GameDataState, choiceId: string): GameDataState {
  if (!state.pendingEvent) return state;
  const choice = state.pendingEvent.choices.find((c) => c.id === choiceId);
  if (!choice) return state;

  const rng = createRng(state.rngState);
  let nextTerritories = [...state.territories];
  const nextRivals = { ...state.rivals };
  let nextPendingThreats = [...state.pendingThreats];
  let extraMsg = '';
  const consequences: ActionResultConsequence[] = [];
  let eventFactionId: FactionId | undefined;

  if (choice.conquerRandomNeutral) {
    const neutrals = nextTerritories.filter((t) => t.owner === 'neutro');
    if (neutrals.length > 0) {
      const picked = rng.pick(neutrals) || neutrals[0];
      nextTerritories = nextTerritories.map((t) =>
        t.id === picked.id ? { ...t, owner: state.playerFaction, businesses: [] } : t
      );
      extraMsg = ` ${picked.name} foi anexado!`;
      consequences.push({ label: `Território anexado: ${picked.name}`, tone: 'positive' });
    }
  }

  let nextFinanceCreditDebt = state.finance.creditDebt;

  if (choice.diplomacyEffect) {
    const eff = choice.diplomacyEffect;
    eventFactionId = eff.factionId;
    const r = nextRivals[eff.factionId];
    if (r) {
      const boss = FACTION_BOSSES[eff.factionId];
      const bossNick = r.bossNickname || boss.nickname;
      const fMeta = getFactionMeta(eff.factionId);
      const mem = r.memory || createDefaultBossMemory(eff.factionId, state.playerFaction);
      const nextRel = eff.relation ?? r.relation;
      const wasAlly = r.relation === 'Aliado';
      const refusedAlly = wasAlly && nextRel !== 'Aliado';
      const quote = pickBossQuote(eff.factionId, nextRel === 'Aliado' ? 'alliance' : 'threat', undefined, rng);

      nextRivals[eff.factionId] = {
        ...r,
        relation: nextRel,
        aggression: clamp(r.aggression + (eff.aggressionDelta || 0), 10, 100),
        truceWeeks: eff.truceWeeks !== undefined ? eff.truceWeeks : r.truceWeeks,
        lastActionOnPlayer:
          nextRel === 'Aliado'
            ? `Acordo mantido com ${bossNick}`
            : `Relação abalada com ${bossNick}`,
        lastActionWeek: state.week,
        lastQuote: quote,
        memory: {
          ...mem,
          alliancesMade: mem.alliancesMade + (!wasAlly && nextRel === 'Aliado' ? 1 : 0),
          alliancesBrokenByPlayer: mem.alliancesBrokenByPlayer + (refusedAlly ? 1 : 0),
          moneyLoanedOrPaid: mem.moneyLoanedOrPaid + (eff.paidMoney || 0),
          unpaidDebts: mem.unpaidDebts + (eff.unpaidDebt ? 1 : 0),
          helpReceived: mem.helpReceived + (eff.helpAccepted ? 1 : 0),
          trust: clamp(mem.trust + (eff.trustDelta || 0), 0, 100),
          vengeance: clamp(mem.vengeance + (eff.vengeanceDelta || 0), 0, 100),
          protectionPactWith: eff.protectionGranted
            ? state.playerFaction
            : mem.protectionPactWith,
        },
      };
      if (eff.creditDebtDelta) {
        nextFinanceCreditDebt = Math.max(0, nextFinanceCreditDebt + eff.creditDebtDelta);
        consequences.push({
          label: `Dívida de crédito: +${formatBRL(eff.creditDebtDelta)}`,
          tone: 'warning',
        });
      }
      if (nextRel === 'Aliado') {
        nextPendingThreats = nextPendingThreats.filter((t) => t.attackerFactionId !== eff.factionId);
      }
      if (eff.cedeTerritoryId) {
        const ceded = nextTerritories.find((t) => t.id === eff.cedeTerritoryId);
        if (ceded && ceded.owner === state.playerFaction) {
          nextTerritories = nextTerritories.map((t) =>
            t.id === eff.cedeTerritoryId
              ? { ...t, owner: eff.factionId, hasStructure: false, businesses: [] }
              : t
          );
          extraMsg = ` ${ceded.name} cedido a ${bossNick}.`;
          consequences.push({ label: `Território cedido: ${ceded.name}`, tone: 'warning' });
        }
      }
      consequences.push({
        label: `Relação com ${fMeta.name}: ${nextRel}${
          eff.truceWeeks ? ` (Trégua ${eff.truceWeeks} sem.)` : ''
        }`,
        tone: nextRel === 'Aliado' ? 'positive' : nextRel === 'Hostil' ? 'negative' : 'neutral',
      });
    }
  }

  const nextSoldiers = Math.max(0, state.soldiers + choice.soldiersDelta);
  const actualSoldierDelta = nextSoldiers - state.soldiers;
  const nextRespect = clamp(state.respect + choice.respectDelta, 0, 100);
  const nextHeat = clamp(state.heat + choice.heatDelta, 0, 100);

  if (choice.cashDelta !== 0) {
    consequences.unshift({
      label: `Caixa: ${choice.cashDelta > 0 ? '+' : ''}${formatBRL(choice.cashDelta)}`,
      tone: choice.cashDelta > 0 ? 'positive' : 'negative',
    });
  }
  if (actualSoldierDelta !== 0) {
    consequences.push({
      label: `Soldados: ${actualSoldierDelta > 0 ? `+${actualSoldierDelta}` : actualSoldierDelta} (Efetivo: ${nextSoldiers})`,
      tone: actualSoldierDelta > 0 ? 'positive' : 'negative',
    });
  }
  if (choice.respectDelta !== 0) {
    consequences.push({
      label: `Respeito: ${choice.respectDelta > 0 ? `+${choice.respectDelta}` : choice.respectDelta} (${nextRespect})`,
      tone: choice.respectDelta > 0 ? 'positive' : 'negative',
    });
  }
  if (choice.heatDelta !== 0) {
    consequences.push({
      label: `Calor: ${choice.heatDelta > 0 ? `+${choice.heatDelta}%` : `${choice.heatDelta}%`} (${nextHeat}%)`,
      tone: choice.heatDelta < 0 ? 'positive' : 'warning',
    });
  }
  if (consequences.length === 0) {
    consequences.push({ label: choice.summary, tone: 'neutral' });
  }

  const hasNegativeHeavy =
    choice.cashDelta < -3000 ||
    actualSoldierDelta < 0 ||
    choice.respectDelta < 0 ||
    choice.heatDelta >= 8;

  const actionResult = makeActionResult(
    state.week,
    `Evento · ${state.pendingEvent.category}`,
    'DECISÃO REGISTRADA',
    hasNegativeHeavy ? 'warning' : 'success',
    `${state.pendingEvent.title}: você escolheu "${choice.label}".${extraMsg}`,
    consequences,
    { factionId: eventFactionId, rng }
  );

  const nextDelayedEvents = [...(state.delayedEvents || [])];
  if (choice.delayedOutcome) {
    nextDelayedEvents.push({
      triggerWeek: state.week + Math.max(1, choice.delayedOutcome.delayWeeks),
      event: choice.delayedOutcome.event,
    });
    consequences.push({
      label: `Desdobramento futuro agendado para ~${choice.delayedOutcome.delayWeeks} semanas`,
      tone: 'neutral',
    });
  }

  const nextState: GameDataState = {
    ...state,
    rngState: rng.state(),
    phase: 'PLAYING',
    cash: state.cash + choice.cashDelta,
    respect: nextRespect,
    heat: nextHeat,
    soldiers: nextSoldiers,
    finance: {
      ...state.finance,
      creditDebt: nextFinanceCreditDebt,
    },
    territories: nextTerritories,
    rivals: nextRivals,
    pendingThreats: nextPendingThreats,
    delayedEvents: nextDelayedEvents,
    pendingEvent: null,
    lastEventOutcome: `${state.pendingEvent.title}: ${choice.label}.${extraMsg}`,
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'event',
        `${state.pendingEvent.title} — Escolha: ${choice.label}.${extraMsg}`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };

  return evaluateEndConditions(nextState);
}
