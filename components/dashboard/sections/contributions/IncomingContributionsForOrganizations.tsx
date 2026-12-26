import React, { useContext } from 'react';
import { useQuery } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { Views } from '../../../../lib/filters/filter-types';
import { gql } from '../../../../lib/graphql/helpers';
import { AccountOrdersFilter, OppositeAccountScope, OrderStatus } from '../../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { isMulti } from '@/lib/filters/schemas';
import type {
  AccountHoverCardFieldsFragment,
  DashboardOrdersQuery,
  DashboardOrdersQueryVariables,
  HostFinancialContributionsMetadataQuery,
  HostFinancialContributionsMetadataQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { PREVIEW_FEATURE_KEYS } from '@/lib/preview-features';

import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { HostContextFilter, hostContextFilter } from '../../filters/HostContextFilter';
import { hostedAccountsFilter } from '../../filters/HostedAccountFilter';
import type { DashboardSectionProps } from '../../types';

import ContributionsTable, { defaultVisibility } from './ContributionsTable';
import type { FilterMeta } from './filters';
import { ContributionAccountingCategoryKinds, filters, schema as baseSchema, toVariables } from './filters';
import { PausedIncomingContributionsMessage } from './PausedIncomingContributionsMessage';
import { dashboardOrdersQuery } from './queries';

enum ContributionsTab {
  ALL = 'ALL',
  DISPUTED = 'DISPUTED',
  ERROR = 'ERROR',
  IN_REVIEW = 'IN_REVIEW',
  PAUSED = 'PAUSED',
}

const hostFinancialContributionsMetadataQuery = gql`
  query HostFinancialContributionsMetadata(
    $slug: String!
    $hostContext: HostContext
    $oppositeAccountScope: OppositeAccountScope
  ) {
    account(slug: $slug) {
      id
      slug
      name
      type
      settings
      imageUrl
      currency
      ... on AccountWithHost {
        host {
          id
          slug
          name
          imageUrl
          type
          hostFeePercent
        }
      }
      DISPUTED: orders(
        filter: INCOMING
        status: [DISPUTED]
        includeIncognito: true
        hostContext: $hostContext
        oppositeAccountScope: $oppositeAccountScope
      ) {
        totalCount
      }
      IN_REVIEW: orders(
        filter: INCOMING
        status: [IN_REVIEW]
        includeIncognito: true
        hostContext: $hostContext
        oppositeAccountScope: $oppositeAccountScope
      ) {
        totalCount
      }
      ERROR: orders(
        filter: INCOMING
        status: [ERROR]
        includeIncognito: true
        hostContext: $hostContext
        oppositeAccountScope: $oppositeAccountScope
      ) {
        totalCount
      }
      PAUSED: orders(
        filter: INCOMING
        status: [PAUSED]
        includeIncognito: true
        hostContext: $hostContext
        oppositeAccountScope: $oppositeAccountScope
      ) {
        totalCount
      }
    }
  }
`;

/** How many contributions are counted after the current page, to know how many pages to offer */
const MAX_COUNTED_CONTRIBUTIONS_AHEAD = 10_000;

const schema = baseSchema.extend({
  hostContext: hostContextFilter.schema,
  hostedAccounts: isMulti(z.string()).optional(),
});

export default function IncomingContributionsForOrganizations({ accountSlug }: DashboardSectionProps) {
  const intl = useIntl();
  const { account } = useContext(DashboardContext);
  const { LoggedInUser } = useLoggedInUser();
  const hasIncomingOutgoingReorg = LoggedInUser?.hasPreviewFeatureEnabled(
    PREVIEW_FEATURE_KEYS.SIDEBAR_REORG_INCOMING_OUTGOING,
  );

  const views: Views<z.infer<typeof schema>> = [
    {
      id: ContributionsTab.ALL,
      label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
      filter: {},
    },
    {
      id: ContributionsTab.DISPUTED,
      label: intl.formatMessage({ defaultMessage: 'Disputed', id: 'X1pwhF' }),
      filter: {
        status: [OrderStatus.DISPUTED],
      },
    },
    {
      id: ContributionsTab.IN_REVIEW,
      label: intl.formatMessage({ id: 'order.in_review', defaultMessage: 'In Review' }),
      filter: {
        status: [OrderStatus.IN_REVIEW],
      },
    },
    {
      id: ContributionsTab.PAUSED,
      label: intl.formatMessage({ defaultMessage: 'Paused', id: 'C2iTEH' }),
      filter: {
        status: [OrderStatus.PAUSED],
      },
    },
    {
      id: ContributionsTab.ERROR,
      label: intl.formatMessage({ defaultMessage: 'Error', id: 'Error' }),
      filter: {
        status: [OrderStatus.ERROR],
      },
    },
  ];

  const filterMeta: FilterMeta & {
    hostedAccounts?: Array<AccountHoverCardFieldsFragment>;
  } = {
    currency: account.currency,
    accountSlug: account.slug,
    hostSlug: account.isHost ? account.slug : undefined,
    includeUncategorized: true,
    accountingCategoryKinds: ContributionAccountingCategoryKinds,
    manualPaymentProviders: account.manualPaymentProviders ?? account.host?.manualPaymentProviders ?? undefined,
  };

  const queryFilter = useQueryFilter<typeof schema, DashboardOrdersQueryVariables, typeof filterMeta>({
    schema,
    toVariables: {
      ...toVariables,
      hostedAccounts: hostedAccountsFilter.toVariables,
    },
    meta: filterMeta,
    views,
    filters: { ...filters, hostedAccounts: hostedAccountsFilter.filter },
    skipFiltersOnReset: ['hostContext'],
  });

  const { data: metadata, refetch: refetchMetadata } = useQuery<
    HostFinancialContributionsMetadataQuery,
    HostFinancialContributionsMetadataQueryVariables
  >(hostFinancialContributionsMetadataQuery, {
    variables: {
      slug: accountSlug,
      hostContext: account.hasHosting ? queryFilter.values.hostContext : undefined,
      ...(hasIncomingOutgoingReorg && { oppositeAccountScope: OppositeAccountScope.EXTERNAL }),
    },

    fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
  });

  const { data, loading, error, refetch } = useQuery<DashboardOrdersQuery, DashboardOrdersQueryVariables>(
    dashboardOrdersQuery,
    {
      variables: {
        slug: accountSlug,
        filter: AccountOrdersFilter.INCOMING,
        ...(hasIncomingOutgoingReorg && { oppositeAccountScope: OppositeAccountScope.EXTERNAL }),
        includeIncognito: true,
        ...queryFilter.variables,
        // An exact total takes seconds on hosts with more than a million contributions: only count the pages ahead
        maxTotalCount: queryFilter.values.offset + MAX_COUNTED_CONTRIBUTIONS_AHEAD,
      },

      fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
    },
  );

  const handleRefetch = React.useCallback(() => {
    refetch();
    refetchMetadata();
  }, [refetch, refetchMetadata]);

  const viewsWithCount = views.map(view => ({
    ...view,
    // The view IDs match the aliases of the metadata query, which the API always counts
    count: metadata?.account?.[view.id as Exclude<ContributionsTab, ContributionsTab.ALL>]?.totalCount as
      number | undefined,
  }));

  const currentViewCount = viewsWithCount.find(v => v.id === queryFilter.activeViewId)?.count;
  // The count is `undefined` while loading, which compares as `false`
  const nbPlaceholders = currentViewCount! < queryFilter.values.limit ? currentViewCount : queryFilter.values.limit;

  const orders = data?.account?.orders ?? { nodes: [], totalCount: 0 };
  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={
          <div className="flex flex-1 flex-wrap items-center justify-between gap-4">
            <FormattedMessage id="IncomingContributions" defaultMessage="Incoming Contributions" />
            {account.hasHosting && (
              <HostContextFilter
                value={queryFilter.values.hostContext}
                onChange={val => queryFilter.setFilter('hostContext', val)}
                intl={intl}
              />
            )}
          </div>
        }
        description={
          account.hasHosting ? (
            <FormattedMessage
              defaultMessage="Contributions made to your Organization and Collectives you host."
              id="To33FZ"
            />
          ) : (
            <FormattedMessage defaultMessage="Contributions made to your Organization." id="2IsUyp" />
          )
        }
      />

      <PausedIncomingContributionsMessage accountSlug={accountSlug} />

      <ContributionsTable
        accountSlug={accountSlug}
        queryFilter={queryFilter}
        views={viewsWithCount}
        orders={orders}
        loading={loading}
        nbPlaceholders={nbPlaceholders}
        error={error}
        refetch={handleRefetch}
        columnVisibility={{ ...defaultVisibility, accountingCategory: true }}
      />
    </div>
  );
}
