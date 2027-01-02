import React from 'react';
import { useQuery } from '@apollo/client';
import { get, omit } from 'lodash-es';
import { useRouter } from 'next/router';
import { defineMessage, FormattedMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables } from '../../../../lib/filters/filter-types';
import {
  type AccountExpensesMetadataQuery,
  type AccountExpensesMetadataQueryVariables,
  type AccountExpensesQuery,
  type AccountExpensesQueryVariables,
  type ExpensesPageQueryVariables,
  ExpenseStatusFilter,
  ExpenseType,
  PayoutMethodType,
} from '../../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';

import MessageBoxGraphqlError from '@/components/MessageBoxGraphqlError';

import ExpensesList from '../../../expenses/ExpensesList';
import StyledButton from '../../../StyledButton';
import { SubmitExpenseFlow } from '../../../submit-expense/SubmitExpenseFlow';
import { Button } from '../../../ui/Button';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { expenseTagFilter } from '../../filters/ExpenseTagsFilter';
import { Filterbar } from '../../filters/Filterbar';
import { AccountRenderer } from '../../filters/HostedAccountFilter';
import { Pagination } from '../../filters/Pagination';
import type { DashboardSectionProps } from '../../types';

import type { FilterMeta as CommonFilterMeta } from './filters';
import {
  ExpenseAccountingCategoryKinds,
  filters as commonFilters,
  schema as commonSchema,
  toVariables as commonToVariables,
} from './filters';
import { accountExpensesMetadataQuery, accountExpensesQuery } from './queries';
import ScheduledExpensesBanner from './ScheduledExpensesBanner';

const schema = commonSchema.extend({
  account: z.string().nullable().default(null),
});

const schemaWithoutHost = schema.omit({ accountingCategory: true });

type FilterValues = z.infer<typeof schema>;

type FilterMeta = CommonFilterMeta & {
  accountSlug: string;
  childrenAccounts?: Array<
    NonNullable<
      NonNullable<
        NonNullable<NonNullable<AccountExpensesMetadataQuery['account']>['childrenAccounts']>['nodes']
      >[number]
    >
  >;
  expenseTags?: string[];
  hostSlug?: string;
  includeUncategorized: boolean;
};

const toVariables: Partial<FiltersToVariables<FilterValues, ExpensesPageQueryVariables, FilterMeta>> = {
  ...commonToVariables,
  account: (slug, key, meta) => {
    if (!slug) {
      return { includeChildrenExpenses: true };
    } else if (meta.childrenAccounts && !meta.childrenAccounts.find(a => a.slug === slug)) {
      return { limit: 0 };
    } else {
      return { account: { slug } };
    }
  },
};

const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  ...commonFilters,
  tag: expenseTagFilter.filter,
  account: {
    labelMsg: defineMessage({ defaultMessage: 'Account', id: 'TwyMau' }),
    Component: ({ meta, ...props }) => {
      return (
        <ComboSelectFilter
          // `meta` and `childrenAccounts` are only set when the account has children accounts
          options={meta!.childrenAccounts!.map(account => ({
            value: account.slug,
            label: <AccountRenderer account={account} inOptionsList />,
          }))}
          {...props}
        />
      );
    },
    valueRenderer: ({ value }) => <AccountRenderer account={{ slug: value! }} />,
  },
};

const filtersWithoutHost = omit(filters, 'accountingCategory');

const ROUTE_PARAMS = ['slug', 'section', 'subpath'];

const ReceivedExpenses = ({ accountSlug }: DashboardSectionProps) => {
  const router = useRouter();
  const { account } = React.useContext(DashboardContext);
  const { LoggedInUser } = useLoggedInUser();
  const [isExpenseFlowOpen, setIsExpenseFlowOpen] = React.useState(false);

  const {
    data: metadata,
    loading: loadingMetaData,
    refetch: refetchMetadata,
  } = useQuery<AccountExpensesMetadataQuery, AccountExpensesMetadataQueryVariables>(accountExpensesMetadataQuery, {
    variables: { accountSlug },
    fetchPolicy: 'cache-and-network',
  });

  const isSelfHosted =
    metadata?.account && 'host' in metadata.account && metadata.account.id === metadata.account.host?.id;
  const hostSlug = get(metadata, 'account.host.slug');

  // Only accounts that can have a host have the field
  const accountHost = metadata?.account && 'host' in metadata.account ? metadata.account.host : undefined;

  const omitExpenseTypes = [ExpenseType.GRANT];

  const filterMeta: FilterMeta = {
    currency: metadata?.account?.currency,
    childrenAccounts: metadata?.account?.childrenAccounts?.nodes!.length
      ? // The API doesn't return null entries in the list
        ([metadata.account, ...metadata.account.childrenAccounts!.nodes!] as FilterMeta['childrenAccounts'])
      : undefined,
    accountSlug,
    hostSlug: hostSlug,
    includeUncategorized: true,
    omitExpenseTypes,
    accountingCategoryKinds: ExpenseAccountingCategoryKinds,
  };

  const queryFilter = useQueryFilter<typeof schema | typeof schemaWithoutHost, ExpensesPageQueryVariables, FilterMeta>({
    schema: hostSlug ? schema : schemaWithoutHost,
    toVariables,
    meta: filterMeta,
    filters: hostSlug ? filters : filtersWithoutHost,
  });

  const { data, loading, refetch, error } = useQuery<AccountExpensesQuery, AccountExpensesQueryVariables>(
    accountExpensesQuery,
    {
      // The filters schema has defaults for `limit` and `offset`
      variables: {
        account: { slug: accountSlug },
        fetchHostForExpenses: false, // Already fetched at the root level
        hasAmountInCreatedByAccountCurrency: false,
        fetchGrantHistory: false,
        includeSecurityChecks: Boolean(LoggedInUser?.isHostAdmin(account)),
        ...queryFilter.variables,
      } as AccountExpensesQueryVariables,
      // Revalidate on mount so newly submitted expenses appear without a manual refresh
      fetchPolicy: 'cache-and-network',
    },
  );

  const pageRoute = `/dashboard/${accountSlug}/expenses`;

  return (
    <React.Fragment>
      <div className="flex flex-col gap-4">
        <DashboardHeader
          title={<FormattedMessage defaultMessage="Received Expenses" id="1c0Y31" />}
          description={<FormattedMessage defaultMessage="Expenses submitted to your account." id="0I3Lbj" />}
          actions={
            <Button onClick={() => setIsExpenseFlowOpen(true)} size="sm" className="gap-1">
              <FormattedMessage defaultMessage="New expense" id="pNn/g+" />
            </Button>
          }
        />
        {isSelfHosted && (
          <ScheduledExpensesBanner
            hostSlug={hostSlug!} // A self-hosted account has a host
            onSubmit={() => {
              refetch();
              refetchMetadata();
            }}
            secondButton={
              !(
                queryFilter.values.status?.includes(ExpenseStatusFilter.SCHEDULED_FOR_PAYMENT) &&
                queryFilter.values.payout === PayoutMethodType.BANK_ACCOUNT
              ) ? (
                <StyledButton
                  buttonSize="tiny"
                  buttonStyle="successSecondary"
                  onClick={() =>
                    queryFilter.resetFilters({
                      status: [ExpenseStatusFilter.SCHEDULED_FOR_PAYMENT],
                      payout: PayoutMethodType.BANK_ACCOUNT,
                    })
                  }
                >
                  <FormattedMessage id="expenses.list" defaultMessage="List Expenses" />
                </StyledButton>
              ) : null
            }
          />
        )}
        <Filterbar {...queryFilter} />

        {!loading && error ? (
          <MessageBoxGraphqlError error={error} />
        ) : !loading && !data!.expenses?.nodes!.length ? (
          <EmptyResults
            entityType="EXPENSES"
            onResetFilters={() => queryFilter.resetFilters({})}
            hasFilters={queryFilter.hasFilters}
          />
        ) : (
          <React.Fragment>
            <ExpensesList
              isLoading={(loading && !data) || (loadingMetaData && !metadata)}
              collective={metadata?.account}
              host={accountHost}
              // Collection nodes are database rows, never `null`
              expenses={data?.expenses?.nodes as React.ComponentProps<typeof ExpensesList>['expenses']}
              nbPlaceholders={queryFilter.values.limit}
              useDrawer
              openExpenseLegacyId={Number(router.query.openExpenseId)}
              setOpenExpenseLegacyId={legacyId => {
                router.push(
                  {
                    pathname: pageRoute,
                    query: { ...omit(router.query, ROUTE_PARAMS), openExpenseId: legacyId },
                  },
                  undefined,
                  { shallow: true },
                );
              }}
            />
            <Pagination queryFilter={queryFilter} total={data?.expenses?.totalCount} />
          </React.Fragment>
        )}
      </div>
      {isExpenseFlowOpen && (
        <SubmitExpenseFlow
          onClose={submittedExpense => {
            setIsExpenseFlowOpen(false);
            if (submittedExpense) {
              refetch();
              refetchMetadata();
            }
          }}
          submitExpenseTo={accountSlug}
        />
      )}
    </React.Fragment>
  );
};

export default ReceivedExpenses;
