import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { WeeklySnapshot } from '../types/game';
import { formatBRL } from '../utils/gameEngine';

interface GameOverChartProps {
  history: WeeklySnapshot[];
}

export const GameOverChart: React.FC<GameOverChartProps> = ({ history }) => {
  if (!history || history.length < 2) {
    return (
      <div className="h-32 flex items-center justify-center text-xs text-[#9BA3B0] bg-[#0E131A] border border-white/6 rounded-lg">
        Campanha curta demais para traçar linha do tempo financeira.
      </div>
    );
  }

  return (
    <div className="bg-[#0E131A] border border-white/8 rounded-lg p-3 space-y-2">
      <div className="flex items-center justify-between text-[11px] text-[#9BA3B0]">
        <span className="font-semibold text-[#F4F1EA]">Linha do Tempo da Campanha</span>
        <span className="font-mono-tabular">Caixa Total × Calor (%)</span>
      </div>
      <div className="h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={history} margin={{ top: 6, right: 6, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="goCashGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10B981" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#10B981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
            <XAxis
              dataKey="label"
              tick={{ fill: '#9BA3B0', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              yAxisId="left"
              tick={{ fill: '#9BA3B0', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              width={48}
              tickFormatter={(v: number) =>
                Math.abs(v) >= 1_000_000
                  ? `${(v / 1_000_000).toFixed(1)}M`
                  : `${Math.round(v / 1000)}k`
              }
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              hide
            />
            <Tooltip
              contentStyle={{
                backgroundColor: '#131820',
                border: '1px solid rgba(255,255,255,0.12)',
                borderRadius: '8px',
                fontSize: '11px',
                color: '#F4F1EA',
              }}
              formatter={(value: unknown, name: unknown) => {
                const num = typeof value === 'number' ? value : Number(value) || 0;
                const label = String(name);
                if (label === 'cash') return [formatBRL(num), 'Patrimônio Líq./Caixa'];
                if (label === 'heat') return [`${num}%`, 'Calor'];
                return [num, label];
              }}
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="cash"
              stroke="#10B981"
              strokeWidth={2}
              fill="url(#goCashGrad)"
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="heat"
              stroke="#F43F5E"
              strokeWidth={1.5}
              fill="none"
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};

export default GameOverChart;
