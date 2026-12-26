import React from 'react';
import { useQuery } from '@apollo/client';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables, Views } from '../../../lib/filters/filter-types';
import { isMulti, limit, offset } from '../../../lib/filters/schemas';
import { gql } from '../../../lib/graphql/helpers';
import type {
  HostVirtualCardRequestsMetaDataQuery,
  HostVirtualCardRequestsMetaDataQueryVariables,
  HostVirtualCardRequestsQuery,
  HostVirtualCardRequestsQueryVariables,
  VirtualCardRequest,
} from '../../../lib/graphql/types/v2/graphql';
import { VirtualCardRequestStatus } from '../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../lib/hooks/useQueryFilter';
import { i18nVirtualCardRequestStatus } from '../../../lib/i18n/virtual-card-request';
import { sortSelectOptions } from '../../../lib/utils';

import { accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import { getI18nLink } from '../../I18nFormatters';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';
import { VirtualCardRequestDrawer } from '../../virtual-card-requests/VirtualCardRequestDrawer';
import { VirtualCardRequestsTable } from '../../virtual-card-requests/VirtualCardRequestsTable';
import { StripeVirtualCardComplianceStatement } from '../../virtual-cards/StripeVirtualCardComplianceStatement';
import DashboardHeader from '../DashboardHeader';
import { EmptyResults } from '../EmptyResults';
import ComboSelectFilter from '../filters/ComboSelectFilter';
import { Filterbar } from '../filters/Filterbar';
import { hostedAccountFilter } from '../filters/HostedAccountFilter';
import { Pagination } from '../filters/Pagination';
import type { DashboardSectionProps } from '../types';

const schema = z.object({
  limit,
  offset,
  account: hostedAccountFilter.schema,
  status: isMulti(z.nativeEnum(VirtualCardRequestStatus)).optional(),
  virtualCardRequest: z.coerce.number().int().optional(),
});

type FilterMeta = {
  hostSlug: string;
};

const toVariables: Partial<
  FiltersToVariables<z.infer<typeof schema>, HostVirtualCardRequestsQueryVariables, FilterMeta>
> = {
  account: hostedAccountFilter.toVariables,
};

const filters: FilterComponentConfigs<z.infer<typeof schema>, FilterMeta> = {
  account: hostedAccountFilter.filter,
  status: {
    labelMsg: defineMessage({ defaultMessage: 'Status', id: 'tzMNF3' }),
    Component: ({ intl, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(VirtualCardRequestStatus)
          .map(value => ({ label: i18nVirtualCardRequestStatus(intl!, value), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    valueRenderer: ({ value, intl }) => i18nVirtualCardRequestStatus(intl!, value!),
  },
};

const hostVirtualCardRequestsMetaDataQuery = gql`
  query HostVirtualCardRequestsMetaData($hostSlug: String!) {
    host(slug: $hostSlug) {
      id
      legacyId
    }
    pending: virtualCardRequests(host: { slug: $hostSlug }, status: [PENDING], limit: 0, offset: 0) {
      totalCount
    }
    approved: virtualCardRequests(host: { slug: $hostSlug }, status: [APPROVED], limit: 0, offset: 0) {
      totalCount
    }
    rejected: virtualCardRequests(host: { slug: $hostSlug }, status: [REJECTED], limit: 0, offset: 0) {
      totalCount
    }
  }
`;

const hostVirtualCardRequestsQuery = gql`
  query HostVirtualCardRequests(
    $hostSlug: String!
    $account: [AccountReferenceInput]
    $status: [VirtualCardRequestStatus]
    $limit: Int!
    $offset: Int!
  ) {
    host(slug: $hostSlug) {
      id
      legacyId
    }
    virtualCardRequests(
      host: { slug: $hostSlug }
      collective: $account
      status: $status
      limit: $limit
      offset: $offset
    ) {
      totalCount
      limit
      offset
      nodes {
        id
        legacyId
        purpose
        notes
        status
        currency
        spendingLimitAmount {
          valueInCents
          currency
        }
        spendingLimitInterval
        createdAt
        account {
          id
          name
          slug
          imageUrl
          ...AccountHoverCardFields
        }
        host {
          id
          name
          slug
          imageUrl
        }
        assignee {
          id
          name
          email
          slug
          imageUrl
          ...AccountHoverCardFields
        }
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

export default function HostVirtualCardRequests({ accountSlug: hostSlug }: DashboardSectionProps) {
  const intl = useIntl();
  const { data: metaData } = useQuery<
    HostVirtualCardRequestsMetaDataQuery,
    HostVirtualCardRequestsMetaDataQueryVariables
  >(hostVirtualCardRequestsMetaDataQuery, {
    variables: { hostSlug },
    errorPolicy: 'all',
  });

  const views: Views<z.infer<typeof schema>> = [
    {
      id: 'pending',
      label: intl.formatMessage({ defaultMessage: 'Pending', id: 'eKEL/g' }),
      filter: {
        status: [VirtualCardRequestStatus.PENDING],
      },
      count: metaData?.pending.totalCount as number | undefined,
    },
    {
      id: 'approved',
      label: intl.formatMessage({ defaultMessage: 'Approved', id: '6XFO/C' }),
      filter: {
        status: [VirtualCardRequestStatus.APPROVED],
      },
      count: metaData?.approved.totalCount as number | undefined,
    },
    {
      id: 'rejected',
      label: intl.formatMessage({ defaultMessage: 'Rejected', id: '5qaD7s' }),
      filter: {
        status: [VirtualCardRequestStatus.REJECTED],
      },
      count: metaData?.rejected?.totalCount as number | undefined,
    },
  ];

  const queryFilter = useQueryFilter({
    filters,
    toVariables,
    schema,
    views,
    meta: { hostSlug },
  });

  const query = useQuery<HostVirtualCardRequestsQuery, HostVirtualCardRequestsQueryVariables>(
    hostVirtualCardRequestsQuery,
    {
      variables: {
        hostSlug,
        ...queryFilter.variables,
      } as HostVirtualCardRequestsQueryVariables, // the schema has defaults for the pagination
      errorPolicy: 'all',
    },
  );

  const error = !query.data?.virtualCardRequests && query.error;
  const loading = query.loading;

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage id="VirtualCardRequests.Title" defaultMessage="Virtual Card Requests" />}
        description={
          <FormattedMessage
            id="Host.VirtualCardRequests.List.Description"
            defaultMessage="Manage virtual card requests made by your hosted collectives. <learnMoreLink>Learn more</learnMoreLink>"
            values={{
              learnMoreLink: getI18nLink({
                href: 'https://documentation.opencollective.com/fiscal-hosts/virtual-cards',
                openInNewTabNoFollow: true,
              }),
            }}
          />
        }
      >
        <StripeVirtualCardComplianceStatement />
      </DashboardHeader>
      <Filterbar {...queryFilter} />

      {error ? (
        <MessageBoxGraphqlError error={error} my={4} />
      ) : !loading && !query.data?.virtualCardRequests?.nodes?.length ? (
        <EmptyResults
          hasFilters={queryFilter.hasFilters}
          entityType="VIRTUAL_CARD_REQUESTS"
          onResetFilters={() => queryFilter.resetFilters({})}
        />
      ) : (
        <React.Fragment>
          <VirtualCardRequestsTable
            // A listed request always has a legacy id
            onSelectedVirtualCardRequest={vcr => queryFilter.setFilter('virtualCardRequest', vcr.legacyId!, false)}
            loading={query.loading}
            // The table only reads the fields selected by the query
            virtualCardRequests={query.data?.virtualCardRequests.nodes as VirtualCardRequest[]}
          />
          <Pagination queryFilter={queryFilter} total={query.data?.virtualCardRequests.totalCount} />

          <VirtualCardRequestDrawer
            hostSlug={hostSlug}
            open={!!queryFilter.values.virtualCardRequest}
            onClose={() => queryFilter.setFilter('virtualCardRequest', undefined, false)}
            // The drawer query is skipped while closed, and it is only open when a request is selected
            virtualCardRequestId={queryFilter.values.virtualCardRequest!}
          />
        </React.Fragment>
      )}
    </div>
  );
}
