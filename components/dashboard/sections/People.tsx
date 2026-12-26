import React, { useContext, useEffect } from 'react';
import { gql, useQuery } from '@apollo/client';
import { compact, isEmpty } from 'lodash-es';
import { useRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { FEATURES, isFeatureEnabled } from '@/lib/allowed-features';
import { hasAccountMoneyManagement } from '@/lib/collective';
import type { FilterConfig, FiltersToVariables } from '@/lib/filters/filter-types';
import { integer, isMulti } from '@/lib/filters/schemas';
import type {
  PeopleHostDashboardQuery,
  PeopleHostDashboardQueryVariables,
  PeopleRouterAccountQuery,
  PeopleRouterAccountQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { AccountType, CommunityRelationType } from '@/lib/graphql/types/v2/graphql';
import useQueryFilter from '@/lib/hooks/useQueryFilter';
import { formatCommunityRelation } from '@/lib/i18n/community-relation';
import { getCountryDisplayName, getFlagEmoji } from '@/lib/i18n/countries';
import { sortSelectOptions } from '@/lib/utils';

import { IndividualKYCStatus } from '@/components/kyc/IndividualKYCStatus';

import Avatar from '../../Avatar';
import { CopyID } from '../../CopyId';
import FormattedMoneyAmount from '../../FormattedMoneyAmount';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';
import { actionsColumn, DataTable } from '../../table/DataTable';
import type { ColumnDef } from '../../table/tableFeatures';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../ui/Tooltip';
import { DashboardContext } from '../DashboardContext';
import DashboardHeader from '../DashboardHeader';
import { EmptyResults } from '../EmptyResults';
import ExportContributorsCSVButton from '../ExportContributorsCSVButton';
import { makeAmountWithYearFilter } from '../filters/AmountFilter/AmountWithYearFilter';
import ComboSelectFilter from '../filters/ComboSelectFilter';
import { Filterbar } from '../filters/Filterbar';
import { hostedAccountFilter } from '../filters/HostedAccountFilter';
import { Pagination } from '../filters/Pagination';
import { searchFilter } from '../filters/SearchFilter';
import { buildSortFilter } from '../filters/SortFilter';
import { isTaxFormsFeatureEnabled } from '../menu-items';
import type { DashboardSectionProps } from '../types';
import { makePushSubpath, makeReplaceSubpath } from '../utils';

import { AccountDetails } from './community/AccountDetail';
import { usePersonActions } from './community/common';
import { blockedFilter, missingInformationFilter } from './community/filters';
import { peopleHostDashboardQuery } from './community/queries';

const totalContributedFilter = makeAmountWithYearFilter(
  'totalContributed',
  defineMessage({ defaultMessage: 'Total Contributed', id: 'TotalContributed' }),
);

const totalExpendedFilter = makeAmountWithYearFilter(
  'totalExpended',
  defineMessage({ defaultMessage: 'Total Expended', id: 'TotalExpended' }),
);

const RelationTypeSchema = isMulti(z.nativeEnum(CommunityRelationType)).optional();
const relationTypeFilter: FilterConfig<z.infer<typeof RelationTypeSchema>> = {
  schema: RelationTypeSchema,
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Relation Type', id: 'fRdYMV' }),
    Component: ({ valueRenderer, intl, ...props }) => (
      <ComboSelectFilter
        isMulti
        options={Object.values(CommunityRelationType)
          .map(value => ({ label: valueRenderer!({ intl, value }), value }))
          .sort(sortSelectOptions)}
        {...props}
      />
    ),
    valueRenderer: ({ intl, value }) => {
      return formatCommunityRelation(intl!, value!);
    },
  },
};

type PersonRow = NonNullable<NonNullable<NonNullable<PeopleHostDashboardQuery['community']>['nodes']>[number]>;

const getColumns = ({ intl, hasKYCFeature }: { intl: IntlShape; hasKYCFeature: boolean }) => {
  const account: ColumnDef<PersonRow> = {
    accessorKey: 'account',
    header: intl.formatMessage({ defaultMessage: 'Account', id: 'TwyMau' }),
    meta: {
      className: 'max-w-64',
    },
    cell: ({ row }) => {
      const account = row.original;
      const legalName = account.legalName !== account.name && account.legalName;
      return (
        <div className="flex items-center text-nowrap">
          <Avatar size={24} collective={account} />
          <span className="ml-2 truncate">{account.name || account.slug}</span>

          {legalName && <span className="ml-1 truncate text-muted-foreground">{`(${legalName})`}</span>}
        </div>
      );
    },
  };

  const email: ColumnDef<PersonRow> = {
    accessorKey: 'email',
    header: intl.formatMessage({ defaultMessage: 'Email', id: 'Email' }),
    meta: {
      className: 'max-w-64',
    },
    cell: ({ cell }) => {
      const email = cell.getValue() as string | null | undefined; // the accessor's field
      return email ? (
        <div className="flex items-center gap-1">
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <div className="max-w-[250px] truncate text-xs">{email}</div>
            </TooltipTrigger>
            <TooltipContent>
              <div className="max-w-sm break-all">{email}</div>
            </TooltipContent>
          </Tooltip>
          <CopyID
            value={email}
            tooltipLabel={intl.formatMessage({ defaultMessage: 'Copy to clipboard', id: 'Clipboard.Copy' })}
            className="shrink-0"
            stopEventPropagation
            toastOnCopy
          />
        </div>
      ) : (
        <span className="text-muted-foreground">—</span>
      );
    },
  };

  const country: ColumnDef<PersonRow> = {
    accessorKey: 'country',
    header: intl.formatMessage({ defaultMessage: 'Country', id: 'collective.country.label' }),
    cell: ({ row }) => {
      const account = row.original;
      const location = 'location' in account ? account.location : undefined;
      return (
        <span className="text-sm whitespace-nowrap">
          {location?.country ? (
            <React.Fragment>
              {getFlagEmoji(location.country)} {getCountryDisplayName(intl, location.country)}
            </React.Fragment>
          ) : (
            <span className="text-muted-foreground">—</span>
          )}
        </span>
      );
    },
  };

  const relations: ColumnDef<PersonRow> = {
    accessorKey: 'relations',
    header: intl.formatMessage({ defaultMessage: 'Roles', id: 'c35gM5' }),
    cell: ({ row }) => {
      const account = row.original;
      const relations =
        account?.communityStats?.relations?.filter(
          (relation, _, relations) =>
            !(relation === CommunityRelationType.EXPENSE_SUBMITTER && relations.includes(CommunityRelationType.PAYEE)),
        ) || [];
      return (
        <div className="flex flex-wrap gap-1 align-middle">
          {relations.map(role => (
            <div
              key={role}
              className="inline-flex items-center gap-0.5 rounded-md bg-transparent px-2 py-1 align-middle text-xs font-medium text-nowrap text-muted-foreground ring-1 ring-slate-300 ring-inset"
            >
              {formatCommunityRelation(intl, role!)}
            </div>
          ))}
        </div>
      );
    },
  };

  const expenses: ColumnDef<PersonRow> = {
    accessorKey: 'expenses',
    header: intl.formatMessage({ defaultMessage: 'Total Expenses', id: 'TotalExpenses' }),
    cell: ({ row }) => {
      const account = row.original;
      const summary = account?.communityStats?.transactionSummary?.find(s => s.kind === 'ALL');
      const total = summary?.debitTotal;
      const count = summary?.debitCount || 0;

      if (!total || count === 0) {
        return <span className="text-muted-foreground">—</span>;
      }

      return (
        <div className="text-sm">
          <FormattedMoneyAmount
            amount={Math.abs(total.valueInCents!)}
            currency={total.currency}
            showCurrencyCode={false}
          />
          <span className="ml-1 text-muted-foreground">({count})</span>
        </div>
      );
    },
  };

  const contributions: ColumnDef<PersonRow> = {
    accessorKey: 'contributions',
    header: intl.formatMessage({ defaultMessage: 'Total Contributions', id: 'TotalContributions' }),
    cell: ({ row }) => {
      const account = row.original;
      const summary = account?.communityStats?.transactionSummary?.find(s => s.kind === 'ALL');
      const total = summary?.creditTotal;
      const count = summary?.creditCount || 0;

      if (!total || count === 0) {
        return <span className="text-muted-foreground">—</span>;
      }

      return (
        <div className="text-sm">
          <FormattedMoneyAmount
            amount={Math.abs(total.valueInCents!)}
            currency={total.currency}
            showCurrencyCode={false}
          />
          <span className="ml-1 text-muted-foreground">({count})</span>
        </div>
      );
    },
  };

  let kycColumn: ColumnDef<PersonRow> | null = null;
  if (hasKYCFeature) {
    kycColumn = {
      accessorKey: 'kycStatus',
      header: 'KYC',
      cell: ({ row }) => {
        // Rows always carry `kycStatus` when the KYC column is shown
        return <IndividualKYCStatus kycStatus={('kycStatus' in row.original ? row.original.kycStatus : undefined)!} />;
      },
    };
  }

  return compact<ColumnDef<PersonRow>>([
    account,
    email,
    kycColumn,
    country,
    relations,
    expenses,
    contributions,
    actionsColumn,
  ]);
};

enum ContributorsTab {
  ALL = 'ALL',
  ADMINS = 'ADMINS',
  CONTRIBUTORS = 'CONTRIBUTORS',
  EXPENSE_SUBMITTERS = 'EXPENSE_SUBMITTERS',
  PAYEE = 'PAYEE',
  BLOCKED = 'BLOCKED',
}

const PAGE_SIZE = 20;

const sortFilter = buildSortFilter({
  fieldSchema: z.enum(['NAME', 'CREATED_AT', 'TOTAL_CONTRIBUTED', 'TOTAL_EXPENDED']),
  defaultValue: {
    field: 'NAME',
    direction: 'ASC',
  },
  i18nCustomLabels: {
    CREATED_AT: defineMessage({
      defaultMessage: 'Created',
      id: 'created',
    }),
  },
});

const schema = z.object({
  limit: integer.default(PAGE_SIZE),
  offset: integer.default(0),
  orderBy: sortFilter.schema,
  relation: relationTypeFilter.schema,
  missingInformation: missingInformationFilter.schema,
  isBlocked: blockedFilter.schema,
  searchTerm: searchFilter.schema,
  account: z.string().optional(),
  totalContributed: totalContributedFilter.schema,
  totalExpended: totalExpendedFilter.schema,
});
const toVariables: Partial<FiltersToVariables<z.infer<typeof schema>, PeopleHostDashboardQueryVariables>> = {
  account: hostedAccountFilter.toVariables,
  totalContributed: totalContributedFilter.toVariables,
  totalExpended: totalExpendedFilter.toVariables,
  orderBy: sortFilter.toVariables,
};
const filters = {
  orderBy: sortFilter.filter,
  // Keep the (static) search first: the filterbar order follows the keys of this object when the page is re-mounted
  searchTerm: searchFilter.filter,
  relation: relationTypeFilter.filter,
  account: hostedAccountFilter.filter,
  totalContributed: totalContributedFilter.filter,
  totalExpended: totalExpendedFilter.filter,
  missingInformation: missingInformationFilter.filter,
  isBlocked: blockedFilter.filter,
};

type ContributorsProps = DashboardSectionProps;

const PeopleDashboard = ({ accountSlug }: ContributorsProps) => {
  const intl = useIntl();
  const router = useRouter();
  const { account } = useContext(DashboardContext);
  const pushSubpath = makePushSubpath(router);

  const views = [
    {
      id: ContributorsTab.ALL,
      label: intl.formatMessage({ defaultMessage: 'All', id: 'All' }),
      filter: {},
    },
    {
      id: ContributorsTab.ADMINS,
      label: intl.formatMessage({ defaultMessage: 'Collective Admins', id: 'Update.notify.hostedCollectiveAdmins' }),
      filter: { relation: [CommunityRelationType.ADMIN] },
    },
    {
      id: ContributorsTab.CONTRIBUTORS,
      label: intl.formatMessage({ defaultMessage: 'Financial Contributors', id: 'FinancialContributors' }),
      filter: { relation: [CommunityRelationType.CONTRIBUTOR] },
    },
    {
      id: ContributorsTab.EXPENSE_SUBMITTERS,
      label: intl.formatMessage({ defaultMessage: 'Expense Submitters', id: 'ExpenseSubmitters' }),
      filter: { relation: [CommunityRelationType.EXPENSE_SUBMITTER] },
    },
    {
      id: ContributorsTab.PAYEE,
      label: intl.formatMessage({ defaultMessage: 'Payees', id: 'Payees' }),
      filter: { relation: [CommunityRelationType.PAYEE] },
    },
    {
      id: ContributorsTab.BLOCKED,
      label: intl.formatMessage({ defaultMessage: 'Blocked', id: 'HostBlock.Badge' }),
      filter: { isBlocked: true },
    },
  ];

  const queryFilter = useQueryFilter<typeof schema, PeopleHostDashboardQueryVariables>({
    views,
    schema,
    toVariables,
    filters,
    meta: { hostSlug: accountSlug, currency: account?.currency, supportsTaxForm: isTaxFormsFeatureEnabled(account) },
  });

  const {
    data,
    loading: queryLoading,
    error: queryError,
  } = useQuery<PeopleHostDashboardQuery, PeopleHostDashboardQueryVariables>(peopleHostDashboardQuery, {
    variables: {
      slug: accountSlug,
      ...queryFilter.variables,
    } as PeopleHostDashboardQueryVariables, // the schema has defaults for the pagination
  });

  // The collection has no null entries
  const contributors = (data?.community?.nodes || []) as PersonRow[];
  const loading = queryLoading;
  const error = queryError;

  const { account: dashboardAccount } = useContext(DashboardContext);
  const hasMoneyManagement = hasAccountMoneyManagement(account);
  const hasHosting = account.hasHosting;

  const hasKYCFeature = isFeatureEnabled(dashboardAccount, FEATURES.KYC);

  const getActions = usePersonActions({ accountSlug, hasKYCFeature });

  const columns = React.useMemo(
    () => getColumns({ intl, hasKYCFeature }),
    [intl, queryFilter.activeViewId, hasKYCFeature],
  );

  return (
    <div className="flex flex-col gap-4">
      <DashboardHeader
        title={<FormattedMessage id="People" defaultMessage="People" />}
        description={
          <FormattedMessage id="People.Description" defaultMessage="People that interacted with your organization." />
        }
        actions={
          hasMoneyManagement &&
          !hasHosting && (
            <ExportContributorsCSVButton
              accountSlug={accountSlug}
              label={<FormattedMessage id="People.ExportCSV" defaultMessage="Export Contributors" />}
            />
          )
        }
      />
      <Filterbar {...queryFilter} hideCounts />
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && contributors.length === 0 ? (
        <EmptyResults hasFilters={queryFilter.hasFilters} onResetFilters={() => queryFilter.resetFilters({})} />
      ) : (
        <div className="flex flex-col gap-4">
          <DataTable<PersonRow>
            loading={loading}
            columns={columns}
            data={contributors}
            nbPlaceholders={queryFilter.values?.limit || 10}
            onClickRow={row => {
              pushSubpath(row.original.publicId as string);
            }}
            mobileTableView
            getActions={getActions}
          />
          <Pagination queryFilter={queryFilter} hasMore={contributors.length === queryFilter.values?.limit} />
        </div>
      )}
    </div>
  );
};

const peopleRouterAccountQuery = gql`
  query PeopleRouterAccount($id: String!) {
    account(id: $id) {
      id
      mainProfile {
        id
        publicId
      }
    }
  }
`;

const PeopleRouter = ({ accountSlug, subpath }: ContributorsProps) => {
  const router = useRouter();
  const pushSubpath = makePushSubpath(router);
  const replaceSubpath = makeReplaceSubpath(router);
  const id = subpath![0];
  const { account } = useContext(DashboardContext);

  const { data: accountData } = useQuery<PeopleRouterAccountQuery, PeopleRouterAccountQueryVariables>(
    peopleRouterAccountQuery,
    {
      variables: { id },
      skip: isEmpty(id),
    },
  );

  useEffect(() => {
    const mainProfilePublicId = accountData?.account?.mainProfile?.publicId;
    if (mainProfilePublicId && mainProfilePublicId !== id) {
      replaceSubpath(mainProfilePublicId);
    }
  }, [accountData, replaceSubpath, id]);

  if (!isEmpty(id)) {
    return (
      <div className="h-full">
        <AccountDetails
          account={{ id: subpath![0] }}
          host={account}
          onClose={() => pushSubpath('')}
          expectedAccountType={AccountType.INDIVIDUAL}
        />
      </div>
    );
  }

  return <PeopleDashboard accountSlug={accountSlug} subpath={subpath} />;
};

export default PeopleRouter;
