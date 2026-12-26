import React, { useCallback, useMemo } from 'react';
import { useQuery } from '@apollo/client';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import dayjs from '../../../../lib/dayjs';
import { integer } from '../../../../lib/filters/schemas';
import type { AccountReportsQuery, AccountReportsQueryVariables } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';

import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DataTable } from '../../../table/DataTable';
import type { ColumnDef } from '../../../table/tableFeatures';
import Tabs from '../../../Tabs';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { Pagination } from '../../filters/Pagination';
import type { DashboardSectionProps } from '../../types';

import { CurrentPeriodBadge } from './CurrentPeriodBadge';
import { reportQuery } from './queries';
import { renderReportPeriodLabel, serializeReportSlug, type variablesSchema } from './ReportPeriodSelector';

const schema = z.object({
  timeUnit: z.enum(['MONTH', 'QUARTER', 'YEAR']).default('MONTH'),
  limit: integer.default(10),
  offset: integer.default(0),
});

type ReportNode = NonNullable<
  NonNullable<NonNullable<AccountReportsQuery['account']>['transactionReports']>['nodes']
>[number];

type Row = {
  period: z.infer<typeof variablesSchema>;
  totalChange: ReportNode['totalChange'];
};

const getColumns = (intl: IntlShape): ColumnDef<Row>[] => [
  {
    accessorKey: 'period',
    header: intl.formatMessage({ id: 'Period', defaultMessage: 'Period' }),
    cell: ({ cell }) => {
      const period = cell.getValue() as Row['period'];
      return (
        <span className="flex items-center gap-2 font-medium">
          {renderReportPeriodLabel(period)}
          <CurrentPeriodBadge variables={period} />
        </span>
      );
    },
  },
  {
    accessorKey: 'totalChange',
    meta: { className: 'w-44 text-right' },
    header: intl.formatMessage({ defaultMessage: 'Net change', id: 'StHpyn' }),
    cell: ({ cell }) => {
      const amount = cell.getValue() as Row['totalChange'];
      return (
        <div className="font-normal text-muted-foreground">
          {amount.valueInCents! > 0 && '+'}
          <FormattedMoneyAmount amount={amount.valueInCents} currency={amount.currency} showCurrencyCode={false} />
        </div>
      );
    },
  },
];

const AccountTransactionReportList = ({ accountSlug }: DashboardSectionProps) => {
  const { account } = React.useContext(DashboardContext);
  const intl = useIntl();
  // Without `toVariables`, the filter values are used as query variables
  const queryFilter = useQueryFilter<typeof schema, AccountReportsQueryVariables>({
    filters: {},
    schema,
  });

  const { loading, error, data } = useQuery<AccountReportsQuery, AccountReportsQueryVariables>(reportQuery, {
    variables: {
      accountSlug,
      ...queryFilter.variables,
      includeGroups: false,
    },

    fetchPolicy: 'cache-first',
  });
  const columns = getColumns(intl);
  const { limit, offset } = queryFilter.values;

  const tabs = useMemo(
    () => [
      { id: 'MONTH' as const, label: intl.formatMessage({ id: 'Frequency.Monthly', defaultMessage: 'Monthly' }) },
      { id: 'QUARTER' as const, label: intl.formatMessage({ id: 'quarter', defaultMessage: 'Quarterly' }) },
      { id: 'YEAR' as const, label: intl.formatMessage({ id: 'Frequency.Yearly', defaultMessage: 'Yearly' }) },
    ],
    [intl],
  );

  const onChange = useCallback(
    // The tab ids are the `timeUnit` values
    (id: z.infer<typeof schema>['timeUnit']) => {
      queryFilter.setFilters({ timeUnit: id, offset: 0 });
    },
    [queryFilter],
  );

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage id="TransactionReports" defaultMessage="Transaction Reports" />}
        actions={<div className="flex items-center gap-2"></div>}
      />

      <Tabs selectedId={queryFilter.values.timeUnit} onChange={onChange} tabs={tabs} />

      <div>
        <div>
          {error ? (
            <MessageBoxGraphqlError error={error} />
          ) : (
            <DataTable
              innerClassName="table-fixed"
              columns={columns}
              loading={loading}
              mobileTableView
              nbPlaceholders={queryFilter.values.limit}
              onClickRow={row => {
                queryFilter.resetFilters(
                  {},
                  `/dashboard/${account.slug}/reports/transactions/${serializeReportSlug(row.original.period)}`,
                );
              }}
              data={
                data?.account?.transactionReports?.nodes!.slice(offset, offset + limit).map(n => {
                  // The API returns the requested unit, which the filter schema limits to these
                  const timeUnit = data!.account!.transactionReports!.timeUnit as Row['period']['timeUnit'];
                  // dayjs types only list the lowercase unit names, it accepts any case
                  const unit = timeUnit as string as 'month' | 'quarter' | 'year';
                  const period = {
                    dateFrom: dayjs.utc(n.date).startOf(unit).toISOString(),
                    dateTo: dayjs.utc(n.date).endOf(unit).toISOString(),
                    timeUnit,
                  };

                  return {
                    period,
                    totalChange: n.totalChange,
                  };
                }) || []
              }
            />
          )}
        </div>
      </div>
      <Pagination queryFilter={queryFilter} total={data?.account?.transactionReports?.nodes!.length} />
    </div>
  );
};

export default AccountTransactionReportList;
