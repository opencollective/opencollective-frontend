import React, { useCallback, useContext, useMemo } from 'react';
import { useApolloClient, useQuery } from '@apollo/client';
import { omit } from 'lodash-es';
import { useRouter } from 'next/router';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../../lib/filters/filter-types';
import {
  type AccountExpensesQuery,
  type AccountExpensesQueryVariables,
  type ExpensesPageQueryVariables,
  ExpenseStatusFilter,
  ExpenseType,
  type PaymentRequestsMetadataQuery,
  type PaymentRequestsMetadataQueryVariables,
  PayoutMethodType,
} from '../../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { FEATURES, isFeatureEnabled } from '@/lib/allowed-features';
import { hasAccountMoneyManagement } from '@/lib/collective';

import MessageBoxGraphqlError from '@/components/MessageBoxGraphqlError';

import ExpensesList from '../../../expenses/ExpensesList';
import StyledButton from '../../../StyledButton';
import { SubmitExpenseFlow } from '../../../submit-expense/SubmitExpenseFlow';
import { Button } from '../../../ui/Button';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { expenseKYCStatusFilter } from '../../filters/ExpenseKYCStatusFilter';
import { Filterbar } from '../../filters/Filterbar';
import { AccountRenderer } from '../../filters/HostedAccountFilter';
import { Pagination } from '../../filters/Pagination';
import type { DashboardSectionProps } from '../../types';

import ExpensePipelineOverview, {
  refetchExpensePipelineOverview,
  shouldRefetchExpensePipeline,
} from './ExpensePipelineOverview';
import type { FilterMeta as CommonFilterMeta } from './filters';
import {
  ExpenseAccountingCategoryKinds,
  filters as commonFilters,
  schema as commonSchema,
  toVariables as commonToVariables,
} from './filters';
import { accountExpensesQuery, paymentRequestsMetadataQuery } from './queries';
import ScheduledExpensesBanner from './ScheduledExpensesBanner';

const schema = commonSchema.extend({
  account: z.string().nullable().default(null),
  kycStatus: expenseKYCStatusFilter.schema,
});

const schemaWithoutHost = schema.omit({ accountingCategory: true });

type FilterValues = z.infer<typeof schema>;

type FilterMeta = CommonFilterMeta & {
  accountSlug: string;
  childrenAccounts?: Array<
    NonNullable<
      NonNullable<
        NonNullable<NonNullable<PaymentRequestsMetadataQuery['account']>['childrenAccounts']>['nodes']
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
  kycStatus: expenseKYCStatusFilter.toVariables,
};

const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  ...commonFilters,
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
  kycStatus: expenseKYCStatusFilter.filter,
};

const filtersWithoutHost = omit(filters, 'accountingCategory');

const ROUTE_PARAMS = ['slug', 'section', 'subpath'];

const PaymentRequests = ({ accountSlug }: DashboardSectionProps) => {
  const router = useRouter();
  const intl = useIntl();
  const client = useApolloClient();
  const [isExpenseFlowOpen, setIsExpenseFlowOpen] = React.useState(false);
  const { account } = useContext(DashboardContext);
  const { LoggedInUser } = useLoggedInUser();

  const views: Views<FilterValues> = useMemo(
    () => [
      {
        label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
        filter: {},
        id: 'all',
      },
      {
        label: intl.formatMessage({ id: 'expense.pending', defaultMessage: 'Pending' }),
        filter: { status: [ExpenseStatusFilter.PENDING] },
        id: 'pending',
      },
      {
        label: intl.formatMessage({ id: 'expense.approved', defaultMessage: 'Approved' }),
        filter: { status: [ExpenseStatusFilter.APPROVED] },
        id: 'approved',
      },
      {
        label: intl.formatMessage({ defaultMessage: 'Rejected', id: '5qaD7s' }),
        filter: { status: [ExpenseStatusFilter.REJECTED] },
        id: 'rejected',
      },
      {
        label: intl.formatMessage({ defaultMessage: 'Paid', id: 'u/vOPu' }),
        filter: { status: [ExpenseStatusFilter.PAID] },
        id: 'paid',
      },
    ],
    [intl],
  );

  const {
    data: metadata,
    loading: loadingMetaData,
    refetch: refetchMetadata,
  } = useQuery<PaymentRequestsMetadataQuery, PaymentRequestsMetadataQueryVariables>(paymentRequestsMetadataQuery, {
    variables: { accountSlug },
    // Revalidate on mount so counts aren't stale when navigating back to this page
    fetchPolicy: 'cache-and-network',
  });

  const viewsWithCount: Views<FilterValues> = useMemo(
    () =>
      views.map(view => ({
        ...view,
        // The view ids are aliases of the metadata query, and the API never returns a null count
        count: metadata?.[view.id as 'all' | 'pending' | 'approved' | 'rejected' | 'paid']?.totalCount as
          number | undefined,
      })),
    [views, metadata],
  );

  const hasMoneyManagement = hasAccountMoneyManagement(account);
  const hostSlug = hasMoneyManagement ? (account?.slug ?? account?.host?.slug) : account?.host?.slug;

  const hasKycFeature = isFeatureEnabled(account, FEATURES.KYC);

  const effectiveFilters = useMemo(() => {
    const base = hostSlug ? filters : filtersWithoutHost;
    return hasKycFeature ? base : omit(base, 'kycStatus');
  }, [hasKycFeature, hostSlug]);

  const effectiveSchema = useMemo(() => {
    const base = hostSlug ? schema : schemaWithoutHost;
    return hasKycFeature ? base : base.omit({ kycStatus: true });
  }, [hasKycFeature, hostSlug]);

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

  const queryFilter = useQueryFilter<typeof effectiveSchema, ExpensesPageQueryVariables, FilterMeta>({
    schema: effectiveSchema,
    toVariables,
    meta: filterMeta,
    filters: effectiveFilters,
    views,
  });

  const { data, loading, refetch, error } = useQuery<AccountExpensesQuery, AccountExpensesQueryVariables>(
    accountExpensesQuery,
    {
      // The filters schema has defaults for `limit` and `offset`
      variables: {
        account: { slug: accountSlug },
        hostSlug,
        includeFiscalHostNote: Boolean(hostSlug),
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

  const refetchAfterExpenseChange = useCallback(
    ({ refetchPipeline = true }: { refetchPipeline?: boolean } = {}) => {
      void refetch();
      void refetchMetadata();
      if (refetchPipeline && hostSlug && account?.currency) {
        refetchExpensePipelineOverview(client, { slug: hostSlug, currency: account.currency });
      }
    },
    [refetch, refetchMetadata, client, hostSlug, account?.currency],
  );

  const onExpenseProcess = useCallback(
    (action?: string) => {
      refetchAfterExpenseChange({ refetchPipeline: shouldRefetchExpensePipeline(action) });
    },
    [refetchAfterExpenseChange],
  );

  const pageRoute = `/dashboard/${accountSlug}/payment-requests`;

  return (
    <React.Fragment>
      <div className="flex flex-col gap-4">
        <DashboardHeader
          title={<FormattedMessage defaultMessage="Payment Requests" id="PaymentRequests" />}
          description={
            <FormattedMessage
              defaultMessage="Payment requests submitted to your account."
              id="PaymentRequestsDescription"
            />
          }
          actions={
            <Button onClick={() => setIsExpenseFlowOpen(true)} size="sm" className="gap-1">
              <FormattedMessage defaultMessage="New expense" id="pNn/g+" />
            </Button>
          }
        />
        {hasMoneyManagement && (
          <React.Fragment>
            <ExpensePipelineOverview host={account} onBatchPaySuccess={refetchAfterExpenseChange} />
            <ScheduledExpensesBanner
              hostSlug={hostSlug}
              onSubmit={refetchAfterExpenseChange}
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
          </React.Fragment>
        )}

        <Filterbar {...queryFilter} views={viewsWithCount} />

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
              onProcess={onExpenseProcess}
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
              refetchAfterExpenseChange();
            }
          }}
          submitExpenseTo={accountSlug}
        />
      )}
    </React.Fragment>
  );
};

export default PaymentRequests;
