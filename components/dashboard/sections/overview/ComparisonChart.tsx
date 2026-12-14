import React from 'react';
import { ErrorBoundary } from '@sentry/nextjs';
import { isNil } from 'lodash-es';
import { useIntl } from 'react-intl';
import { Area, AreaChart, XAxis, YAxis } from 'recharts';

import { formatAmountForLegend, formatDateLabel, formatSeriesData, setDatesIfMissing } from '../../../../lib/charts';
import type { Currency, TimeSeriesAmount } from '../../../../lib/graphql/types/v2/graphql';

import MessageBox from '../../../MessageBox';
import type { ChartConfig } from '../../../ui/Chart';
import { ChartContainer, ChartTooltip, ChartTooltipContent } from '../../../ui/Chart';

const DEFAULT_COLOR = { light: '#1d4ed8', dark: '#3b82f6' };
const COMPARISON_COLOR = { light: '#cbd5e1', dark: '#475569' };

interface ComparisonChartProps {
  current: TimeSeriesAmount;
  comparison?: TimeSeriesAmount;
  currency?: Currency | null;
  expanded?: boolean;
  isPeriod?: boolean;
  color?: string;
}

function Chart({ current, comparison, expanded, currency, color }: ComparisonChartProps) {
  const intl = useIntl();
  const gradientId = React.useId().replace(/:/g, '');

  // When using the "All time" option, the API does not return a dateFrom value, instead we pick the lowest returned date to start the time series.
  // This is a temporary solution until the API returns the dateFrom value.
  const currentWithDates = React.useMemo(() => setDatesIfMissing(current), [current]);
  const timeUnit = current.timeUnit;
  const showDates = expanded && ['YEAR', 'MONTH'].includes(timeUnit);

  // One row per index in the period, with the matching value of each series
  const data = React.useMemo(() => {
    const rows: { index: number; current?: number; comparison?: number }[] = [];
    formatSeriesData(currentWithDates).forEach(({ x, y }) => (rows[x] = { index: x, current: y }));
    if (comparison) {
      formatSeriesData(comparison).forEach(({ x, y }) => (rows[x] = { ...rows[x], index: x, comparison: y }));
    }
    return rows.filter(Boolean);
  }, [currentWithDates, comparison]);

  const config = React.useMemo(
    (): ChartConfig => ({
      current: color ? { color } : { theme: DEFAULT_COLOR },
      comparison: { theme: COMPARISON_COLOR },
    }),
    [color],
  );

  const formatValue = (value: number | null | undefined) =>
    isNil(value)
      ? intl.formatMessage({ defaultMessage: 'No data', id: 'UG5qoS' })
      : !currency
        ? value.toLocaleString(intl.locale)
        : formatAmountForLegend(value, currency, intl.locale);

  const series = comparison ? (['comparison', 'current'] as const) : (['current'] as const);
  return (
    <ChartContainer config={config} className="aspect-auto h-full w-full">
      <AreaChart
        data={data}
        margin={expanded ? { top: 4, right: 10, bottom: 0, left: 0 } : { top: 4, right: 2, bottom: 2, left: 2 }}
      >
        <defs>
          {series.map(key => (
            <linearGradient key={key} id={`${gradientId}-${key}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor={`var(--color-${key})`} stopOpacity={0.45} />
              <stop offset="95%" stopColor={`var(--color-${key})`} stopOpacity={0.05} />
            </linearGradient>
          ))}
        </defs>
        <XAxis
          dataKey="index"
          hide={!showDates}
          tickLine={false}
          tickMargin={8}
          minTickGap={16}
          interval="equidistantPreserveStart"
          // `timeUnit` is always a supported unit, so a label is always returned
          tickFormatter={index => formatDateLabel({ startDate: currentWithDates.dateFrom, index, timeUnit })!}
        />
        <YAxis
          hide={!expanded}
          domain={[0, 'auto']}
          width="auto"
          tickLine={false}
          axisLine={false}
          tickFormatter={formatValue}
        />
        <ChartTooltip
          cursor={expanded}
          content={({ active, payload }) => (
            <ChartTooltipContent
              active={active}
              payload={payload ? [...payload].reverse() : payload}
              hideLabel
              formatter={(value, name, item) => (
                <div className="flex w-full items-center gap-2">
                  <div className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  <span className="flex-1 text-muted-foreground">
                    {formatDateLabel({
                      startDate: name === 'comparison' ? comparison!.dateFrom : currentWithDates.dateFrom,
                      index: item.payload.index as number,
                      timeUnit,
                    })}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">
                    {formatValue(value as number) /* both series are numeric */}
                  </span>
                </div>
              )}
            />
          )}
        />
        {series.map(key => (
          <Area
            key={key}
            dataKey={key}
            name={key}
            type="monotone"
            stroke={`var(--color-${key})`}
            strokeWidth={2}
            fill={`url(#${gradientId}-${key})`}
            activeDot={expanded ? { r: 4, strokeWidth: 2 } : false}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    </ChartContainer>
  );
}

export default function ComparisonChart(props: ComparisonChartProps) {
  return (
    <ErrorBoundary
      fallback={({ error }) => (
        <MessageBox type="error" withIcon>
          {/* Sentry types this as unknown, render errors are `Error` instances */}
          {(error as Error)['message']}
        </MessageBox>
      )}
    >
      <Chart {...props} />
    </ErrorBoundary>
  );
}
