import {
  FinanceState,
  GameDataState,
  LogEntry,
  StreetLoanContract,
  Territory,
} from '../types/game';
import {
  clamp,
  formatBRL,
  getPlayerTerritories,
  getSectorStaffInfluence,
  makeActionResult,
  makeLog,
} from './helpers';
import { syncWeeklyObjectivesProgress } from './meta';
import { createRng, SeededRng } from './rng';

const LOAN_BORROWERS = [
  'Comerciantes de Madureira',
  'Empresário da Barra',
  'Cooperativa de Vans Oeste',
  'Casa Noturna da Lapa',
  'Importadora do Porto',
  'Construtora Suburbana',
];

export function getLaunderingCapacity(state: GameDataState): number {
  const lavaJatos = (state.ownedUpgrades.lava_jato || 0) * 5500;
  const construtoras = (state.ownedUpgrades.construtora || 0) * 10000;
  const boates = (state.ownedUpgrades.casa_shows || 0) * 6500;
  const contadorBonus = getPlayerTerritories(state).reduce(
    (sum, t) => sum + getSectorStaffInfluence(t).launderingBonus,
    0
  );
  return 4000 + lavaJatos + construtoras + boates + contadorBonus;
}

export function getNetWorth(state: GameDataState): number {
  return (
    state.cash +
    state.finance.cleanCash +
    state.finance.offshoreReserve +
    state.finance.cryptoBalance -
    state.finance.creditDebt
  );
}

export function launderCashNow(state: GameDataState, amount: number): GameDataState {
  if (amount <= 0 || state.cash < amount) return state;
  const rng = createRng(state.rngState);
  const cleanGain = Math.round(amount * 0.85);
  const fee = amount - cleanGain;
  const actionResult = makeActionResult(
    state.week,
    'Lavagem de Capital',
    'DINHEIRO LAVADO',
    'success',
    `${formatBRL(amount)} sujos viraram ${formatBRL(cleanGain)} limpos.`,
    [
      { label: `Taxa perdida na operação (15%): -${formatBRL(fee)}`, tone: 'warning' },
      { label: `Caixa sujo: ${formatBRL(state.cash)} → ${formatBRL(state.cash - amount)}`, tone: 'neutral' },
      { label: `Capital lavado: ${formatBRL(state.finance.cleanCash)} → ${formatBRL(state.finance.cleanCash + cleanGain)}`, tone: 'positive' },
    ],
    { rng }
  );

  const nextTurnStats = {
    ...state.turnStats,
    launderedAmount: (state.turnStats.launderedAmount || 0) + amount,
  };

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - amount,
    finance: {
      ...state.finance,
      cleanCash: state.finance.cleanCash + cleanGain,
    },
    turnStats: nextTurnStats,
    weeklyObjectives: syncWeeklyObjectivesProgress(state.weeklyObjectives, nextTurnStats),
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'income',
        `Lavagem: ${formatBRL(amount)} sujos viraram ${formatBRL(cleanGain)} limpos (taxa ${formatBRL(fee)}).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function withdrawCleanCash(state: GameDataState, amount: number): GameDataState {
  const actual = Math.min(amount, state.finance.cleanCash);
  if (actual <= 0) return state;

  const rng = createRng(state.rngState);
  const actionResult = makeActionResult(
    state.week,
    'Movimentação Financeira',
    'SAQUE CONCLUÍDO',
    'info',
    `${formatBRL(actual)} transferidos do Capital Limpo para o Caixa de Rua.`,
    [
      { label: `Caixa de rua: ${formatBRL(state.cash)} → ${formatBRL(state.cash + actual)}`, tone: 'positive' },
      { label: `Capital limpo restante: ${formatBRL(state.finance.cleanCash - actual)}`, tone: 'neutral' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash + actual,
    finance: {
      ...state.finance,
      cleanCash: state.finance.cleanCash - actual,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'info', `Saque de Capital Limpo: +${formatBRL(actual)} no Caixa de Rua.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function depositOffshore(state: GameDataState, amount: number): GameDataState {
  if (amount <= 0 || state.finance.cleanCash < amount) return state;
  const rng = createRng(state.rngState);

  const actionResult = makeActionResult(
    state.week,
    'Conta Offshore',
    'REMESSA BLINDADA',
    'success',
    `${formatBRL(amount)} protegidos em conta offshore no exterior.`,
    [
      { label: `Capital limpo: ${formatBRL(state.finance.cleanCash)} → ${formatBRL(state.finance.cleanCash - amount)}`, tone: 'neutral' },
      { label: `Reserva Offshore: ${formatBRL(state.finance.offshoreReserve)} → ${formatBRL(state.finance.offshoreReserve + amount)} (+4%/sem)`, tone: 'positive' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    finance: {
      ...state.finance,
      cleanCash: state.finance.cleanCash - amount,
      offshoreReserve: state.finance.offshoreReserve + amount,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'income', `Remessa Offshore: ${formatBRL(amount)} blindados (+4%/sem).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function withdrawOffshore(state: GameDataState, amount: number): GameDataState {
  const actual = Math.min(amount, state.finance.offshoreReserve);
  if (actual <= 0) return state;
  const rng = createRng(state.rngState);

  const actionResult = makeActionResult(
    state.week,
    'Conta Offshore',
    'REPATRIAÇÃO CONCLUÍDA',
    'info',
    `${formatBRL(actual)} repatriados da conta offshore para o Capital Limpo.`,
    [
      { label: `Capital limpo: ${formatBRL(state.finance.cleanCash)} → ${formatBRL(state.finance.cleanCash + actual)}`, tone: 'positive' },
      { label: `Saldo offshore restante: ${formatBRL(state.finance.offshoreReserve - actual)}`, tone: 'neutral' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    finance: {
      ...state.finance,
      offshoreReserve: state.finance.offshoreReserve - actual,
      cleanCash: state.finance.cleanCash + actual,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'info', `Repatriação Offshore: ${formatBRL(actual)} movidos para o Capital Limpo.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function investCrypto(state: GameDataState, amount: number): GameDataState {
  if (amount <= 0 || state.cash < amount) return state;
  const rng = createRng(state.rngState);

  const actionResult = makeActionResult(
    state.week,
    'Criptoativos P2P',
    'COMPRA DE CRIPTO',
    'info',
    `${formatBRL(amount)} alocados em criptoativos fora do radar bancário.`,
    [
      { label: `Caixa de rua: ${formatBRL(state.cash)} → ${formatBRL(state.cash - amount)}`, tone: 'neutral' },
      { label: `Carteira Cripto: ${formatBRL(state.finance.cryptoBalance)} → ${formatBRL(state.finance.cryptoBalance + amount)}`, tone: 'positive' },
      { label: 'Valorização ou queda semanal variável entre -10% e +22%', tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - amount,
    finance: {
      ...state.finance,
      cryptoBalance: state.finance.cryptoBalance + amount,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'info', `Compra de Criptoativos: ${formatBRL(amount)} aplicados fora do sistema bancário.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function withdrawCrypto(state: GameDataState, amount: number): GameDataState {
  const actual = Math.min(amount, state.finance.cryptoBalance);
  if (actual <= 0) return state;
  const rng = createRng(state.rngState);

  const actionResult = makeActionResult(
    state.week,
    'Criptoativos P2P',
    'CRIPTO LIQUIDADA',
    'success',
    `${formatBRL(actual)} em cripto liquidados via P2P e convertidos em Capital Limpo.`,
    [
      { label: `Capital limpo: ${formatBRL(state.finance.cleanCash)} → ${formatBRL(state.finance.cleanCash + actual)}`, tone: 'positive' },
      { label: `Saldo cripto restante: ${formatBRL(state.finance.cryptoBalance - actual)}`, tone: 'neutral' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    finance: {
      ...state.finance,
      cryptoBalance: state.finance.cryptoBalance - actual,
      cleanCash: state.finance.cleanCash + actual,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'income', `Liquidação Cripto P2P: +${formatBRL(actual)} em Capital Limpo.`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function issueStreetLoan(state: GameDataState, principal: number): GameDataState {
  if (principal <= 0 || state.cash < principal || state.finance.activeLoans.length >= 6) return state;
  const rng = createRng(state.rngState);
  const borrowerName = rng.pick(LOAN_BORROWERS) || LOAN_BORROWERS[0];
  const newLoan: StreetLoanContract = {
    id: rng.id(`loan-${state.week}`),
    borrowerName,
    principal,
    weeklyInterestRate: 0.18,
    weeksRemaining: 3,
    defaulted: false,
  };

  const actionResult = makeActionResult(
    state.week,
    'Agiotagem na Rua',
    'EMPRÉSTIMO CONCEDIDO',
    'info',
    `Você emprestou ${formatBRL(principal)} para ${borrowerName}.`,
    [
      { label: `Saída de caixa: -${formatBRL(principal)}`, tone: 'neutral' },
      { label: 'Juros: 18% por semana · Prazo: 3 semanas', tone: 'positive' },
      { label: 'Risco de inadimplência: se houver calote, cobre à força em Finanças', tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - principal,
    finance: {
      ...state.finance,
      activeLoans: [...state.finance.activeLoans, newLoan],
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'info',
        `Empréstimo concedido: ${formatBRL(principal)} para ${borrowerName} (18%/sem, 3 sem.).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function collectDefaultedLoan(state: GameDataState, loanId: string): GameDataState {
  const loan = state.finance.activeLoans.find((l) => l.id === loanId);
  if (!loan || !loan.defaulted || state.soldiers < 2) return state;
  const rng = createRng(state.rngState);
  const recovered = Math.round(loan.principal * 1.35);
  const nextRespect = clamp(state.respect + 3, 0, 100);
  const nextHeat = clamp(state.heat + 3, 0, 100);

  const actionResult = makeActionResult(
    state.week,
    'Execução de Dívida',
    'DÍVIDA COBRADA',
    'success',
    `Seus cobradores executaram a dívida de ${loan.borrowerName}.`,
    [
      { label: `Valor recuperado: +${formatBRL(recovered)} (Caixa: ${formatBRL(state.cash + recovered)})`, tone: 'positive' },
      { label: `Respeito +3 (${nextRespect}) · Calor +3% (${nextHeat}%)`, tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash + recovered,
    respect: nextRespect,
    heat: nextHeat,
    finance: {
      ...state.finance,
      activeLoans: state.finance.activeLoans.filter((l) => l.id !== loanId),
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'combat',
        `Dívida cobrada de ${loan.borrowerName}: +${formatBRL(recovered)}, Respeito +3, Calor +3%.`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function takeEmergencyCredit(state: GameDataState, amount: number): GameDataState {
  if (amount <= 0 || state.finance.creditDebt + amount > 120000) return state;
  const rng = createRng(state.rngState);
  const nextDebt = state.finance.creditDebt + amount;

  const actionResult = makeActionResult(
    state.week,
    'Crédito Clandestino',
    'EMPRÉSTIMO TOMADO',
    'warning',
    `Você pegou ${formatBRL(amount)} de crédito clandestino imediato.`,
    [
      { label: `Caixa de rua: ${formatBRL(state.cash)} → ${formatBRL(state.cash + amount)}`, tone: 'positive' },
      { label: 'Juros compostos: 10% por semana sobre o saldo devedor', tone: 'negative' },
      { label: `Dívida total atual: ${formatBRL(nextDebt)}`, tone: 'warning' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash + amount,
    finance: {
      ...state.finance,
      creditDebt: nextDebt,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(
        state.week,
        'alert',
        `Empréstimo tomado: +${formatBRL(amount)} no Caixa (juros 10%/sem · Dívida: ${formatBRL(nextDebt)}).`,
        rng
      ),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function repayCreditDebt(state: GameDataState, amount: number): GameDataState {
  const pay = Math.min(amount, state.finance.creditDebt, state.cash);
  if (pay <= 0) return state;
  const rng = createRng(state.rngState);
  const nextDebt = state.finance.creditDebt - pay;

  const actionResult = makeActionResult(
    state.week,
    'Amortização de Crédito',
    'DÍVIDA AMORTIZADA',
    'success',
    `Você pagou ${formatBRL(pay)} aos financiadores clandestinos.`,
    [
      { label: `Caixa restante: ${formatBRL(state.cash - pay)}`, tone: 'neutral' },
      { label: `Dívida restante: ${formatBRL(nextDebt)}`, tone: nextDebt === 0 ? 'positive' : 'neutral' },
    ],
    { rng }
  );

  return {
    ...state,
    rngState: rng.state(),
    cash: state.cash - pay,
    finance: {
      ...state.finance,
      creditDebt: nextDebt,
    },
    lastActionResult: actionResult,
    logs: [
      makeLog(state.week, 'income', `Amortização de dívida: -${formatBRL(pay)} (Saldo devedor: ${formatBRL(nextDebt)}).`, rng),
      ...state.logs,
    ].slice(0, 80),
  };
}

export function processFinanceTurnStep(params: {
  state: GameDataState;
  nextWeek: number;
  cash: number;
  heat: number;
  territories: Territory[];
  rng: SeededRng;
}): {
  cash: number;
  heat: number;
  finance: FinanceState;
  cleanYield: number;
  offshoreYield: number;
  loansIncome: number;
  cryptoGain: number;
  debtInterest: number;
  logs: LogEntry[];
} {
  const { state, nextWeek, territories, rng } = params;
  let nextCash = params.cash;
  let nextHeat = params.heat;
  const logs: LogEntry[] = [];

  const nextFinance: FinanceState = {
    ...state.finance,
    activeLoans: state.finance.activeLoans.map((l) => ({ ...l })),
  };

  const washCapacity = getLaunderingCapacity(state);
  const washableDirty = Math.max(0, nextCash - 8000);
  const autoWashed = Math.min(washCapacity, washableDirty);
  if (autoWashed > 0) {
    nextCash -= autoWashed;
    nextFinance.cleanCash += Math.round(autoWashed * 0.94);
  }

  const cleanYield = Math.round(nextFinance.cleanCash * 0.007);
  const offshoreYield = Math.round(nextFinance.offshoreReserve * 0.01);
  nextFinance.cleanCash += cleanYield;
  nextFinance.offshoreReserve += offshoreYield;

  let cryptoGain = 0;
  if (nextFinance.cryptoBalance > 0) {
    const rate = -0.1 + rng.next() * 0.32;
    cryptoGain = Math.round(nextFinance.cryptoBalance * rate);
    nextFinance.cryptoBalance = Math.max(0, nextFinance.cryptoBalance + cryptoGain);
  }

  let loansIncome = 0;
  const remainingLoans: StreetLoanContract[] = [];
  nextFinance.activeLoans.forEach((loan) => {
    if (loan.defaulted) {
      remainingLoans.push(loan);
      return;
    }
    if (rng.next() < 0.14) {
      remainingLoans.push({ ...loan, defaulted: true });
      logs.push(
        makeLog(
          nextWeek,
          'alert',
          `Inadimplência! ${loan.borrowerName} atrasou a parcela. Cobre à força em Finanças.`,
          rng
        )
      );
    } else {
      const interest = Math.round(loan.principal * loan.weeklyInterestRate);
      loansIncome += interest;
      const nextRem = loan.weeksRemaining - 1;
      if (nextRem <= 0) {
        loansIncome += loan.principal;
      } else {
        remainingLoans.push({ ...loan, weeksRemaining: nextRem });
      }
    }
  });
  nextFinance.activeLoans = remainingLoans;
  nextCash += loansIncome;

  let debtInterest = 0;
  if (nextFinance.creditDebt > 0) {
    debtInterest = Math.round(nextFinance.creditDebt * 0.1);
    nextFinance.creditDebt += debtInterest;
  }

  const totalContadores = territories
    .filter((t) => t.owner === state.playerFaction)
    .reduce((sum, t) => sum + (t.staff?.contador || 0), 0);
  const coafThreshold = 65000 + totalContadores * 10000;
  if (nextCash > coafThreshold) {
    const coafHeat = Math.min(2, Math.floor((nextCash - coafThreshold) / 35000) + 1);
    nextHeat = clamp(nextHeat + coafHeat, 0, 100);
  }

  return {
    cash: nextCash,
    heat: nextHeat,
    finance: nextFinance,
    cleanYield,
    offshoreYield,
    loansIncome,
    cryptoGain,
    debtInterest,
    logs,
  };
}
