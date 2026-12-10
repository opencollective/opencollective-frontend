import React from 'react';
import { useQuery } from '@apollo/client';
import { defineMessage, FormattedMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentConfigs, FiltersToVariables } from '../../../../lib/filters/filter-types';
import { integer, isMulti } from '../../../../lib/filters/schemas';
import { gql } from '../../../../lib/graphql/helpers';
import type { HostTaxFormsQuery, HostTaxFormsQueryVariables } from '../../../../lib/graphql/types/v2/graphql';
import { LegalDocumentRequestStatus } from '../../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { i18nLegalDocumentStatus } from '../../../../lib/i18n/legal-document';
import { sortSelectOptions } from '../../../../lib/utils';
import { FEATURES, requiresUpgrade } from '@/lib/allowed-features';

import { UpgradePlanCTA } from '@/components/platform-subscriptions/UpgradePlanCTA';

import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { EmptyResults } from '../../EmptyResults';
import { accountFilter } from '../../filters/AccountFilter';
import ComboSelectFilter from '../../filters/ComboSelectFilter';
import { dateFilter } from '../../filters/DateFilter';
import { dateToVariables } from '../../filters/DateFilter/schema';
import { Filterbar } from '../../filters/Filterbar';
import { orderByFilter } from '../../filters/OrderFilter';
import { Pagination } from '../../filters/Pagination';
import { searchFilter } from '../../filters/SearchFilter';
import type { DashboardSectionProps } from '../../types';

import { useLegalDocumentActions } from './actions';
import LegalDocumentDrawer from './LegalDocumentDrawer';
import LegalDocumentsTable from './LegalDocumentsTable';

export const legalDocumentFieldsFragment = gql`
  fragment LegalDocumentFields on LegalDocument {
    id
    publicId
    year
    type
    status
    service
    requestedAt
    updatedAt
    documentLink
    isExpired
    account {
      id
      name
      slug
      type
      imageUrl(height: 128)
    }
  }
`;

const hostDashboardTaxFormsQuery = gql`
  query HostTaxForms(
    $hostSlug: String!
    $limit: Int!
    $offset: Int!
    $account: [AccountReferenceInput]
    $status: [LegalDocumentRequestStatus]
    $orderBy: ChronologicalOrderInput
    $searchTerm: String
    $requestedAtFrom: DateTime
    $requestedAtTo: DateTime
  ) {
    host(slug: $hostSlug) {
      id
      legacyId
      slug
      taxForms: hostedLegalDocuments(
        limit: $limit
        offset: $offset
        account: $account
        type: US_TAX_FORM
        status: $status
        orderBy: $orderBy
        searchTerm: $searchTerm
        requestedAtFrom: $requestedAtFrom
        requestedAtTo: $requestedAtTo
      ) {
        totalCount
        nodes {
          ...LegalDocumentFields
        }
      }
    }
  }
  ${legalDocumentFieldsFragment}
`;

const NB_LEGAL_DOCUMENTS_DISPLAYED = 10;

const requestedAtDateFilter = {
  ...dateFilter,
  toVariables: (value: z.infer<typeof dateFilter.schema>) => dateToVariables(value, 'requestedAt'),
  filter: {
    ...dateFilter.filter,
    labelMsg: defineMessage({ id: 'LegalDocument.RequestedAt', defaultMessage: 'Requested at' }),
  },
};

const schema = z.object({
  limit: integer.default(NB_LEGAL_DOCUMENTS_DISPLAYED),
  offset: integer.default(0),
  account: accountFilter.schema,
  orderBy: orderByFilter.schema,
  searchTerm: searchFilter.schema,
  requestedAt: requestedAtDateFilter.schema,
  status: isMulti(z.nativeEnum(LegalDocumentRequestStatus)).optional(),
});

const toVariables: Partial<FiltersToVariables<z.infer<typeof schema>, HostTaxFormsQueryVariables>> = {
  account: accountFilter.toVariables,
  orderBy: orderByFilter.toVariables,
  searchTerm: searchFilter.toVariables,
  requestedAt: requestedAtDateFilter.toVariables,
};

const filters: FilterComponentConfigs<z.infer<typeof schema>> = {
  account: accountFilter.filter,
  orderBy: orderByFilter.filter,
  searchTerm: searchFilter.filter,
  requestedAt: requestedAtDateFilter.filter,
  status: {
    labelMsg: defineMessage({ id: 'LegalDocument.Status', defaultMessage: 'Status' }),
    // All renderers pass `intl`, and the filter bar passes this `valueRenderer` to `Component`
    valueRenderer: ({ intl, value }) => i18nLegalDocumentStatus(intl!, value!),
    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(LegalDocumentRequestStatus)
          .map(value => ({ label: valueRenderer!({ intl, value }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
  },
};

const HostDashboardTaxForms = ({ accountSlug: hostSlug }: DashboardSectionProps) => {
  const { account } = React.useContext(DashboardContext);
  const isUpgradeRequired = requiresUpgrade(account, FEATURES.TAX_FORMS);

  const [focusedLegalDocumentId, setFocusedLegalDocumentId] = React.useState<string | null>(null);
  const queryFilter = useQueryFilter({
    filters,
    schema,
    toVariables,
    meta: { hostSlug },
  });
  const { data, error, loading, refetch } = useQuery<HostTaxFormsQuery, Partial<HostTaxFormsQueryVariables>>(
    hostDashboardTaxFormsQuery,
    {
      variables: { hostSlug, ...queryFilter.variables },
    },
  );
  const getActions = useLegalDocumentActions(data?.host, refetch, isUpgradeRequired);

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader title={<FormattedMessage defaultMessage="Tax Forms" id="skSw4d" />} />
      {isUpgradeRequired && <UpgradePlanCTA featureKey="TAX_FORMS" />}
      <Filterbar {...queryFilter} />

      {error ? (
        <MessageBoxGraphqlError error={error} my={4} />
      ) : !loading && !data?.host!.taxForms?.nodes?.length ? (
        <EmptyResults
          hasFilters={queryFilter.hasFilters}
          entityType="TAX_FORM"
          onResetFilters={() => queryFilter.resetFilters({})}
        />
      ) : (
        <React.Fragment>
          <LegalDocumentsTable
            host={data?.host}
            documents={data?.host!.taxForms}
            loading={loading}
            nbPlaceholders={NB_LEGAL_DOCUMENTS_DISPLAYED}
            resetFilters={() => queryFilter.resetFilters({})}
            getActions={getActions}
            onOpen={document => setFocusedLegalDocumentId(document.publicId)}
          />
          {/* `Pagination` handles an `undefined` total while loading */}
          <Pagination queryFilter={queryFilter} total={data?.host?.taxForms?.totalCount as number} />
          {data?.host && (
            <LegalDocumentDrawer
              open={Boolean(focusedLegalDocumentId)}
              host={data.host}
              // Collection nodes are database rows, never `null`
              document={data.host.taxForms.nodes!.find(d => d!.publicId === focusedLegalDocumentId)!}
              onClose={() => setFocusedLegalDocumentId(null)}
              getActions={getActions}
            />
          )}
        </React.Fragment>
      )}
    </div>
  );
};

export default HostDashboardTaxForms;
