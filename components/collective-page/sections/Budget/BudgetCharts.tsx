import React from 'react';
import dayjs from 'dayjs';
import { useIntl } from 'react-intl';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, XAxis, YAxis } from 'recharts';

import { formatAmountForLegend } from '../../../../lib/charts';

import type { ChartConfig } from '../../../ui/Chart';
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent } from '../../../ui/Chart';

import { COLORS } from './common';

type Series = { name: string; data: { x: string; y: number }[] }[];

const formatBudgetDate = (value: string, timeUnit: string | undefined) => {
  if (timeUnit === 'YEAR') {
    return String(dayjs(value).utc().year());
  } else if (timeUnit === 'MONTH') {
    return dayjs(value).utc().format('MMM-YYYY');
  } else {
    return dayjs(value).utc().format('DD-MMM-YYYY');
  }
};

const getColor = (index: number) => COLORS[index % COLORS.length];

/**
 * Stacked bars or areas for a list of aligned time series (see `alignSeries`).
 */
export const BudgetTimeChart = ({
  type,
  series,
  currency,
  timeUnit,
}: {
  type: 'area' | 'bar';
  series: Series;
  currency: string;
  timeUnit?: string;
}) => {
  const intl = useIntl();
  // Series names are free text (tags), so we key them by index
  const config = React.useMemo<ChartConfig>(
    () => Object.fromEntries(series.map((s, i) => [`s${i}`, { label: s.name, color: getColor(i) }])),
    [series],
  );
  const data = React.useMemo(() => {
    const rows = new Map<string, Record<string, string | number>>();
    series.forEach((s, i) => {
      s.data.forEach(({ x, y }) => {
        const row = rows.get(x) || { x };
        row[`s${i}`] = y;
        rows.set(x, row);
      });
    });
    return Array.from(rows.values()).sort((a, b) => +new Date(a.x) - +new Date(b.x));
  }, [series]);

  const ChartComponent = type === 'bar' ? BarChart : AreaChart;
  return (
    <ChartContainer config={config} className="aspect-auto h-[300px] w-full">
      <ChartComponent data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <CartesianGrid vertical horizontal={false} />
        <XAxis
          dataKey="x"
          tickLine={false}
          tickMargin={8}
          minTickGap={8}
          // Years are short, show them all
          interval={timeUnit === 'YEAR' ? 0 : 'equidistantPreserveStart'}
          tickFormatter={value => formatBudgetDate(value, timeUnit)}
        />
        <YAxis
          width="auto"
          tickCount={6}
          tickLine={false}
          axisLine={false}
          tickFormatter={value => formatAmountForLegend(value, currency, intl.locale)}
        />
        <ChartTooltip
          content={({ active, payload, label }) => (
            <ChartTooltipContent
              active={active}
              label={label}
              payload={payload?.filter(item => item.value).reverse()}
              labelFormatter={() => formatBudgetDate(label as string, timeUnit)}
              formatter={(value, name, item) => (
                <BudgetTooltipItem
                  color={item.color}
                  label={name ? config[name]?.label : undefined}
                  value={formatAmountForLegend(value, currency, intl.locale, false)}
                />
              )}
            />
          )}
        />
        <ChartLegend content={<ChartLegendContent className="justify-start text-sm" />} />
        {Object.keys(config).map(key =>
          type === 'bar' ? (
            <Bar key={key} dataKey={key} name={key} stackId="a" fill={`var(--color-${key})`} />
          ) : (
            <Area
              key={key}
              dataKey={key}
              name={key}
              type="linear"
              stroke={`var(--color-${key})`}
              strokeWidth={1.5}
              fill={`var(--color-${key})`}
              fillOpacity={0.25}
            />
          ),
        )}
      </ChartComponent>
    </ChartContainer>
  );
};

/**
 * Distribution of a total between labels (tiers, tags).
 */
export const BudgetPieChart = ({
  items = [],
  currency,
}: {
  /** Undefined while the data is missing, e.g. when the query failed */
  items?: { label: string; value?: number | null }[];
  currency: string;
}) => {
  const intl = useIntl();
  const config = React.useMemo<ChartConfig>(
    () => Object.fromEntries(items.map((item, i) => [`s${i}`, { label: item.label, color: getColor(i) }])),
    [items],
  );
  const data = React.useMemo(
    () => items.map((item, i) => ({ key: `s${i}`, value: item.value, fill: `var(--color-s${i})` })),
    [items],
  );

  return (
    <ChartContainer config={config} className="aspect-auto h-[300px] w-full text-sm">
      <PieChart>
        <ChartTooltip
          content={({ active, payload }) => (
            <ChartTooltipContent
              active={active}
              payload={payload}
              hideLabel
              formatter={(value, name, item) => (
                <BudgetTooltipItem
                  color={item.payload?.fill as string}
                  label={config[item.payload?.key as string]?.label}
                  value={formatAmountForLegend(value, currency, intl.locale, false)}
                />
              )}
            />
          )}
        />
        <ChartLegend
          layout="vertical"
          align="left"
          verticalAlign="top"
          content={<ChartLegendContent nameKey="key" className="flex-col items-start text-sm" />}
        />
        <Pie
          data={data}
          dataKey="value"
          nameKey="key"
          startAngle={90}
          endAngle={-270}
          stroke="var(--background)"
          strokeWidth={1}
          isAnimationActive={false}
          label={({ percent, cx, cy, midAngle, outerRadius }) => {
            // Always given by recharts for the labels of a pie
            if (percent === undefined || midAngle === undefined) {
              return null;
            }
            if (percent < 0.04) {
              return null;
            }
            // Inside the slice, like the previous charts
            const radius = outerRadius * 0.7;
            const angle = (-midAngle * Math.PI) / 180;
            return (
              <text
                x={cx + radius * Math.cos(angle)}
                y={cy + radius * Math.sin(angle)}
                textAnchor="middle"
                dominantBaseline="central"
                className="fill-slate-900 text-xs font-medium"
              >
                {intl.formatNumber(percent, { style: 'percent', maximumFractionDigits: 1 })}
              </text>
            );
          }}
          labelLine={false}
        >
          {data.map(entry => (
            <Cell key={entry.key} fill={entry.fill} />
          ))}
        </Pie>
      </PieChart>
    </ChartContainer>
  );
};

const BudgetTooltipItem = ({ color, label, value }: { color?: string; label: React.ReactNode; value: string }) => (
  <div className="flex w-full items-center gap-2">
    <div className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: color }} />
    <span className="flex-1 text-muted-foreground">{label}</span>
    <span className="font-medium text-foreground tabular-nums">{value}</span>
  </div>
);
