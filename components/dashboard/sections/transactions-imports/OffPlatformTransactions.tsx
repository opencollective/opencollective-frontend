import React from 'react';
import { gql, useApolloClient, useQuery } from '@apollo/client';
import { truncate } from 'lodash-es';
import dynamic from 'next/dynamic';

const Lottie = dynamic(() => import('lottie-react'), { ssr: false });
import { Info, MessageSquare, RotateCcw } from 'lucide-react';
import type { IntlShape } from 'react-intl';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { i18nGraphqlException } from '../../../../lib/errors';
import type { FilterConfig, Views } from '../../../../lib/filters/filter-types';
import { integer, isMulti } from '../../../../lib/filters/schemas';
import type {
  Account,
  Amount,
  OffPlatformTransactionsQuery,
  OffPlatformTransactionsQueryVariables,
  TransactionsImport,
  TransactionsImportAccount,
  TransactionsImportStatsFragment,
} from '../../../../lib/graphql/types/v2/graphql';
import { TransactionsImportRowStatus } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { i18nTransactionsRowStatus } from '../../../../lib/i18n/transactions-import-row';
import { cn, sortSelectOptions } from '../../../../lib/utils';
import { useTransactionsImportActions } from './lib/actions';
import { transactionsImportRowFieldsFragment, transactionsImportStatsFragment } from './lib/graphql';
import { FEATURES, requiresUpgrade } from '@/lib/allowed-features';

import { accountingCategorySelectFieldsFragment } from '@/components/AccountingCategorySelect';
import { ContributionDrawer } from '@/components/contributions/ContributionDrawer';
import ExpenseDrawer from '@/components/expenses/ExpenseDrawer';
import { getI18nLink } from '@/components/I18nFormatters';
import { UpgradePlanCTA } from '@/components/platform-subscriptions/UpgradePlanCTA';
import StackedAvatars from '@/components/StackedAvatars';

import * as SyncAnimation from '../../../../public/static/animations/sync-bank-oc.json';
import DateTime from '../../../DateTime';
import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import Link from '../../../Link';
import LoadingPlaceholder from '../../../LoadingPlaceholder';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import NotFound from '../../../NotFound';
import { actionsColumn, DataTable, stickyColumnVariants } from '../../../table/DataTable';
import {
  MultiPagesRowSelectionInitialState,
  multiPagesRowSelectionReducer,
} from '../../../table/multi-pages-selection';
import { Button } from '../../../ui/Button';
import { Checkbox } from '../../../ui/Checkbox';
import { useToast } from '../../../ui/useToast';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { Filterbar } from '../../filters/Filterbar';
import { buildOrderByFilter } from '../../filters/OrderFilter';
import { Pagination } from '../../filters/Pagination';
import { searchFilter } from '../../filters/SearchFilter';

import { TransactionsImportRowDrawer } from './TransactionsImportRowDrawer';
import { TransactionsImportRowsBatchActionsBar } from './TransactionsImportRowsBatchActionsBar';
import { TransactionsImportRowStatusBadge } from './TransactionsImportRowStatusBadge';

const offPlatformTransactionsQuery = gql`
  query OffPlatformTransactions(
    $hostSlug: String
    $limit: Int = 50
    $offset: Int = 0
    $status: TransactionsImportRowStatus
    $searchTerm: String
    $subAccountId: [NonEmptyString]
    $importIds: [NonEmptyString!]
    $importId: NonEmptyString!
    $hasImportFilter: Boolean!
    $fetchOnlyRowIds: Boolean!
    $orderBy: TransactionsImportRowOrderInput
  ) {
    host(slug: $hostSlug) {
      id
      name
      legalName
      imageUrl
      legacyId
      slug
      currency
      type
      policies {
        id
        publicId
        REQUIRE_2FA_FOR_ADMINS
      }
      accountingCategories @skip(if: $fetchOnlyRowIds) {
        totalCount
        nodes {
          id
          ...AccountingCategorySelectFields
        }
      }
      transactionsImports(status: ACTIVE, type: [PLAID, GOCARDLESS], limit: 100) @skip(if: $fetchOnlyRowIds) {
        totalCount
        nodes {
          id
          publicId
          source
          name
        }
      }
      offPlatformTransactionsStats @skip(if: $fetchOnlyRowIds) {
        ...TransactionsImportStats
      }
      offPlatformTransactions(
        limit: $limit
        offset: $offset
        status: $status
        searchTerm: $searchTerm
        accountId: $subAccountId
        importType: [PLAID, GOCARDLESS]
        importId: $importIds
        orderBy: $orderBy
      ) {
        totalCount
        offset
        limit
        nodes {
          id
          ...TransactionsImportRowFields @skip(if: $fetchOnlyRowIds)
          transactionsImport @skip(if: $fetchOnlyRowIds) {
            id
            publicId
            source
            name
          }
          institutionAccount @skip(if: $fetchOnlyRowIds) {
            id
            name
          }
        }
      }
    }
    transactionsImport(id: $importId) @include(if: $hasImportFilter) {
      id
      lastSyncAt
      connectedAccount {
        id
      }
      institutionAccounts {
        id
        name
        type
        subtype
        mask
      }
    }
  }
  ${transactionsImportRowFieldsFragment}
  ${accountingCategorySelectFieldsFragment}
  ${transactionsImportStatsFragment}
`;

type OffPlatformHost = NonNullable<OffPlatformTransactionsQuery['host']>;
type OffPlatformRow = NonNullable<OffPlatformHost['offPlatformTransactions']['nodes']>[number];
type FiltersMeta = {
  institutionAccounts?: NonNullable<OffPlatformTransactionsQuery['transactionsImport']>['institutionAccounts'];
  transactionsImports?: NonNullable<OffPlatformHost['transactionsImports']>['nodes'];
};

const DEFAULT_PAGE_SIZE = 20;

const getViews = (intl: IntlShape) =>
  [
    {
      id: 'ALL',
      label: intl.formatMessage({ defaultMessage: 'All', id: 'all' }),
      filter: {},
    },
    {
      id: 'PENDING',
      label: intl.formatMessage({ defaultMessage: 'Pending', id: 'eKEL/g' }),
      filter: { status: TransactionsImportRowStatus.PENDING },
    },
    {
      id: 'ON_HOLD',
      label: intl.formatMessage({ defaultMessage: 'On Hold', id: 'PQoBVd' }),
      filter: { status: TransactionsImportRowStatus.ON_HOLD },
    },
    {
      id: 'IGNORED',
      label: intl.formatMessage({ defaultMessage: 'No action', id: 'zue9QR' }),
      filter: { status: TransactionsImportRowStatus.IGNORED },
    },
    {
      id: 'LINKED',
      label: intl.formatMessage({ defaultMessage: 'Imported', id: 'transaction.imported' }),
      filter: { status: TransactionsImportRowStatus.LINKED },
    },
  ] as const;

const addCountsToViews = (views: Views<z.infer<typeof queryFilterSchema>>, stats: TransactionsImportStatsFragment) => {
  const viewIdToStatsKey: Record<string, keyof Omit<TransactionsImportStatsFragment, '__typename'>> = {
    PENDING: 'pending',
    IGNORED: 'ignored',
    ON_HOLD: 'onHold',
    LINKED: 'imported',
    ALL: 'total',
  };

  return views.map(view => ({ ...view, count: stats[viewIdToStatsKey[view.id]] }));
};

const rowStatusFilterSchema = z.nativeEnum(TransactionsImportRowStatus).optional();
const subAccountFilterSchema = isMulti(z.string()).optional();
const transactionsImportFilterSchema = isMulti(z.string()).optional();
const orderByFilter = buildOrderByFilter(z.enum(['DATE,DESC', 'DATE,ASC']).default('DATE,DESC'), {
  'DATE,DESC': defineMessage({ id: 'ExpensesOrder.NewestFirst', defaultMessage: 'Newest First' }),
  'DATE,ASC': defineMessage({ id: 'ExpensesOrder.OldestFirst', defaultMessage: 'Oldest First' }),
});

const rowStatusFilter: FilterConfig<z.infer<typeof rowStatusFilterSchema>> = {
  schema: rowStatusFilterSchema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Status', id: 'tzMNF3' }),
    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        options={Object.values(TransactionsImportRowStatus)
          // The filter dropdown always provides the renderer
          .map(value => ({ label: valueRenderer!({ intl, value }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    valueRenderer: ({ intl, value }) => i18nTransactionsRowStatus(intl!, value!), // Rendered with `intl` and a value
  },
};

const subAccountFilter: FilterConfig<z.infer<typeof subAccountFilterSchema>> = {
  schema: subAccountFilterSchema,
  toVariables: value => ({ subAccountId: value }),
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Account', id: 'TwyMau' }),
    static: true,
    hide: ({ meta }) => !meta.institutionAccounts || meta.institutionAccounts.length < 2,
    Component: ({ meta, ...props }) => {
      const institutionAccounts = meta!.institutionAccounts as TransactionsImportAccount[];
      return (
        <ComboSelectFilter
          isMulti
          options={institutionAccounts
            .map(account => ({ value: account.id, label: account.name }))
            .sort(sortSelectOptions)}
          {...props}
        />
      );
    },
    valueRenderer: ({ value, meta }) => {
      const account = (meta!.institutionAccounts as FiltersMeta['institutionAccounts'])?.find(
        // `accountId` is not a field of `TransactionsImportAccount`, see the query
        account => (account as { accountId?: string }).accountId === value,
      );
      return account?.name;
    },
  },
};

const transactionsImportFilter: FilterConfig<z.infer<typeof transactionsImportFilterSchema>> = {
  schema: transactionsImportFilterSchema,
  toVariables: value => ({ import: value }),
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Connection', id: 'KtZV9p' }),
    static: true,
    Component: ({ meta, ...props }) => {
      const transactionsImports = meta!.transactionsImports as TransactionsImport[];
      return (
        <ComboSelectFilter
          options={transactionsImports
            .map(transactionsImport => ({
              value: transactionsImport.publicId,
              label: `${transactionsImport.source} - ${transactionsImport.name}`,
            }))
            .sort(sortSelectOptions)}
          {...props}
        />
      );
    },
    valueRenderer: ({ value, meta }) => {
      const transactionsImport = (meta!.transactionsImports as FiltersMeta['transactionsImports'])?.find(
        transactionsImport => transactionsImport.id === value || transactionsImport.publicId === value,
      );
      if (!transactionsImport) {
        return '';
      } else {
        return `${transactionsImport.source} - ${truncate(transactionsImport.name, { length: 15 })}`;
      }
    },
  },
};

const filters = {
  searchTerm: searchFilter.filter,
  status: rowStatusFilter.filter,
  importIds: transactionsImportFilter.filter,
  subAccountId: subAccountFilter.filter,
  orderBy: orderByFilter.filter,
};

const queryFilterSchema = z.object({
  limit: integer.default(DEFAULT_PAGE_SIZE),
  offset: integer.default(0),
  searchTerm: searchFilter.schema,
  status: rowStatusFilter.schema,
  importIds: transactionsImportFilterSchema,
  subAccountId: subAccountFilter.schema,
  orderBy: orderByFilter.schema,
});

const defaultFilterValues = {
  status: TransactionsImportRowStatus.PENDING,
};

export const OffPlatformTransactions = ({ accountSlug }: { accountSlug: string }) => {
  const intl = useIntl();
  const { toast } = useToast();
  const { account } = React.useContext(DashboardContext);
  const isUpgradeRequired = requiresUpgrade(account, FEATURES.OFF_PLATFORM_TRANSACTIONS);

  const [focus, setFocus] = React.useState<{ rowId: string; noteForm?: boolean } | null>(null);
  const [openMatch, setOpenMatch] = React.useState<{ type: 'expense' | 'contribution'; legacyId: number } | null>(null);
  const [hasNewData, setHasNewData] = React.useState(false);
  const apolloClient = useApolloClient();
  const [pollInterval, setPollInterval] = React.useState<number>(0); // Do not poll by default

  const [selection, dispatchSelection] = React.useReducer(
    multiPagesRowSelectionReducer,
    MultiPagesRowSelectionInitialState,
  );

  const queryFilterViews = React.useMemo(() => getViews(intl), [intl]);
  const queryFilter = useQueryFilter<typeof queryFilterSchema, OffPlatformTransactionsQueryVariables>({
    defaultFilterValues,
    schema: queryFilterSchema,
    views: queryFilterViews,
    filters,
    toVariables: {
      orderBy: orderByFilter.toVariables,
    },
  });

  const { data, loading, error, refetch, variables } = useQuery<
    OffPlatformTransactionsQuery,
    OffPlatformTransactionsQueryVariables
  >(offPlatformTransactionsQuery, {
    notifyOnNetworkStatusChange: true,
    fetchPolicy: 'cache-and-network',
    pollInterval,
    variables: {
      hostSlug: accountSlug,
      hasImportFilter: Boolean(queryFilter.variables.importIds?.length),
      importId: queryFilter.variables.importIds?.[0] || 'none', // Apollo validation ignores the @include directive, so we have to provide a value to skip the non-null check
      ...queryFilter.variables,
      fetchOnlyRowIds: false,
    },
    skip: isUpgradeRequired,
  });

  const host = data?.host;
  const importRows = host?.offPlatformTransactions?.nodes ?? [];
  const selectedRowIdx = !focus ? -1 : importRows.findIndex(row => row.id === focus.rowId);
  const importData = data?.transactionsImport;
  const isInitialSync = Boolean(importData && !importData?.lastSyncAt && importData?.connectedAccount);

  const { getActions, setRowsStatus } = useTransactionsImportActions({
    host,
    getAllRowsIds: async () => {
      const { data, error } = await apolloClient.query<
        OffPlatformTransactionsQuery,
        OffPlatformTransactionsQueryVariables
      >({
        query: offPlatformTransactionsQuery,

        variables: { ...variables!, limit: 100_000, fetchOnlyRowIds: true, hasImportFilter: false },
      });

      if (error) {
        toast({ variant: 'error', message: i18nGraphqlException(intl, error) });
      } else {
        return data.host!.offPlatformTransactions.nodes!.map(row => row.id) || [];
      }
    },
  });

  // Clear selection whenever the pagination changes
  React.useEffect(() => {
    dispatchSelection({ type: 'CLEAR' });
  }, [variables]);

  // Adapt poll interval for first sync
  React.useEffect(() => {
    if (isInitialSync && !pollInterval) {
      setPollInterval(3_000);
    } else if (!isInitialSync && pollInterval) {
      setPollInterval(0);
    }
  }, [pollInterval, isInitialSync]);

  const filtersMeta = React.useMemo(() => {
    return {
      institutionAccounts: importData?.institutionAccounts,
      hostSlug: host?.slug,
      transactionsImports: host?.transactionsImports?.nodes,
    };
  }, [host, importData]);

  return (
    <div>
      <div className="flex items-center justify-between">
        <DashboardHeader
          className="mb-6"
          title={intl.formatMessage({ defaultMessage: 'Bank Account Synchronization', id: 'R9kjJI' })}
          titleRoute={`/dashboard/${accountSlug}/off-platform-transactions`}
          description={
            <FormattedMessage
              defaultMessage="Transactions imported from <Link>connected bank accounts</Link>."
              id="slHtsr"
              values={{
                Link: getI18nLink({
                  as: Link,
                  href: `/dashboard/${accountSlug}/off-platform-connections`,
                  color: 'inherit',
                  textDecoration: 'underline',
                }),
              }}
            />
          }
        />
      </div>
      {isUpgradeRequired ? (
        <UpgradePlanCTA featureKey={FEATURES.OFF_PLATFORM_TRANSACTIONS} />
      ) : loading && !host ? (
        <LoadingPlaceholder height={300} />
      ) : error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !host ? (
        <NotFound />
      ) : (
        <div>
          {/** "Refresh data" action bar */}
          {!hasNewData ? (
            <div className="h-[16px]" />
          ) : (
            <div className="sticky top-0 z-50 flex items-center justify-between rounded-none rounded-br-lg rounded-bl-lg bg-blue-500 px-4 py-2 text-sm text-white animate-in fade-in">
              <span className="flex items-center gap-2">
                <Info size={18} className="text-info" />
                <FormattedMessage
                  defaultMessage="New transactions have been synchronized."
                  id="transactions.import.newData"
                />
              </span>
              <Button
                size="sm"
                variant="ghost"
                loading={loading}
                onClick={async () => {
                  try {
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                    await refetch();
                    setHasNewData(false);
                  } catch (e) {
                    toast({
                      variant: 'error',
                      title: intl.formatMessage({
                        defaultMessage: 'An error occurred while refreshing the data',
                        id: '7XHoRS',
                      }),
                      message: i18nGraphqlException(intl, e),
                    });
                  }
                }}
              >
                <RotateCcw size={16} />
                &nbsp;
                <FormattedMessage defaultMessage="Refresh" id="refresh" />
              </Button>
            </div>
          )}
          <div>
            {/** Tabs & filters */}
            <Filterbar
              className="mb-4"
              {...queryFilter}
              views={addCountsToViews(queryFilter.views!, host.offPlatformTransactionsStats!)}
              meta={filtersMeta}
            />

            {/** Selection/batch tool */}
            <TransactionsImportRowsBatchActionsBar
              rows={importRows}
              selection={selection}
              dispatchSelection={dispatchSelection}
              totalCount={host.offPlatformTransactions.totalCount}
              setRowsStatus={setRowsStatus}
            />

            {/** Import data table */}
            <div className="relative mt-2">
              {isInitialSync && (
                <div className="absolute z-50 flex h-full w-full items-center justify-center">
                  <Lottie animationData={SyncAnimation} loop autoPlay className="max-w-[600px]" />
                </div>
              )}
              <DataTable<OffPlatformRow>
                loading={loading || isInitialSync}
                getRowClassName={row =>
                  row.original.status === TransactionsImportRowStatus.IGNORED
                    ? '[&>td:nth-child(n+2):nth-last-child(n+3)]:opacity-30'
                    : ''
                }
                enableMultiRowSelection
                rowSelection={selection.rows}
                setRowSelection={rows =>
                  dispatchSelection({ type: 'SET', rows: typeof rows === 'function' ? rows(selection.rows) : rows })
                }
                data={importRows}
                getActions={getActions}
                openDrawer={row => setFocus({ rowId: row.original.id })}
                onClickRow={(row, _, e) => {
                  // Ignore click when on checkbox, "Note" icon or links (e.g. Match column)
                  if (!(e!.target as Element).closest('a, button')) {
                    setFocus({ rowId: row.original.id });
                  }
                }}
                emptyMessage={() => {
                  if (host.transactionsImports!.totalCount === 0) {
                    return (
                      <FormattedMessage
                        defaultMessage="No bank accounts connected. Go to the <Link>connected bank accounts</Link> to setup your first connection."
                        id="ihLQxw"
                        values={{
                          Link: getI18nLink({
                            as: Link,
                            href: `/dashboard/${accountSlug}/off-platform-connections`,
                            textDecoration: 'underline',
                          }),
                        }}
                      />
                    );
                  } else {
                    return <FormattedMessage id="SectionTransactions.Empty" defaultMessage="No transactions yet." />;
                  }
                }}
                columns={[
                  {
                    id: 'select',
                    meta: {
                      className: stickyColumnVariants({ variant: 'select' }),
                    },
                    header: ({ table }) =>
                      importRows.some(row => !row.expense && !row.order) ? (
                        <Checkbox
                          aria-label="Select all"
                          className="translate-y-[2px] border-neutral-500"
                          checked={
                            table.getIsAllPageRowsSelected() ||
                            (table.getIsSomePageRowsSelected() && 'indeterminate') ||
                            false
                          }
                          onCheckedChange={value => table.toggleAllPageRowsSelected(!!value)}
                        />
                      ) : null,
                    cell: ({ row }) =>
                      !row.original.expense &&
                      !row.original.order && (
                        <Checkbox
                          checked={row.getIsSelected()}
                          aria-label="Select row"
                          className="translate-y-[2px] border-neutral-500"
                          onCheckedChange={value => row.toggleSelected(!!value)}
                        />
                      ),
                  },
                  {
                    header: 'Date',
                    accessorKey: 'date',
                    cell: ({ cell }) => {
                      const date = cell.getValue() as string;
                      return <DateTime value={new Date(date)} />;
                    },
                  },
                  {
                    header: 'Source',
                    cell: ({ row }) => {
                      const importRow = row.original;
                      return (
                        <div>
                          <div className="mb-1 font-medium">{importRow.transactionsImport!.source}</div>
                          {importRow.institutionAccount && (
                            <div className="text-sm text-neutral-500">
                              {importRow.institutionAccount.name || `#${importRow.institutionAccount.id}`}
                            </div>
                          )}
                        </div>
                      );
                    },
                  },
                  {
                    header: 'Description',
                    accessorKey: 'description',
                    cell: ({ cell }) => <p className="max-w-xs">{cell.getValue() as string}</p>,
                  },
                  {
                    header: 'Amount',
                    accessorKey: 'amount',
                    meta: {
                      align: 'right',
                    },
                    cell: ({ cell }) => {
                      const amount = cell.getValue() as Amount;
                      const isCredit = amount.valueInCents! > 0;
                      return (
                        <div
                          className={cn('font-semibold antialiased', isCredit ? 'text-green-600' : 'text-slate-700')}
                        >
                          {amount.valueInCents! > 0 ? '+' : ''}
                          <FormattedMoneyAmount amount={amount.valueInCents} currency={amount.currency} />
                        </div>
                      );
                    },
                  },
                  {
                    header: 'Status',
                    cell: ({ row }) => {
                      return <TransactionsImportRowStatusBadge row={row.original} />;
                    },
                  },
                  {
                    header: 'Collective',
                    cell: ({ row }) => {
                      const importRow = row.original;
                      let displayedAccounts;

                      if (importRow.expense) {
                        displayedAccounts = [row.original.expense!.account];
                      } else if (importRow.order) {
                        displayedAccounts = [row.original.order!.toAccount];
                      } else {
                        displayedAccounts = importRow.assignedAccounts;
                      }

                      if (!displayedAccounts?.length) {
                        return '-';
                      } else {
                        return (
                          <StackedAvatars
                            // The avatars only read `type`, `slug`, `name` and `imageUrl`, which are selected by the query
                            accounts={displayedAccounts as Partial<Account>[]}
                            maxDisplayedAvatars={3}
                            imageSize={24}
                            withHoverCard
                          />
                        );
                      }
                    },
                  },
                  {
                    header: 'Match',
                    cell: ({ row }) => {
                      if (row.original.expense) {
                        return (
                          <Button
                            variant="link"
                            className="h-auto p-0"
                            onClick={() => setOpenMatch({ type: 'expense', legacyId: row.original.expense!.legacyId })}
                          >
                            <FormattedMessage
                              id="E9pJQz"
                              defaultMessage="Expense #{id}"
                              values={{ id: row.original.expense.legacyId }}
                            />
                          </Button>
                        );
                      } else if (row.original.order) {
                        return (
                          <Button
                            variant="link"
                            className="h-auto p-0"
                            onClick={() =>
                              setOpenMatch({ type: 'contribution', legacyId: row.original.order!.legacyId })
                            }
                          >
                            <FormattedMessage
                              id="Siv4wU"
                              defaultMessage="Contribution #{id}"
                              values={{ id: row.original.order.legacyId }}
                            />
                          </Button>
                        );
                      } else {
                        return '-';
                      }
                    },
                  },
                  {
                    header: 'Note',
                    accessorKey: 'note',
                    cell: ({ row, cell }) => {
                      const hasNote = Boolean(cell.getValue());
                      return (
                        <Button
                          className="relative"
                          variant="ghost"
                          size="icon-xs"
                          onClick={() => setFocus({ rowId: row.original.id, noteForm: true })}
                        >
                          <MessageSquare size={16} className={hasNote ? 'text-neutral-700' : 'text-neutral-300'} />
                        </Button>
                      );
                    },
                  },
                  actionsColumn,
                ]}
              />
              <div className="mt-8">
                <Pagination queryFilter={queryFilter} total={data?.host?.offPlatformTransactions.totalCount} />
              </div>
            </div>
          </div>
        </div>
      )}
      <TransactionsImportRowDrawer
        row={importRows?.[selectedRowIdx]}
        open={Boolean(selectedRowIdx !== -1)}
        onOpenChange={() => setFocus(null)}
        getActions={getActions}
        rowIndex={selectedRowIdx}
        autoFocusNoteForm={focus?.noteForm}
      />
      {openMatch?.type === 'expense' ? (
        <ExpenseDrawer openExpenseLegacyId={openMatch.legacyId} handleClose={() => setOpenMatch(null)} />
      ) : openMatch?.type === 'contribution' ? (
        <ContributionDrawer
          open
          onClose={() => setOpenMatch(null)}
          orderId={openMatch.legacyId}
          getActions={() => ({})}
        />
      ) : null}
    </div>
  );
};
