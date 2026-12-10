import React from 'react';
import { gql, useQuery } from '@apollo/client';
import type { IntlShape } from 'react-intl';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import type { FilterConfig } from '../../../lib/filters/filter-types';
import { integer, isMulti } from '../../../lib/filters/schemas';
import type {
  DashboardContributorsMetadataQuery,
  DashboardContributorsMetadataQueryVariables,
  DashboardContributorsQuery,
  DashboardContributorsQueryVariables,
} from '../../../lib/graphql/types/v2/graphql';
import { MemberRole } from '../../../lib/graphql/types/v2/graphql';
import useQueryFilter from '../../../lib/hooks/useQueryFilter';
import { capitalize, sortSelectOptions } from '../../../lib/utils';

import Avatar from '../../Avatar';
import DateTime from '../../DateTime';
import LinkCollective from '../../LinkCollective';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';
import { DataTable } from '../../table/DataTable';
import type { ColumnDef } from '../../table/tableFeatures';
import { Span } from '../../Text';
import DashboardHeader from '../DashboardHeader';
import { EmptyResults } from '../EmptyResults';
import ExportContributorsCSVButton from '../ExportContributorsCSVButton';
import ComboSelectFilter from '../filters/ComboSelectFilter';
import { emailFilter } from '../filters/EmailFilter';
import { Filterbar } from '../filters/Filterbar';
import { orderByFilter } from '../filters/OrderFilter';
import { Pagination } from '../filters/Pagination';
import type { DashboardSectionProps } from '../types';

enum FilterMemberRole {
  BACKER = MemberRole.BACKER,
  ATTENDEE = MemberRole.ATTENDEE,
}

const MemberRoleSchema = isMulti(z.nativeEnum(FilterMemberRole)).optional();
const memberRoleFilter: FilterConfig<z.infer<typeof MemberRoleSchema>> = {
  schema: MemberRoleSchema,
  filter: {
    labelMsg: defineMessage({ id: 'members.role.label', defaultMessage: 'Role' }),
    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(FilterMemberRole)
          .map(value => ({ label: valueRenderer!({ intl, value }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    valueRenderer: ({ intl, value }) => {
      const message = { id: `Member.Role.${value}` };
      return intl!.formatMessage(message);
    },
  },
};

type TierOption = { label: React.ReactNode; value: number | string; key: string };

const TierReferenceSchema = z.union([z.coerce.number(), z.literal('__NO_TIER__')]).optional();
const tierFilter: FilterConfig<z.infer<typeof TierReferenceSchema>> = {
  schema: TierReferenceSchema,
  toVariables: value => {
    if (!value) {
      return {};
    } else if (value === '__NO_TIER__') {
      return { tier: null };
    } else {
      return { tier: { legacyId: value } };
    }
  },
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Tier', id: 'b07w+D' }),
    Component: ({ meta, ...props }) => {
      return <ComboSelectFilter options={meta.tierOptions} {...props} />;
    },
    valueRenderer: ({ value, meta }) => {
      if (value === '__NO_TIER__') {
        return meta.tierOptions?.find((tier: TierOption) => tier.value === '__NO_TIER__')?.label ?? 'No tier';
      }
      return meta.tierOptions?.find((tier: TierOption) => tier.value === value)?.label ?? value;
    },
  },
};

enum ContributorsTab {
  ALL = 'ALL',
  BACKERS = 'BACKERS',
}

const PAGE_SIZE = 15;

const dashboardContributorsMetadataQuery = gql`
  query DashboardContributorsMetadata($slug: String!) {
    account(slug: $slug) {
      id
      legacyId
      slug
      name
      type
      settings
      imageUrl
      currency
      ... on AccountWithParent {
        parent {
          id
          slug
        }
      }
      ... on AccountWithContributions {
        tiers {
          nodes {
            id
            legacyId
            name
          }
        }
      }
      ALL: members(role: [BACKER, ATTENDEE]) {
        totalCount
      }
      BACKERS: members(role: [BACKER]) {
        totalCount
      }
    }
  }
`;

const dashboardContributorsQuery = gql`
  query DashboardContributors(
    $slug: String!
    $offset: Int
    $limit: Int
    $role: [MemberRole!]
    $orderBy: ChronologicalOrderInput
    $email: EmailAddress
    $tier: TierReferenceInput
  ) {
    account(slug: $slug) {
      id
      members(role: $role, offset: $offset, limit: $limit, orderBy: $orderBy, email: $email, tier: $tier) {
        totalCount
        nodes {
          id
          role
          tier {
            id
            name
          }
          account {
            id
            slug
            name
            type
          }
          totalDonations {
            currency
            valueInCents
          }
          publicMessage
          description
          since
          createdAt
          updatedAt
        }
      }
    }
  }
`;

type ContributorRow = NonNullable<
  NonNullable<NonNullable<DashboardContributorsQuery['account']>['members']['nodes']>[number]
>;

const getColumns = ({ intl, activeViewId }: { intl: IntlShape; activeViewId: string | undefined }) => {
  const account: ColumnDef<ContributorRow> = {
    accessorKey: 'account',
    header: intl.formatMessage({ defaultMessage: 'Account', id: 'TwyMau' }),
    cell: ({ cell }) => {
      const account = cell.getValue() as ContributorRow['account']; // the accessor's field
      return (
        <LinkCollective collective={account} className="hover:underline" withHoverCard>
          <div className="flex max-w-[200px] items-center">
            <Avatar size={24} collective={account} mr={2} />
            <Span as="span" truncateOverflow>
              {account?.name}
            </Span>
          </div>
        </LinkCollective>
      );
    },
  };

  const since: ColumnDef<ContributorRow> = {
    accessorKey: 'since',
    header: intl.formatMessage({ id: 'user.since.label', defaultMessage: 'Since' }),
    cell: ({ cell }) => {
      const date = cell.getValue() as ContributorRow['since']; // the accessor's field
      return (
        <div className="flex items-center gap-2 truncate">
          <DateTime value={date} dateStyle="medium" timeStyle={undefined} />
        </div>
      );
    },
  };

  const tier: ColumnDef<ContributorRow> = {
    accessorKey: 'tier.name',
    header: intl.formatMessage({ defaultMessage: 'Tier', id: 'b07w+D' }),
    cell: ({ cell }) => {
      const tierName = cell.getValue() as string | null | undefined; // the accessor's field
      return <span>{capitalize(tierName)}</span>;
    },
  };

  const role: ColumnDef<ContributorRow> = {
    accessorKey: 'role',
    header: intl.formatMessage({ id: 'members.role.label', defaultMessage: 'Role' }),
    cell: ({ cell }) => {
      const message = { id: `Member.Role.${cell.getValue()}` };
      return intl.formatMessage(message);
    },
  };

  if (activeViewId === ContributorsTab.ALL) {
    return [account, role, tier, since];
  }

  return [account, tier, since];
};

type ContributorsProps = DashboardSectionProps;

const Contributors = ({ accountSlug }: ContributorsProps) => {
  const intl = useIntl();
  const {
    data: metadata,
    loading: metadataLoading,
    error: metadataError,
  } = useQuery<DashboardContributorsMetadataQuery, DashboardContributorsMetadataQueryVariables>(
    dashboardContributorsMetadataQuery,
    {
      variables: {
        slug: accountSlug,
      },
    },
  );

  const views = [
    {
      id: ContributorsTab.ALL,
      label: intl.formatMessage({ defaultMessage: 'All', id: 'zQvVDJ' }),
      count: metadata?.account?.ALL.totalCount as number | undefined,
      filter: {},
    },
    {
      id: ContributorsTab.BACKERS,
      label: intl.formatMessage({ id: 'ContributorsFilter.Financial', defaultMessage: 'Financial contributors' }),
      count: metadata?.account?.[ContributorsTab.BACKERS]?.totalCount as number | undefined,
      filter: {
        role: [FilterMemberRole.BACKER],
      },
    },
  ];

  // Prepare tier options for the filter
  const tiers = metadata?.account && 'tiers' in metadata.account ? metadata.account.tiers?.nodes : undefined;
  const tierOptions = React.useMemo(() => {
    const options: TierOption[] = [];

    // Add option for contributors without tiers
    options.push({
      label: <i>{intl.formatMessage({ defaultMessage: 'Default (no tier)', id: 'Contributors.NoTier' })}</i>,
      value: '__NO_TIER__',
      key: '__NO_TIER__',
    });

    // Add all available tiers
    if (tiers) {
      tiers.forEach(tier => {
        options.push({ label: tier!.name, value: tier!.legacyId, key: tier!.id });
      });
    }

    return options;
  }, [tiers, intl]);

  const queryFilter = useQueryFilter({
    schema: z.object({
      limit: integer.default(PAGE_SIZE),
      offset: integer.default(0),
      role: memberRoleFilter.schema,
      orderBy: orderByFilter.schema,
      email: emailFilter.schema,
      tierId: tierFilter.schema,
    }),
    views,
    toVariables: {
      orderBy: orderByFilter.toVariables,
      email: emailFilter.toVariables,
      tierId: tierFilter.toVariables,
    },
    filters: {
      role: memberRoleFilter.filter,
      orderBy: orderByFilter.filter,
      email: emailFilter.filter,
      tierId: tierFilter.filter,
    },
    meta: {
      tierOptions,
    },
  });

  const {
    data,
    loading: queryLoading,
    error: queryError,
  } = useQuery<DashboardContributorsQuery, DashboardContributorsQueryVariables>(dashboardContributorsQuery, {
    variables: {
      slug: accountSlug,
      role: [MemberRole.BACKER, MemberRole.ATTENDEE],
      ...queryFilter.variables,
    } as DashboardContributorsQueryVariables, // the `role` filter values are a subset of `MemberRole`
  });

  // The collection has no null entries
  const contributors = (data?.account?.members.nodes || []) as ContributorRow[];
  const loading = metadataLoading || queryLoading;
  const error = metadataError || queryError;

  const columns = React.useMemo(
    () => getColumns({ intl, activeViewId: queryFilter.activeViewId }),
    [intl, queryFilter.activeViewId],
  );
  const currentViewCount = views.find(v => v.id === queryFilter.activeViewId)?.count;
  const nbPlaceholders =
    currentViewCount !== undefined && currentViewCount < queryFilter.values.limit
      ? currentViewCount
      : queryFilter.values.limit;

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage id="Contributors" defaultMessage="Contributors" />}
        actions={<ExportContributorsCSVButton accountSlug={accountSlug} />}
      />

      <Filterbar {...queryFilter} />

      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && contributors.length === 0 ? (
        <EmptyResults hasFilters={queryFilter.hasFilters} onResetFilters={() => queryFilter.resetFilters({})} />
      ) : (
        <div className="flex flex-col gap-4">
          <DataTable
            loading={loading}
            columns={columns}
            data={contributors}
            mobileTableView
            nbPlaceholders={nbPlaceholders}
          />
          <Pagination queryFilter={queryFilter} total={data?.account?.members.totalCount} />
        </div>
      )}
    </div>
  );
};

export default Contributors;
