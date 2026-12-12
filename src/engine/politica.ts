import { CityPoliticsState, GameDataState, NewsItem } from '../types/game';
import { clamp, formatBRL, makeActionResult, makeLog, makeNews } from './helpers';
import { syncWeeklyObjectivesProgress } from './meta';
import { createRng, SeededRng } from './rng';

export function getBribeCost(state: GameDataState): number {
  return Math.round((3000 + state.heat * 40) * state.politics.bribeCostMod);
}

export function supportElectionCandidate(
  state: GameDataState,
  candidate: 'Linha Dura' | 'Negociador'
): GameDataState {
  const cost = 7500;
  if (state.cash < cost || state.politics.playerSupportedCandidate === candidate) return state;

  const rng = createRng(state.rngState);
  const news = makeNews(
    state.week,
    'Eleição',
    `Comitê de campanha "${candidate}" recebe aporte milionário nos bastidores`,
    `Fontes apontam forte injeção de recursos estratégicos na chapa ${candidate} antes da abertura das urnas.`,
    `Chapa ${candidate} fortalecida para a eleição (em ${state.politics.weeksUntilElection} sem.)`,
    false,
    rng
  );

  const actionResult = makeActionResult(
    state.week,
    'Política & Eleições',
    'APOIO ELEITORAL REGISTRADO',
    'info',
    `Você financiou a chapa "${candidate}" para influenciar as eleições estaduais.`,
    [
      { label: `Custo do aporte: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Votação prevista em ${state.politics.weeksUntilElection} semanas`, tone: 'neutral' },
      {
        label:
          candidate === 'Negociador'
            ? 'Se eleita: reduz Calor semanal e barateia Arrego (-20%)'
            : 'Se eleita: eleva pressão policial nas ruas contra o crime',
        tone: 'warning',
      },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - cost,
    politics: {
      ...state.politics,
      playerSupportedCandidate: candidate,
    },
    lastActionResult: actionResult,
    newsFeed: [news, ...state.newsFeed].slice(0, 50),
    unreadNewsCount: state.unreadNewsCount + 1,
    logs: [
      makeLog(
        state.week,
        'event',
        `Financiamento eleitoral enviado para chapa ${candidate} (${formatBRL(cost)}).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function bribeAuthorities(state: GameDataState): GameDataState {
  if (state.actionsRemaining <= 0) return state;
  const cost = getBribeCost(state);
  if (state.cash < cost) return state;

  const rng = createRng(state.rngState);
  const nextHeat = clamp(state.heat - 18, 0, 100);
  const freedSoldier = Math.min(state.imprisonedSoldiers || 0, 1);
  const nextSoldiers = state.soldiers + freedSoldier;
  const nextImprisoned = Math.max(0, (state.imprisonedSoldiers || 0) - freedSoldier);

  const actionResult = makeActionResult(
    state.week,
    'Arrego & Suborno',
    'ARREGO PAGO',
    'success',
    'Suborno repassado aos contatos na delegacia para aliviar o cerco policial.',
    [
      { label: `Custo do arrego: -${formatBRL(cost)}`, tone: 'neutral' },
      { label: `Calor policial: ${state.heat}% → ${nextHeat}% (-${state.heat - nextHeat}%)`, tone: 'positive' },
      ...(freedSoldier > 0
        ? [{ label: `1 soldado liberado da carceragem (Efetivo ativo: ${nextSoldiers})`, tone: 'positive' as const }]
        : []),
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
    soldiers: nextSoldiers,
    imprisonedSoldiers: nextImprisoned,
    actionsRemaining: state.actionsRemaining - 1,
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'info',
        `Arrego pago (-${formatBRL(cost)}): Calor ${state.heat}% → ${nextHeat}%${freedSoldier > 0 ? ' · 1 soldado solto' : ''}.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function processElectionTurnStep(
  politics: CityPoliticsState,
  nextWeek: number,
  rng: SeededRng
): { politics: CityPoliticsState; news: NewsItem[] } {
  let nextPolitics: CityPoliticsState = { ...politics };
  nextPolitics.weeksUntilElection -= 1;
  const news: NewsItem[] = [];

  if (nextPolitics.weeksUntilElection === 2) {
    news.push(
      makeNews(
        nextWeek,
        'Eleição',
        'Reta final das eleições! Pesquisas mostram empate técnico no Rio',
        'Faltam apenas 2 semanas para a votação. Financie a chapa "Negociador" ou "Linha Dura" na tela de Notícias para influenciar o resultado.',
        'Eleição em 2 semanas · Possibilidade de lobby político',
        true,
        rng
      )
    );
  } else if (nextPolitics.weeksUntilElection <= 0) {
    let winner: 'Linha Dura' | 'Negociador';
    if (nextPolitics.playerSupportedCandidate) {
      winner =
        rng.next() < 0.8
          ? nextPolitics.playerSupportedCandidate
          : nextPolitics.playerSupportedCandidate === 'Linha Dura'
          ? 'Negociador'
          : 'Linha Dura';
    } else {
      winner = rng.next() < 0.5 ? 'Linha Dura' : 'Negociador';
    }

    if (winner === 'Linha Dura') {
      nextPolitics = {
        currentGovernor: 'Linha Dura',
        weeksUntilElection: 10,
        playerSupportedCandidate: null,
        policePressureMod: 2,
        bribeCostMod: 1.25,
      };
      news.push(
        makeNews(
          nextWeek,
          'Eleição',
          'Chapa Linha Dura vence eleição estadual com discurso de tolerância zero',
          'Novo comando da Segurança Pública promete operações intensivas e endurece repressão contra arregos.',
          'Calor semanal +2% · Custo de Arrego +25% pelos próximos turnos',
          true,
          rng
        )
      );
    } else {
      nextPolitics = {
        currentGovernor: 'Negociador',
        weeksUntilElection: 10,
        playerSupportedCandidate: null,
        policePressureMod: -2,
        bribeCostMod: 0.8,
      };
      news.push(
        makeNews(
          nextWeek,
          'Eleição',
          'Chapa Negociador assume o governo e abre diálogo nos bastidores',
          'Mudança nos comandos regionais reduz blitzes ostensivas e facilita acordos informais na cidade.',
          'Calor semanal -2% · Custo de Arrego -20% pelos próximos turnos',
          true,
          rng
        )
      );
    }
  }

  return { politics: nextPolitics, news };
}
