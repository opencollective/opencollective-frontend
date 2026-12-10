import React from 'react';
import { gql, useQuery } from '@apollo/client';
import dayjs from 'dayjs';
import { groupBy, orderBy, sumBy } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { integer } from '../../../../../lib/filters/schemas';
import type {
  Currency,
  HostContributionsReportListQuery,
  HostContributionsReportListQueryVariables,
} from '../../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../../lib/hooks/useQueryFilter';

import FormattedMoneyAmount from '../../../../FormattedMoneyAmount';
import Loading from '../../../../Loading';
import MessageBoxGraphqlError from '../../../../MessageBoxGraphqlError';
import { DataTable } from '../../../../table/DataTable';
import type { ColumnDef } from '../../../../table/tableFeatures';
import Tabs from '../../../../Tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../../ui/Tooltip';
import DashboardHeader from '../../../DashboardHeader';
import { Pagination } from '../../../filters/Pagination';
import type { DashboardSectionProps } from '../../../types';
import { CurrentPeriodBadge } from '../../reports/CurrentPeriodBadge';
import { renderReportPeriodLabel, serializeReportSlug } from '../../reports/ReportPeriodSelector';

const schema = z.object({
  timeUnit: z.enum(['MONTH', 'QUARTER', 'YEAR']).default('MONTH'),
  limit: integer.default(10),
  offset: integer.default(0),
});

// One row per period, computed from the report nodes
type ReportListRow = {
  period: Parameters<typeof serializeReportSlug>[0];
  managedContributionsCount: number;
  operationalContributionsCount: number;
  managedContributionsTotal: { currency: Currency; valueInCents: number };
  operationalContributionsTotal: { currency: Currency; valueInCents: number };
};

const getColumns = (intl: IntlShape): ColumnDef<ReportListRow>[] => [
  {
    accessorKey: 'period',
    header: intl.formatMessage({ id: 'Period', defaultMessage: 'Period' }),
    cell: ({ cell }) => {
      const period = cell.getValue() as ReportListRow['period'];
      return (
        <span className="flex items-center gap-2 font-medium">
          {renderReportPeriodLabel(period)}
          <CurrentPeriodBadge variables={period} />
        </span>
      );
    },
  },
  {
    accessorKey: 'managedContributionsTotal',
    meta: { className: 'w-44 text-right' },
    header: intl.formatMessage({ defaultMessage: 'Managed contributions', id: 'QpkT+/' }),
    cell: ({ cell, row }) => {
      const amount = cell.getValue() as ReportListRow['managedContributionsTotal'];
      const count = row.original.managedContributionsCount;
      return (
        <div className="inline-flex items-center gap-1 font-normal text-muted-foreground">
          <FormattedMoneyAmount amount={amount.valueInCents} currency={amount.currency} showCurrencyCode={false} />
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <div className="text-xs text-slate-400">({count})</div>
            </TooltipTrigger>
            <TooltipContent>
              <FormattedMessage
                defaultMessage="{n, plural, one {1 contribution} other {{n} contributions}}"
                id="tZEZGT"
                values={{ n: count }}
              />
            </TooltipContent>
          </Tooltip>
        </div>
      );
    },
  },
  {
    accessorKey: 'operationalContributionsTotal',
    meta: { className: 'w-44 text-right' },
    header: intl.formatMessage({ defaultMessage: 'Operational contributions', id: 'lDrehw' }),
    cell: ({ cell, row }) => {
      const amount = cell.getValue() as ReportListRow['operationalContributionsTotal'];
      const count = row.original.operationalContributionsCount;
      return (
        <div className="inline-flex items-center gap-1 font-normal text-muted-foreground">
          <FormattedMoneyAmount amount={amount.valueInCents} currency={amount.currency} showCurrencyCode={false} />
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <div className="text-xs text-slate-400">({count})</div>
            </TooltipTrigger>
            <TooltipContent>
              <FormattedMessage
                defaultMessage="{n, plural, one {1 contribution} other {{n} contributions}}"
                id="tZEZGT"
                values={{ n: count }}
              />
            </TooltipContent>
          </Tooltip>
        </div>
      );
    },
  },
];

export function HostContributionsReportList(props: DashboardSectionProps) {
  const queryFilter = useQueryFilter({
    filters: {},
    schema,
  });

  const query = useQuery<HostContributionsReportListQuery, HostContributionsReportListQueryVariables>(
    gql`
      query HostContributionsReportList(
        $accountSlug: String!
        $timeUnit: TimeUnit
        $dateFrom: DateTime
        $dateTo: DateTime
      ) {
        host(slug: $accountSlug) {
          hostContributionsReport(timeUnit: $timeUnit, dateFrom: $dateFrom, dateTo: $dateTo) {
            timeUnit
            dateFrom
            dateTo
            nodes {
              date
              isHost
              amount {
                currency
                valueInCents
              }
              count
            }
          }
        }
      }
    `,
    {
      variables: {
        accountSlug: props.accountSlug,
        ...queryFilter.variables,
      },
    },
  );

  const { error, loading } = query;

  const intl = useIntl();
  const tabs = React.useMemo(
    () => [
      { id: 'MONTH', label: intl.formatMessage({ id: 'Frequency.Monthly', defaultMessage: 'Monthly' }) },
      { id: 'QUARTER', label: intl.formatMessage({ id: 'quarter', defaultMessage: 'Quarterly' }) },
      { id: 'YEAR', label: intl.formatMessage({ id: 'Frequency.Yearly', defaultMessage: 'Yearly' }) },
    ],
    [intl],
  );

  const onChangeTab = React.useCallback(
    (id: string) => {
      // The tab IDs are the time units
      queryFilter.setFilters({ timeUnit: id as z.infer<typeof schema>['timeUnit'], offset: 0 });
    },
    [queryFilter],
  );

  const listData = React.useMemo(() => {
    if (!query.data?.host?.hostContributionsReport?.nodes) {
      return [];
    }

    const timeUnit = query.data?.host?.hostContributionsReport?.timeUnit;

    const result: ReportListRow[] = [];
    const byDate = groupBy(query.data?.host?.hostContributionsReport?.nodes, 'date');
    Object.entries(byDate).forEach(([date, values]) => {
      const managedValueInCents = sumBy(
        values.filter(v => !v.isHost),
        'amount.valueInCents',
      );
      const managedContributionsCount = sumBy(
        values.filter(v => !v.isHost),
        'count',
      );
      const operationalValueInCents = sumBy(
        values.filter(v => v.isHost),
        'amount.valueInCents',
      );
      const operationalContributionsCount = sumBy(
        values.filter(v => v.isHost),
        'count',
      );
      result.push({
        period: {
          dateFrom: dayjs
            .utc(date)
            .startOf(timeUnit as any)
            .toISOString(),
          dateTo: dayjs
            .utc(date)
            .endOf(timeUnit as any)
            .toISOString(),
          timeUnit: timeUnit as ReportListRow['period']['timeUnit'], // The report uses the requested time unit
        },
        managedContributionsCount,
        operationalContributionsCount,
        managedContributionsTotal: {
          currency: values[0]!.amount.currency!,
          valueInCents: managedValueInCents,
        },
        operationalContributionsTotal: {
          currency: values[0]!.amount.currency!,
          valueInCents: operationalValueInCents,
        },
      });
    });

    return orderBy(result, 'period.dateFrom', 'desc');
  }, [query.data?.host?.hostContributionsReport?.nodes, query.data?.host?.hostContributionsReport?.timeUnit]);

  const columns = getColumns(intl);
  const { limit, offset } = queryFilter.values;

  return (
    <React.Fragment>
      <div className="flex flex-col gap-4">
        <DashboardHeader
          title={<FormattedMessage defaultMessage="Contribution Reports" id="GjWVzo" />}
          titleRoute={`/dashboard/${props.accountSlug}/reports/contributions`}
        />

        <div className="space-y-6">
          <Tabs selectedId={queryFilter.values.timeUnit} onChange={onChangeTab} tabs={tabs} />
          {loading ? (
            <Loading />
          ) : error ? (
            <MessageBoxGraphqlError error={error} />
          ) : (
            <React.Fragment>
              <div className="space-y-10 overflow-hidden pb-4">
                <DataTable<ReportListRow>
                  innerClassName="table-fixed"
                  columns={columns}
                  loading={loading}
                  mobileTableView
                  nbPlaceholders={queryFilter.values.limit}
                  data={listData.slice(offset, offset + limit)}
                  onClickRow={row => {
                    queryFilter.resetFilters(
                      {},
                      `/dashboard/${props.accountSlug}/reports/contributions/${serializeReportSlug(row.original.period)}`,
                    );
                  }}
                />
              </div>
              <Pagination queryFilter={queryFilter} total={query.data?.host?.hostContributionsReport?.nodes?.length} />
            </React.Fragment>
          )}
        </div>
      </div>
    </React.Fragment>
  );
}
