import React, { useContext, useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { get, omit } from 'lodash-es';
import { useRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { defineMessage, FormattedMessage, FormattedTime, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../../lib/filters/filter-types';
import type {
  Account,
  AccountHoverCardFieldsFragment,
  Expense,
  Host,
  PaidDisbursementsMetadataQuery,
  PaidDisbursementsMetadataQueryVariables,
  PaidDisbursementsQuery,
  PaidDisbursementsQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { ExpenseStatusFilter, ExpenseType } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import formatCollectiveType from '../../../../lib/i18n/collective-type';
import { i18nExpenseType } from '../../../../lib/i18n/expense';
import i18nPayoutMethodType from '../../../../lib/i18n/payout-method-type';
import { isFeatureEnabled } from '@/lib/allowed-features';
import { limit } from '@/lib/filters/schemas';
import { useDrawer } from '@/lib/hooks/useDrawer';

import { ExpenseAccountingCategoryPill } from '@/components/expenses/ExpenseAccountingCategoryPill';

import Avatar from '../../../Avatar';
import DateTime from '../../../DateTime';
import ExpenseDrawer from '../../../expenses/ExpenseDrawer';
import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import LinkCollective from '../../../LinkCollective';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { actionsColumn, DataTable } from '../../../table/DataTable';
import type { ColumnDef } from '../../../table/tableFeatures';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { Filterbar } from '../../filters/Filterbar';
import { HostContextFilter, hostContextFilter } from '../../filters/HostContextFilter';
import { hostedAccountFilter } from '../../filters/HostedAccountFilter';
import { Pagination } from '../../filters/Pagination';
import { buildSortFilter } from '../../filters/SortFilter';
import type { DashboardSectionProps } from '../../types';
import { makePushSubpath } from '../../utils';

import { useExpenseActions } from './actions';
import type { FilterMeta as CommonFilterMeta } from './filters';
import {
  ExpenseAccountingCategoryKinds,
  filters as commonFilters,
  schema as commonSchema,
  toVariables as commonToVariables,
} from './filters';
import { paidDisbursementsMetadataQuery, paidDisbursementsQuery } from './queries';

enum PaidDisbursementsTab {
  ALL = 'ALL',
  INVOICES = 'INVOICES',
  REIMBURSEMENTS = 'REIMBURSEMENTS',
  GRANTS = 'GRANTS',
}
const sortFilter = buildSortFilter({
  fieldSchema: z.enum(['PAID_AT']),
  defaultValue: {
    field: 'PAID_AT',
    direction: 'DESC',
  },
});
const filterSchema = commonSchema.extend({
  account: z.string().optional(),
  status: z.literal(ExpenseStatusFilter.PAID).default(ExpenseStatusFilter.PAID),
  hostContext: hostContextFilter.schema,
  limit: limit.default(20),
  sort: sortFilter.schema,
});

type FilterValues = z.infer<typeof filterSchema>;

type FilterMeta = CommonFilterMeta & {
  hostSlug: string;
  hostedAccounts?: Array<AccountHoverCardFieldsFragment>;
  expenseTags?: string[];
  includeUncategorized?: boolean;
};

const toVariables: Partial<FiltersToVariables<FilterValues, PaidDisbursementsQueryVariables, FilterMeta>> = {
  ...(omit(commonToVariables, 'status') as unknown as Partial<
    FiltersToVariables<FilterValues, PaidDisbursementsQueryVariables, FilterMeta>
  >),
  status: value => ({ status: [value] }),
  account: hostedAccountFilter.toVariables,
};

const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  ...omit(commonFilters, 'status'),
  date: { ...commonFilters.date, labelMsg: defineMessage({ defaultMessage: 'Date submitted', id: 'jKIFOK' }) },
  account: { ...hostedAccountFilter.filter, labelMsg: defineMessage({ defaultMessage: 'Paid from', id: 'jhYP1/' }) },
  fromAccounts: {
    ...commonFilters.fromAccounts,
    labelMsg: defineMessage({ defaultMessage: 'Paid to', id: 'Expense.PaidTo' }),
  },
  sort: sortFilter.filter,
};

type PaidExpense = NonNullable<NonNullable<PaidDisbursementsQuery['expenses']['nodes']>[number]>;

// The host is added to every row, for the actions and the accounting category
type Row = PaidExpense & { host?: PaidDisbursementsQuery['host'] };

const getExpenseColumns = (intl: IntlShape): ColumnDef<Row>[] => [
  {
    accessorKey: 'paidAt',
    meta: { className: 'max-w-32' },
    header: () => <FormattedMessage defaultMessage="Paid on" id="qlXxnX" />,
    cell: ({ cell, row }) => {
      const expense = row.original;
      const paidBy = expense.paidBy;
      const paidAt = cell.getValue() as Row['paidAt'];
      return (
        <div>
          {paidAt && <DateTime dateStyle="medium" value={paidAt} />}
          <div className="flex items-center gap-1 overflow-hidden text-xs whitespace-nowrap text-muted-foreground">
            {paidBy ? (
              <FormattedMessage
                defaultMessage="{paidOnDate} by {paidByAccount}"
                id="Expense.PaidOnBy"
                values={{
                  paidOnDate: paidAt && <FormattedTime timeStyle={'short'} value={paidAt} />,
                  paidByAccount: (
                    <LinkCollective
                      collective={paidBy}
                      withHoverCard
                      className="text-xs"
                      onClick={e => e.preventDefault()}
                    >
                      <Avatar size={14} collective={paidBy} />
                    </LinkCollective>
                  ),
                }}
              />
            ) : paidAt ? (
              <FormattedTime timeStyle={'short'} value={paidAt} />
            ) : null}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: 'type',
    header: () => <FormattedMessage defaultMessage="Type" id="+U6ozc" />,
    cell: ({ row }) => {
      const expense = row.original;
      return (
        <div className="flex flex-col">
          <span>{i18nExpenseType(intl, expense.type)}</span>
          <span className="text-xs text-muted-foreground">#{expense.legacyId}</span>
        </div>
      );
    },
  },
  {
    accessorKey: 'description',
    meta: { className: 'max-w-64' },
    header: () => <FormattedMessage defaultMessage="Title" id="Title" />,
    cell: ({ row }) => {
      const expense = row.original;
      const submittedBy = expense.createdByAccount;
      return (
        <div className="flex flex-col">
          <span className="truncate font-medium">{expense.description}</span>
          <div className="flex items-center gap-1 overflow-hidden text-xs whitespace-nowrap text-muted-foreground">
            <FormattedMessage
              defaultMessage="Submitted on {date} by {submittedByAccount}"
              id="yBOgGq"
              values={{
                date: <DateTime dateStyle="medium" value={expense.createdAt} />,
                submittedByAccount: (
                  <LinkCollective collective={submittedBy} withHoverCard onClick={e => e.preventDefault()}>
                    <Avatar size={14} collective={submittedBy} />
                  </LinkCollective>
                ),
              }}
            />
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: 'accountingCategory',
    header: () => <FormattedMessage defaultMessage="Accounting category" id="AddFundsModal.accountingCategory" />,
    cell: ({ row }) => {
      const expense = row.original;
      return (
        // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
        <div onClick={e => e.stopPropagation()}>
          <ExpenseAccountingCategoryPill
            // The pill is typed with whole schema types, and only reads fields that the query selects
            expense={expense as Pick<Expense, 'id'> as Expense}
            host={expense.host as Pick<Host, 'id'> as Host}
            account={expense.account as Pick<Account, 'id'> as Account}
            canEdit={
              isFeatureEnabled(expense.host, 'CHART_OF_ACCOUNTS') &&
              get(expense, 'permissions.canEditAccountingCategory', false)
            }
            editPermission={get(expense, 'permissions.editAccountingCategory')}
            allowNone
            showCodeInSelect={true}
          />
        </div>
      );
    },
  },
  {
    accessorKey: 'account',
    meta: { className: 'max-w-48' },
    header: () => <FormattedMessage defaultMessage="Paid from" id="jhYP1/" />,
    cell: ({ row }) => {
      const expense = row.original;
      const account = expense.account;
      return (
        <div className="max-w-fit">
          <LinkCollective
            collective={account}
            withHoverCard
            className="flex items-center gap-2 hover:no-underline"
            onClick={e => e.preventDefault()}
          >
            <Avatar size={24} collective={account} />
            <div className="flex flex-col overflow-hidden">
              <span className="truncate font-medium">{account.name}</span>
              <span className="text-xs text-muted-foreground">{formatCollectiveType(intl, account.type)}</span>
            </div>
          </LinkCollective>
        </div>
      );
    },
  },
  {
    accessorKey: 'payee',
    meta: { className: 'max-w-48' },
    header: () => <FormattedMessage defaultMessage="Paid to" id="Expense.PaidTo" />,
    cell: ({ row }) => {
      const expense = row.original;
      const payee = expense.payee;
      return (
        <div className="max-w-fit">
          <LinkCollective
            collective={payee}
            withHoverCard
            className="hover:no-underline"
            onClick={e => e.preventDefault()}
          >
            <div className="flex items-center gap-2">
              <Avatar size={24} collective={payee} />
              <div className="flex flex-col overflow-hidden">
                <span className="truncate font-medium">{payee.name}</span>
                <span className="text-xs text-muted-foreground">{formatCollectiveType(intl, payee.type)}</span>
              </div>
            </div>
          </LinkCollective>
        </div>
      );
    },
  },
  {
    accessorKey: 'amount',
    meta: { className: 'min-w-32 text-right' },
    header: () => <FormattedMessage id="Fields.amount" defaultMessage="Amount" />,
    cell: ({ row }) => {
      const expense = row.original;
      const amount = expense.amountInHostCurrency || { valueInCents: expense.amount, currency: expense.currency };
      return (
        <div className="flex flex-col">
          <span className="font-medium">
            <FormattedMoneyAmount amount={Math.abs(amount.valueInCents!)} currency={amount.currency} />
          </span>
          <span className="text-xs text-muted-foreground">
            {/* A missing type is labelled "Other" */}
            {i18nPayoutMethodType(intl, expense.payoutMethod?.type as string) /* handles a missing type */}
          </span>
        </div>
      );
    },
  },
  actionsColumn,
];

export const PaidDisbursements = ({ accountSlug: hostSlug, subpath }: DashboardSectionProps) => {
  const router = useRouter();
  const intl = useIntl();
  const { account } = useContext(DashboardContext);

  const views: Views<FilterValues> = useMemo(
    () => [
      {
        id: PaidDisbursementsTab.ALL,
        label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
        filter: {},
      },
      {
        id: PaidDisbursementsTab.INVOICES,
        label: intl.formatMessage({ defaultMessage: 'Invoices', id: 'c0bGFo' }),
        filter: {
          type: [ExpenseType.INVOICE],
        },
      },
      {
        id: PaidDisbursementsTab.REIMBURSEMENTS,
        label: intl.formatMessage({ defaultMessage: 'Reimbursements', id: 'wdu2yl' }),
        filter: {
          type: [ExpenseType.RECEIPT],
        },
      },
      {
        id: PaidDisbursementsTab.GRANTS,
        label: intl.formatMessage({ defaultMessage: 'Grants', id: 'Csh2rX' }),
        filter: {
          type: [ExpenseType.GRANT],
        },
      },
    ],
    [intl],
  );

  const queryFilter = useQueryFilter({
    schema: filterSchema,
    toVariables,
    filters,
    meta: {
      currency: account.currency,
      hostSlug: hostSlug,
      includeUncategorized: true,
      accountingCategoryKinds: ExpenseAccountingCategoryKinds,
    },
    views,
    skipFiltersOnReset: ['hostContext'],
  });

  // The filters schema has defaults for `limit` and `offset`
  const variables = {
    hostSlug,
    ...queryFilter.variables,
  } as PaidDisbursementsQueryVariables;

  const { data, error, loading, refetch } = useQuery<PaidDisbursementsQuery, PaidDisbursementsQueryVariables>(
    paidDisbursementsQuery,
    {
      variables,
      // Revalidate on mount so recently paid expenses appear without a manual refresh
      fetchPolicy: 'cache-and-network',
    },
  );

  const { data: metaData } = useQuery<PaidDisbursementsMetadataQuery, PaidDisbursementsMetadataQueryVariables>(
    paidDisbursementsMetadataQuery,
    {
      variables: {
        hostSlug,
        hostContext: queryFilter.values.hostContext,
      },
      fetchPolicy: 'cache-and-network',
    },
  );

  const viewsWithCount: Views<FilterValues> = useMemo(
    () =>
      views.map(view => ({
        ...view,
        // The view ids are aliases of the metadata query, and the API never returns a null count
        count: metaData?.[view.id as keyof typeof PaidDisbursementsTab]?.totalCount as number | undefined,
      })),
    [views, metaData],
  );

  const getExpenseActions = useExpenseActions({
    refetchList: refetch,
    host: data?.host,
  });

  const pushSubpath = makePushSubpath(router);
  const openExpenseId = subpath![0];

  const { openDrawer, drawerProps } = useDrawer({
    open: Boolean(openExpenseId),
    onOpen: id => pushSubpath(id),
    onClose: () => pushSubpath(undefined),
  });

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-4">
            <FormattedMessage defaultMessage="Paid Disbursements" id="rwMrEx" />
            {account.hasHosting && (
              <HostContextFilter
                value={queryFilter.values.hostContext}
                onChange={val => queryFilter.setFilter('hostContext', val)}
                intl={intl}
              />
            )}
          </div>
        }
        description={<FormattedMessage defaultMessage="Disbursed payment and grant requests" id="eTiWF/" />}
      />

      <Filterbar {...queryFilter} views={viewsWithCount} />

      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && !data!.expenses?.nodes!.length ? (
        <EmptyResults
          entityType="EXPENSES"
          onResetFilters={() => queryFilter.resetFilters({})}
          hasFilters={queryFilter.hasFilters}
        />
      ) : (
        <React.Fragment>
          <DataTable
            // The API doesn't return null entries in the list
            data={data?.expenses?.nodes!.map(node => ({ ...(node as PaidExpense), host: data?.host })) ?? []}
            columns={getExpenseColumns(intl)}
            onClickRow={(row, menuRef) => openDrawer(row.id, menuRef!)}
            getRowId={row => String(row.legacyId)}
            queryFilter={queryFilter}
            loading={loading && !data}
            getActions={getExpenseActions}
          />
          <Pagination queryFilter={queryFilter} total={data?.expenses?.totalCount} />
          <ExpenseDrawer openExpenseLegacyId={Number(openExpenseId)} handleClose={drawerProps.onClose} />
        </React.Fragment>
      )}
    </div>
  );
};
