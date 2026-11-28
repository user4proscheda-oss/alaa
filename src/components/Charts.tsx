import React, { useState } from 'react';
import { formatCurrency, formatShortMonth, getDaysInMonth } from '../lib/format';
import type { CurrencyCode, Transaction } from '../types/finance';

export interface MonthlyCashflowPoint {
  month: string;
  income: number;
  expense: number;
}

interface CashflowBarChartProps {
  data: MonthlyCashflowPoint[];
  currency: CurrencyCode;
  selectedMonth: string;
  onSelectMonth?: (month: string) => void;
}

export const CashflowBarChart: React.FC<CashflowBarChartProps> = ({
  data,
  currency,
  selectedMonth,
  onSelectMonth,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const maxValue = Math.max(
    100,
    ...data.flatMap((d) => [d.income, d.expense])
  );
  const niceMax = Math.ceil(maxValue / 500) * 500;

  const width = 620;
  const height = 240;
  const padLeft = 58;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const groupWidth = plotW / Math.max(1, data.length);
  const barWidth = Math.min(22, groupWidth * 0.28);
  const barGap = 4;

  const gridTicks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="6-month income versus expense cashflow chart"
      >
        {gridTicks.map((t) => {
          const y = padTop + plotH * (1 - t);
          const val = niceMax * t;
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {formatCurrency(val, currency, true)}
              </text>
            </g>
          );
        })}

        {data.map((d, idx) => {
          const cx = padLeft + groupWidth * idx + groupWidth / 2;
          const incomeH = (d.income / niceMax) * plotH;
          const expenseH = (d.expense / niceMax) * plotH;
          const isSelected = d.month === selectedMonth;
          const isHovered = hoveredIdx === idx;

          return (
            <g
              key={d.month}
              className="cursor-pointer"
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelectMonth?.(d.month)}
            >
              <rect
                x={padLeft + groupWidth * idx + 4}
                y={padTop}
                width={groupWidth - 8}
                height={plotH}
                rx={6}
                fill={isSelected ? '#F1F5F9' : isHovered ? '#F8FAFC' : 'transparent'}
              />

              {/* Income Bar */}
              <rect
                x={cx - barWidth - barGap / 2}
                y={padTop + plotH - incomeH}
                width={barWidth}
                height={Math.max(2, incomeH)}
                rx={3}
                fill="#0F766E"
                opacity={isHovered || isSelected ? 1 : 0.88}
              />

              {/* Expense Bar */}
              <rect
                x={cx + barGap / 2}
                y={padTop + plotH - expenseH}
                width={barWidth}
                height={Math.max(2, expenseH)}
                rx={3}
                fill="#475569"
                opacity={isHovered || isSelected ? 1 : 0.85}
              />

              <text
                x={cx}
                y={height - 10}
                textAnchor="middle"
                className={`text-[11px] ${
                  isSelected ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                }`}
              >
                {formatShortMonth(d.month)}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs flex flex-wrap items-center justify-between gap-4">
          <span className="font-medium">{formatShortMonth(data[hoveredIdx].month)}</span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span className="text-emerald-300">
              In: {formatCurrency(data[hoveredIdx].income, currency)}
            </span>
            <span className="text-slate-300">
              Out: {formatCurrency(data[hoveredIdx].expense, currency)}
            </span>
            <span
              className={
                data[hoveredIdx].income - data[hoveredIdx].expense >= 0
                  ? 'text-emerald-300 font-semibold'
                  : 'text-red-300 font-semibold'
              }
            >
              Net:{' '}
              {formatCurrency(
                data[hoveredIdx].income - data[hoveredIdx].expense,
                currency
              )}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

interface SpendingPaceChartProps {
  month: string;
  transactions: Transaction[];
  totalBudget: number;
  currency: CurrencyCode;
}

export const SpendingPaceChart: React.FC<SpendingPaceChartProps> = ({
  month,
  transactions,
  totalBudget,
  currency,
}) => {
  const daysCount = getDaysInMonth(month);
  const dailySpend = new Array<number>(daysCount).fill(0);

  for (const tx of transactions) {
    if (tx.month === month && tx.type === 'expense') {
      const dayNum = Number(tx.date.slice(8, 10));
      if (dayNum >= 1 && dayNum <= daysCount) {
        dailySpend[dayNum - 1] += tx.amount;
      }
    }
  }

  const cumulative: number[] = [];
  let running = 0;
  for (let i = 0; i < daysCount; i++) {
    running += dailySpend[i];
    cumulative.push(running);
  }

  const maxY = Math.max(100, totalBudget * 1.1, running * 1.1);
  const width = 620;
  const height = 240;
  const padLeft = 58;
  const padRight = 16;
  const padTop = 16;
  const padBottom = 34;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = cumulative
    .map((val, i) => {
      const x = padLeft + (i / Math.max(1, daysCount - 1)) * plotW;
      const y = padTop + plotH - (val / maxY) * plotH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  const areaPoints = `${padLeft},${padTop + plotH} ${points} ${padLeft + plotW},${padTop + plotH}`;
  const budgetEndY = padTop + plotH - (totalBudget / maxY) * plotH;
  const isOver = totalBudget > 0 && running > totalBudget;

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto select-none"
        role="img"
        aria-label="Cumulative daily spending versus monthly budget pace"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padTop + plotH * (1 - t);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#E2E8F0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono"
              >
                {formatCurrency(maxY * t, currency, true)}
              </text>
            </g>
          );
        })}

        {/* Linear Budget Target Pace Line */}
        {totalBudget > 0 && (
          <line
            x1={padLeft}
            y1={padTop + plotH}
            x2={width - padRight}
            y2={budgetEndY}
            stroke="#94A3B8"
            strokeWidth="1.5"
            strokeDasharray="5 4"
          />
        )}

        {/* Cumulative Spend Area + Line */}
        <polygon
          points={areaPoints}
          fill={isOver ? '#DC2626' : '#0F766E'}
          opacity="0.08"
        />
        <polyline
          fill="none"
          stroke={isOver ? '#DC2626' : '#0F766E'}
          strokeWidth="2.5"
          strokeLinejoin="round"
          points={points}
        />

        {[1, 8, 15, 22, daysCount].map((d) => {
          const x = padLeft + ((d - 1) / Math.max(1, daysCount - 1)) * plotW;
          return (
            <text
              key={d}
              x={x}
              y={height - 10}
              textAnchor="middle"
              className="fill-slate-500 text-[11px] font-mono"
            >
              Day {d}
            </text>
          );
        })}
      </svg>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <span
              className="w-3 h-0.5 inline-block"
              style={{ backgroundColor: isOver ? '#DC2626' : '#0F766E' }}
            />
            Actual cumulative spend
          </span>
          {totalBudget > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-slate-400 inline-block" />
              Linear budget pace ({formatCurrency(totalBudget, currency)})
            </span>
          )}
        </div>
        <span className="font-mono tabular-nums font-medium text-slate-900">
          Total: {formatCurrency(running, currency)}
        </span>
      </div>
    </div>
  );
};
