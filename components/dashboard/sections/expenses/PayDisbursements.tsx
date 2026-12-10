import React, { useCallback, useMemo } from 'react';
import { useApolloClient, useQuery } from '@apollo/client';
import { omit, omitBy } from 'lodash-es';
import { useRouter } from 'next/router';
import type { ParsedUrlQueryInput } from 'querystring';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../../lib/filters/filter-types';
import {
  type AccountHoverCardFieldsFragment,
  type HostDashboardExpensesQuery,
  type HostDashboardExpensesQueryVariables,
  type HostDashboardMetadataQuery,
  type HostDashboardMetadataQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';
import { ExpenseStatusFilter, LastCommentBy, PayoutMethodType } from '../../../../lib/graphql/types/v2/graphql';
import {
  A,
  ARROW_DOWN_KEY,
  ARROW_LEFT_KEY,
  ARROW_RIGHT_KEY,
  ARROW_UP_KEY,
  B,
  useKeyboardSequence,
} from '../../../../lib/hooks/useKeyboardKey';
import { useLazyGraphQLPaginatedResults } from '../../../../lib/hooks/useLazyGraphQLPaginatedResults';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { FEATURES, isFeatureEnabled } from '@/lib/allowed-features';

import ExpensesList from '../../../expenses/ExpensesList';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import StyledButton from '../../../StyledButton';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { expenseKYCStatusFilter } from '../../filters/ExpenseKYCStatusFilter';
import { expenseTagFilter } from '../../filters/ExpenseTagsFilter';
import { Filterbar } from '../../filters/Filterbar';
import { HostContextFilter, hostContextFilter } from '../../filters/HostContextFilter';
import { hostedAccountFilter } from '../../filters/HostedAccountFilter';
import { Pagination } from '../../filters/Pagination';
import type { DashboardSectionProps } from '../../types';
import { DefinitionTooltip } from '../reports/DefinitionTooltip';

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
import { hostDashboardExpensesQuery, hostDashboardMetadataQuery } from './queries';
import ScheduledExpensesBanner from './ScheduledExpensesBanner';

const filterSchema = commonSchema.extend({
  account: z.string().optional(),
  hostContext: hostContextFilter.schema,
  kycStatus: expenseKYCStatusFilter.schema,
});

type FilterValues = z.infer<typeof filterSchema>;

type FilterMeta = CommonFilterMeta & {
  hostSlug: string;
  hostedAccounts?: Array<AccountHoverCardFieldsFragment>;
  expenseTags?: string[];
  includeUncategorized?: boolean;
};

const toVariables: Partial<FiltersToVariables<FilterValues, HostDashboardExpensesQueryVariables, FilterMeta>> = {
  ...commonToVariables,
  limit: (value, key) => ({ [key]: value * 2 }), // Times two for the lazy pagination
  account: hostedAccountFilter.toVariables,
  kycStatus: expenseKYCStatusFilter.toVariables,
};

const filters: FilterComponentConfigs<FilterValues, FilterMeta> = {
  ...commonFilters,
  account: hostedAccountFilter.filter,
  tag: expenseTagFilter.filter,
  kycStatus: expenseKYCStatusFilter.filter,
};

/**
 * Refetch the list after a process action. We deliberately don't patch the Apollo cache manually:
 * the status filter can contain meta statuses (e.g. READY_TO_PAY, ON_HOLD) that can't be reliably
 * evaluated client-side against the expense's new status.
 */
const onExpenseUpdate = ({
  refetchMetaData,
  refetchPipeline,
  refetchList,
  action,
}: {
  refetchMetaData: () => void;
  refetchPipeline?: () => void;
  refetchList?: () => void;
  action?: string;
}) => {
  refetchMetaData(); // Refetch the metadata to update the view counts
  if (shouldRefetchExpensePipeline(action)) {
    refetchPipeline?.();
  }
  refetchList?.();
};

const ROUTE_PARAMS = ['slug', 'section'];

const PayDisbursements = ({ accountSlug: hostSlug }: DashboardSectionProps) => {
  const router = useRouter();
  const intl = useIntl();
  const client = useApolloClient();
  const query = router.query;
  const { account } = React.useContext(DashboardContext);

  const pageRoute = `/dashboard/${hostSlug}/pay-disbursements`;

  // Konami Code
  useKeyboardSequence({
    sequence: [
      ARROW_UP_KEY,
      ARROW_UP_KEY,
      ARROW_DOWN_KEY,
      ARROW_DOWN_KEY,
      ARROW_LEFT_KEY,
      ARROW_RIGHT_KEY,
      ARROW_LEFT_KEY,
      ARROW_RIGHT_KEY,
      B,
      A,
    ],
    callback: () => {
      new Audio('/static/sounds/super.mp3').play();
    },
  });

  const views: Views<FilterValues> = useMemo(
    () => [
      {
        label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
        filter: {},
        id: 'all',
      },
      {
        label: intl.formatMessage({ id: 'expenses.ready', defaultMessage: 'Ready to pay' }),
        filter: { status: [ExpenseStatusFilter.READY_TO_PAY], sort: { field: 'CREATED_AT', direction: 'ASC' } },
        id: 'ready_to_pay',
      },
      {
        label: intl.formatMessage({ defaultMessage: 'Unreplied', id: 'k9Y5So' }),
        filter: {
          lastCommentBy: [LastCommentBy.NON_HOST_ADMIN],
          status: [
            ExpenseStatusFilter.APPROVED,
            ExpenseStatusFilter.ERROR,
            ExpenseStatusFilter.INCOMPLETE,
            ExpenseStatusFilter.ON_HOLD,
          ],
        },
        id: 'unreplied',
      },
      {
        label: intl.formatMessage({ id: 'expense.batched', defaultMessage: 'Batched' }),
        filter: {
          status: [ExpenseStatusFilter.SCHEDULED_FOR_PAYMENT],
          sort: { field: 'CREATED_AT', direction: 'ASC' },
        },
        id: 'scheduled_for_payment',
      },
      {
        label: intl.formatMessage({ defaultMessage: 'On hold', id: 'bLx/Q9' }),
        filter: { status: [ExpenseStatusFilter.ON_HOLD], sort: { field: 'CREATED_AT', direction: 'ASC' } },
        id: 'on_hold',
      },
      {
        label: intl.formatMessage({ defaultMessage: 'Incomplete', id: 'kHwKVg' }),
        filter: { status: [ExpenseStatusFilter.INCOMPLETE], sort: { field: 'CREATED_AT', direction: 'ASC' } },
        id: 'incomplete',
      },
      {
        label: intl.formatMessage({ id: 'Error', defaultMessage: 'Error' }),
        filter: { status: [ExpenseStatusFilter.ERROR], sort: { field: 'CREATED_AT', direction: 'ASC' } },
        id: 'error',
      },
    ],
    [intl],
  );

  const hasKycFeature = isFeatureEnabled(account, FEATURES.KYC);

  const effectiveFilters = useMemo(() => {
    return hasKycFeature ? filters : omit(filters, 'kycStatus');
  }, [hasKycFeature]);

  const queryFilter = useQueryFilter({
    schema: filterSchema,
    toVariables,
    defaultFilterValues: views[1].filter,
    filters: effectiveFilters,
    meta: {
      currency: account.currency,
      hostSlug: hostSlug,
      includeUncategorized: true,
      accountingCategoryKinds: ExpenseAccountingCategoryKinds,
    },
    views,
    skipFiltersOnReset: ['hostContext'],
  });

  const { data: metaData, refetch: refetchMetaData } = useQuery<
    HostDashboardMetadataQuery,
    HostDashboardMetadataQueryVariables
  >(hostDashboardMetadataQuery, {
    variables: {
      hostSlug,
      hostContext: queryFilter.values.hostContext,
    },
    fetchPolicy: 'cache-and-network',
  });

  const viewsWithCount: Views<FilterValues> = useMemo(
    () =>
      views.map(view => ({
        ...view,
        // The view ids are aliases of the metadata query (there's no `all` one), and the API never returns a null count
        count: metaData?.[view.id as Exclude<keyof HostDashboardMetadataQuery, '__typename'>]?.totalCount as
          number | undefined,
      })),
    [views, metaData],
  );

  const variables = {
    hostSlug,
    ...queryFilter.variables,
    fetchGrantHistory: false,
  } as HostDashboardExpensesQueryVariables; // The filters schema has defaults for `limit` and `offset`

  const expenses = useQuery<HostDashboardExpensesQuery, HostDashboardExpensesQueryVariables>(
    hostDashboardExpensesQuery,
    {
      variables,
      // Revalidate on mount so newly submitted expenses appear without a manual refresh
      fetchPolicy: 'cache-and-network',
    },
  );

  const paginatedExpenses = useLazyGraphQLPaginatedResults<
    NonNullable<NonNullable<HostDashboardExpensesQuery['expenses']['nodes']>[number]>
  >(expenses, 'expenses');
  const { data, error, loading } = expenses;

  const refetchPipeline = useCallback(() => {
    refetchExpensePipelineOverview(client, { slug: hostSlug, currency: account?.currency });
  }, [client, hostSlug, account?.currency]);

  const refetchAfterExpenseChange = useCallback(() => {
    void expenses.refetch();
    void refetchMetaData();
    refetchPipeline();
  }, [expenses, refetchMetaData, refetchPipeline]);

  const getQueryParams = (newParams: ParsedUrlQueryInput) => {
    return omitBy({ ...query, ...newParams }, (value, key) => !value || ROUTE_PARAMS.includes(key));
  };

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-4">
            <FormattedMessage defaultMessage="Pay Disbursements" id="El6h63" />
            <HostContextFilter
              value={queryFilter.values.hostContext}
              onChange={val => queryFilter.setFilter('hostContext', val)}
              intl={intl}
            />
          </div>
        }
        description={
          <FormattedMessage
            defaultMessage="Review, process and disburse payment and grant requests that are <DefinitionTooltip>ready to pay</DefinitionTooltip>."
            id="AJOacS"
            values={{
              DefinitionTooltip: parts => (
                <DefinitionTooltip
                  key="definition"
                  definition={
                    <FormattedMessage
                      defaultMessage="Requests that have been approved and can be covered by existing funds"
                      id="ReadyToPayDefinition"
                    />
                  }
                >
                  {parts}
                </DefinitionTooltip>
              ),
            }}
          />
        }
      />
      <ExpensePipelineOverview
        host={{ id: account.id, slug: hostSlug, currency: account.currency }}
        onBatchPaySuccess={refetchAfterExpenseChange}
      />
      <ScheduledExpensesBanner
        hostSlug={hostSlug}
        onSubmit={refetchAfterExpenseChange}
        secondButton={
          !(
            queryFilter.values.status?.includes(ExpenseStatusFilter.SCHEDULED_FOR_PAYMENT) &&
            queryFilter.values.status?.length === 1 &&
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
          <ExpensesList
            isLoading={loading && !data}
            host={data?.host}
            nbPlaceholders={paginatedExpenses.limit}
            expenses={paginatedExpenses.nodes}
            view="admin"
            onProcess={action => {
              onExpenseUpdate({
                refetchMetaData,
                refetchPipeline,
                refetchList: () => void expenses.refetch(),
                action,
              });
            }}
            useDrawer
            openExpenseLegacyId={Number(router.query.openExpenseId)}
            setOpenExpenseLegacyId={(legacyId, attachmentUrl) => {
              router.push(
                {
                  pathname: pageRoute,
                  query: getQueryParams({ ...query, openExpenseId: legacyId, attachmentUrl }),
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
  );
};

export default PayDisbursements;
