import React from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowDownUp,
  Banknote,
  Bitcoin,
  Building,
  CreditCard,
  Globe2,
  HandCoins,
  TrendingUp,
  AlertTriangle,
} from 'lucide-react';
import { GameDataState } from '../types/game';
import { formatBRL, getLaunderingCapacity, getNetWorth } from '../utils/gameEngine';

interface FinancePanelProps {
  state: GameDataState;
  onLaunderNow: (amount: number) => void;
  onWithdrawClean: (amount: number) => void;
  onDepositOffshore: (amount: number) => void;
  onWithdrawOffshore: (amount: number) => void;
  onInvestCrypto: (amount: number) => void;
  onWithdrawCrypto: (amount: number) => void;
  onIssueLoan: (principal: number) => void;
  onCollectLoan: (loanId: string) => void;
  onTakeCredit: (amount: number) => void;
  onRepayCredit: (amount: number) => void;
}

function formatAxisBRL(value: number): string {
  if (Math.abs(value) >= 1000000) return `R$${(value / 1000000).toFixed(1)}M`;
  if (Math.abs(value) >= 1000) return `R$${Math.round(value / 1000)}k`;
  return `R$${value}`;
}

export const FinancePanel: React.FC<FinancePanelProps> = ({
  state,
  onLaunderNow,
  onWithdrawClean,
  onDepositOffshore,
  onWithdrawOffshore,
  onInvestCrypto,
  onWithdrawCrypto,
  onIssueLoan,
  onCollectLoan,
  onTakeCredit,
  onRepayCredit,
}) => {
  const netWorth = getNetWorth(state);
  const washCap = getLaunderingCapacity(state);
  const coafAlert = state.cash > 45000;

  return (
    <div className="space-y-5">
      {/* Header & Top 4 KPIs */}
      <div className="bg-[#131820] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-emerald-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Contabilidade, Lavagem & Evolução Histórica</span>
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#F4F1EA] mt-0.5">
              Central Financeira do Submundo
            </h2>
          </div>
          <div className="text-xs font-mono-tabular text-[#C8C3B8]">
            Lavagem Automática: <strong className="text-emerald-400">{formatBRL(washCap)}/sem</strong>
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
          <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 sm:p-3.5">
            <div className="text-[11px] text-[#9BA3B0]">Patrimônio Líquido</div>
            <div className="font-mono-tabular text-base sm:text-lg font-bold text-[#F4F1EA] mt-0.5">
              {formatBRL(netWorth)}
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 sm:p-3.5">
            <div className="text-[11px] text-[#9BA3B0]">Caixa de Rua (Vivo)</div>
            <div className="font-mono-tabular text-base sm:text-lg font-bold text-amber-400 mt-0.5">
              {formatBRL(state.cash)}
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 sm:p-3.5">
            <div className="text-[11px] text-[#9BA3B0]">Capital Lavado (+3%/sem)</div>
            <div className="font-mono-tabular text-base sm:text-lg font-bold text-emerald-400 mt-0.5">
              {formatBRL(state.finance.cleanCash)}
            </div>
          </div>
          <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 sm:p-3.5">
            <div className="text-[11px] text-[#9BA3B0]">Offshore & Cripto</div>
            <div className="font-mono-tabular text-base sm:text-lg font-bold text-sky-400 mt-0.5">
              {formatBRL(state.finance.offshoreReserve + state.finance.cryptoBalance)}
            </div>
          </div>
        </div>

        {coafAlert && (
          <div className="bg-amber-500/10 border border-amber-500/35 rounded-lg px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-300">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Excesso de dinheiro vivo em espécie ({formatBRL(state.cash)}) acima de R$ 45.000
              aumenta o Calor semanal. Lave via doleiros, compre fachadas ou empreste na rua.
            </span>
          </div>
        )}
      </div>

      {/* RECHARTS HISTORICAL EVOLUTION CHARTS */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {/* Chart 1: Caixa Total, Capital Lavado & Dinheiro Vivo */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Evolução Semanal do Caixa
            </h3>
            <p className="text-xs text-[#9BA3B0]">
              Histórico de liquidez total, capital lavado e dinheiro vivo em espécie
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={state.weeklyHistory}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="gradTotalCash" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
                  </linearGradient>
                  <linearGradient id="gradCleanCash" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="label"
                  stroke="#9BA3B0"
                  tick={{ fontSize: 11, fill: '#9BA3B0' }}
                />
                <YAxis
                  tickFormatter={formatAxisBRL}
                  stroke="#9BA3B0"
                  tick={{ fontSize: 11, fill: '#9BA3B0' }}
                  width={62}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E131A',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F4F1EA',
                  }}
                  formatter={(value: unknown, name: unknown) => [
                    formatBRL(Number(value) || 0),
                    String(name),
                  ]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="cash"
                  name="Liquidez Total"
                  stroke="#10B981"
                  strokeWidth={2}
                  fill="url(#gradTotalCash)"
                />
                <Area
                  type="monotone"
                  dataKey="cleanCash"
                  name="Capital Lavado"
                  stroke="#38BDF8"
                  strokeWidth={2}
                  fill="url(#gradCleanCash)"
                />
                <Area
                  type="monotone"
                  dataKey="dirtyCash"
                  name="Caixa de Rua"
                  stroke="#F59E0B"
                  strokeWidth={1.8}
                  fill="none"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Evolução de Respeito & Calor (%) */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-3">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Evolução de Respeito & Calor (%)
            </h3>
            <p className="text-xs text-[#9BA3B0]">
              Acompanhamento semanal da moral nas ruas contra a pressão policial
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={state.weeklyHistory}
                margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  dataKey="label"
                  stroke="#9BA3B0"
                  tick={{ fontSize: 11, fill: '#9BA3B0' }}
                />
                <YAxis
                  domain={[0, 100]}
                  stroke="#9BA3B0"
                  tick={{ fontSize: 11, fill: '#9BA3B0' }}
                  width={40}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0E131A',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#F4F1EA',
                  }}
                  formatter={(value: unknown, name: unknown) => [`${Number(value) || 0}%`, String(name)]}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Line
                  type="monotone"
                  dataKey="respect"
                  name="Respeito"
                  stroke="#FBBF24"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#FBBF24' }}
                />
                <Line
                  type="monotone"
                  dataKey="heat"
                  name="Calor Policial"
                  stroke="#F43F5E"
                  strokeWidth={2.5}
                  dot={{ r: 3, fill: '#F43F5E' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Chart 3: Fluxo Semanal (Receita vs Despesas) */}
      <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h3 className="font-display text-lg font-semibold text-[#F4F1EA]">
              Fluxo Operacional Semanal (Receita Bruta vs. Despesas)
            </h3>
            <p className="text-xs text-[#9BA3B0]">
              Inclui territórios, negócios, rendimentos financeiros, folha salarial e juros
            </p>
          </div>
        </div>
        <div className="h-52 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={state.weeklyHistory}
              margin={{ top: 8, right: 12, left: 0, bottom: 0 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="label" stroke="#9BA3B0" tick={{ fontSize: 11, fill: '#9BA3B0' }} />
              <YAxis
                tickFormatter={formatAxisBRL}
                stroke="#9BA3B0"
                tick={{ fontSize: 11, fill: '#9BA3B0' }}
                width={62}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0E131A',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: '8px',
                  fontSize: '12px',
                  color: '#F4F1EA',
                }}
                formatter={(value: unknown, name: unknown) => [
                  formatBRL(Number(value) || 0),
                  String(name),
                ]}
              />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Bar dataKey="revenue" name="Receita Bruta" fill="#10B981" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expenses" name="Despesas & Juros" fill="#F43F5E" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Advanced Financial Instruments Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* 1. Lavagem de Capitais & Movimentação */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
            <ArrowDownUp className="w-4 h-4 text-emerald-400" />
            <span>Lavagem de Dinheiro & Tesouraria</span>
          </div>

          <div className="space-y-2">
            <div className="text-xs text-[#9BA3B0]">
              Lavar Caixa de Rua via Doleiros (taxa de 15% · libera espaço contra COAF):
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[5000, 15000, Math.floor(state.cash * 0.5)].map((amt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={amt < 1000 || state.cash < amt}
                  onClick={() => onLaunderNow(amt)}
                  className="py-2 px-1.5 sm:px-2 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] sm:text-xs font-mono-tabular font-semibold text-emerald-400 cursor-pointer"
                >
                  {idx === 2 ? `50% (${formatBRL(amt)})` : formatBRL(amt)}
                </button>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-white/8 space-y-2">
            <div className="text-xs text-[#9BA3B0]">
              Sacar Capital Limpo para o Caixa de Rua (0% taxa · imediato):
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[5000, 15000, state.finance.cleanCash].map((amt, idx) => (
                <button
                  key={idx}
                  type="button"
                  disabled={amt <= 0 || state.finance.cleanCash < amt}
                  onClick={() => onWithdrawClean(amt)}
                  className="py-2 px-1.5 sm:px-2 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] sm:text-xs font-mono-tabular font-semibold text-amber-300 cursor-pointer"
                >
                  {idx === 2 ? `Tudo (${formatBRL(amt)})` : formatBRL(amt)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* 2. Offshore & Criptoativos */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-5 space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
                <Globe2 className="w-4 h-4 text-sky-400" />
                <span>Conta Offshore (+4%/sem)</span>
              </span>
              <span className="font-mono-tabular text-xs text-sky-400">
                {formatBRL(state.finance.offshoreReserve)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={state.finance.cleanCash < 5000}
                onClick={() => onDepositOffshore(5000)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
              >
                Enviar R$ 5k
              </button>
              <button
                type="button"
                disabled={state.finance.cleanCash < 15000}
                onClick={() => onDepositOffshore(15000)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
              >
                Enviar R$ 15k
              </button>
              <button
                type="button"
                disabled={state.finance.offshoreReserve <= 0}
                onClick={() => onWithdrawOffshore(state.finance.offshoreReserve)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-sky-300 cursor-pointer"
              >
                Repatriar
              </button>
            </div>
          </div>

          <div className="pt-3 border-t border-white/8 space-y-2">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
                <Bitcoin className="w-4 h-4 text-amber-400" />
                <span>Criptoativos (-10% a +22%/sem)</span>
              </span>
              <span className="font-mono-tabular text-xs text-amber-400">
                {formatBRL(state.finance.cryptoBalance)}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={state.cash < 5000}
                onClick={() => onInvestCrypto(5000)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
              >
                Aplicar R$ 5k
              </button>
              <button
                type="button"
                disabled={state.cash < 15000}
                onClick={() => onInvestCrypto(15000)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-[#F4F1EA] cursor-pointer"
              >
                Aplicar R$ 15k
              </button>
              <button
                type="button"
                disabled={state.finance.cryptoBalance <= 0}
                onClick={() => onWithdrawCrypto(state.finance.cryptoBalance)}
                className="py-1.5 px-2 rounded bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-[11px] font-semibold text-emerald-300 cursor-pointer"
              >
                Liquidar P2P
              </button>
            </div>
          </div>
        </div>

        {/* 3. Carteira de Agiotagem (Empréstimos na Rua) */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
              <HandCoins className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Carteira de Empréstimos (18%/sem · 3 sem.)</span>
            </span>
            <span className="font-mono-tabular text-xs text-[#9BA3B0]">
              {state.finance.activeLoans.length}/6 contratos
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={state.cash < 5000 || state.finance.activeLoans.length >= 6}
              onClick={() => onIssueLoan(5000)}
              className="py-2 px-3 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-[#F4F1EA] cursor-pointer"
            >
              Emprestar R$ 5.000
            </button>
            <button
              type="button"
              disabled={state.cash < 15000 || state.finance.activeLoans.length >= 6}
              onClick={() => onIssueLoan(15000)}
              className="py-2 px-3 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-[#F4F1EA] cursor-pointer"
            >
              Emprestar R$ 15.000
            </button>
          </div>

          <div className="space-y-2 max-h-40 overflow-y-auto">
            {state.finance.activeLoans.length === 0 ? (
              <p className="text-xs text-[#9BA3B0]">Nenhum contrato ativo na rua.</p>
            ) : (
              state.finance.activeLoans.map((loan) => (
                <div
                  key={loan.id}
                  className="bg-[#0E131A] border border-white/6 rounded-lg p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-[#F4F1EA]">{loan.borrowerName}</div>
                    <div className="font-mono-tabular text-[11px] text-[#9BA3B0]">
                      {formatBRL(loan.principal)} ·{' '}
                      {loan.defaulted
                        ? 'CALOTE! Cobrar à força'
                        : `${loan.weeksRemaining} sem. restantes`}
                    </div>
                  </div>
                  {loan.defaulted ? (
                    <button
                      type="button"
                      disabled={state.soldiers < 2}
                      onClick={() => onCollectLoan(loan.id)}
                      className="px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-200 font-semibold text-[11px] cursor-pointer"
                    >
                      Cobrar (2 sold.)
                    </button>
                  ) : (
                    <span className="font-mono-tabular text-emerald-400 font-semibold">
                      +{formatBRL(loan.principal * loan.weeklyInterestRate)}/sem
                    </span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* 4. Crédito Clandestino (Empréstimo de Emergência) */}
        <div className="bg-[#131820] border border-white/10 rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-1.5">
            <span className="flex items-center gap-2 text-sm font-semibold text-[#F4F1EA]">
              <CreditCard className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Linha de Crédito Clandestino (10%/sem)</span>
            </span>
            <span className="font-mono-tabular text-xs font-bold text-rose-400">
              Dívida: {formatBRL(state.finance.creditDebt)}
            </span>
          </div>
          <p className="text-xs text-[#9BA3B0]">
            Capte liquidez imediata para financiar invasões ou compra de armas pesadas. Quite o
            quanto antes para evitar juros compostos.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={state.finance.creditDebt + 20000 > 120000}
              onClick={() => onTakeCredit(20000)}
              className="py-2 px-3 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-amber-300 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Banknote className="w-3.5 h-3.5" />
              <span>Tomar +R$ 20k</span>
            </button>
            <button
              type="button"
              disabled={state.finance.creditDebt + 45000 > 120000}
              onClick={() => onTakeCredit(45000)}
              className="py-2 px-3 rounded-lg bg-[#0E131A] hover:bg-[#19222E] disabled:opacity-40 border border-white/10 text-xs font-semibold text-amber-300 cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Building className="w-3.5 h-3.5" />
              <span>Tomar +R$ 45k</span>
            </button>
          </div>

          {state.finance.creditDebt > 0 && (
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                disabled={state.cash < 5000}
                onClick={() => onRepayCredit(5000)}
                className="py-2 px-3 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 border border-emerald-500/40 text-xs font-semibold text-emerald-300 cursor-pointer"
              >
                Pagar R$ 5.000
              </button>
              <button
                type="button"
                disabled={state.cash <= 0}
                onClick={() => onRepayCredit(state.finance.creditDebt)}
                className="py-2 px-3 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 disabled:opacity-40 border border-emerald-500/40 text-xs font-semibold text-emerald-200 cursor-pointer"
              >
                Quitar Tudo
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
