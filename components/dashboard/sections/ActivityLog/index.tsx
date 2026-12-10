import React, { useCallback, useMemo } from 'react';
import { useQuery } from '@apollo/client';
import { isEmpty, omit, omitBy } from 'lodash-es';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import type { ParsedUrlQuery, ParsedUrlQueryInput } from 'querystring';
import { FormattedMessage } from 'react-intl';

import { parseDateInterval } from '../../../../lib/date-utils';
import { gql } from '../../../../lib/graphql/helpers';
import type {
  AccountActivityLogQuery,
  AccountActivityLogQueryVariables,
} from '../../../../lib/graphql/types/v2/graphql';

import Container from '../../../Container';
import { Box } from '../../../Grid';
import LoadingPlaceholder from '../../../LoadingPlaceholder';
import MessageBox from '../../../MessageBox';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import Pagination from '../../../Pagination';

import ActivitiesTable, { type ActivityLogActivity } from './ActivitiesTable';
import ActivityDetailsDrawer from './ActivityDetailsDrawer';
import ActivityFilters from './ActivityFilters';
import { isSupportedActivityTypeFilter } from './ActivityTypeFilter';

const activityLogQuery = gql`
  query AccountActivityLog(
    $accountSlug: String!
    $limit: Int
    $offset: Int
    $dateFrom: DateTime
    $dateTo: DateTime
    $type: [ActivityAndClassesType!]
    $account: [AccountReferenceInput!]!
    $includeHostedAccounts: Boolean
    $includeChildrenAccounts: Boolean
    $excludeParentAccount: Boolean
  ) {
    account(slug: $accountSlug) {
      id
      name
      slug
      legacyId
      isHost
      type
      ... on Collective {
        childrenAccounts {
          totalCount
        }
      }
    }
    activities(
      account: $account
      limit: $limit
      offset: $offset
      dateFrom: $dateFrom
      dateTo: $dateTo
      type: $type
      includeHostedAccounts: $includeHostedAccounts
      includeChildrenAccounts: $includeChildrenAccounts
      excludeParentAccount: $excludeParentAccount
    ) {
      offset
      limit
      totalCount
      nodes {
        id
        publicId
        createdAt
        type
        data
        isSystem
        fromAccount {
          id
          name
          slug
          type
          isIncognito
          ... on Individual {
            isGuest
          }
        }
        host {
          id
          name
          slug
          type
        }
        account {
          id
          name
          slug
          type
          isIncognito
          ... on Individual {
            isGuest
          }
          ... on AccountWithParent {
            parent {
              id
              slug
              name
              type
            }
          }
        }
        expense {
          id
          legacyId
          description
          account {
            id
            name
            type
            slug
            ... on AccountWithParent {
              parent {
                id
                slug
              }
            }
          }
        }
        order {
          id
          legacyId
          description
          toAccount {
            id
            name
            slug
            ... on AccountWithParent {
              parent {
                id
                slug
              }
            }
          }
        }
        update {
          id
          slug
          title
        }
        conversation {
          id
          slug
          title
        }
        individual {
          id
          slug
          name
          type
          imageUrl(height: 48)
          isIncognito
          isGuest
        }
      }
    }
  }
`;

const ACTIVITY_LIMIT = 25;

const getQueryVariables = (
  accountSlug: string,
  router: NextRouter,
): AccountActivityLogQueryVariables & { limit: number } => {
  const routerQuery = omit(router.query, ['slug', 'section']);
  const offset = parseInt(routerQuery.offset as string) || 0;
  const { period, type, account, limit } = routerQuery;
  // These come from single-valued URL parameters
  const { from: dateFrom, to: dateTo } = parseDateInterval(period as string);

  // Account filters
  let filteredAccounts: AccountActivityLogQueryVariables['account'] = { slug: accountSlug };
  let includeChildrenAccounts: boolean | undefined;
  let includeHostedAccounts: boolean | undefined;
  let excludeParentAccount: boolean | undefined;
  if (account === '__CHILDREN_ACCOUNTS__') {
    includeChildrenAccounts = true;
    excludeParentAccount = true;
  } else if (account === '__HOSTED_ACCOUNTS__') {
    includeHostedAccounts = true;
  } else if (account) {
    filteredAccounts = (account as string).split(',').map(slug => ({ slug }));
    includeChildrenAccounts = true; // By default, we include children of selected accounts
  }

  return {
    accountSlug,
    dateFrom,
    dateTo,
    limit: limit ? parseInt(limit as string) : ACTIVITY_LIMIT,
    offset,
    // Whatever is in the URL, the API validates it
    type: type as AccountActivityLogQueryVariables['type'],
    account: filteredAccounts,
    includeChildrenAccounts,
    excludeParentAccount,
    includeHostedAccounts,
  };
};

const getChangesThatRequireUpdate = (account: AccountActivityLogQuery['account'], queryParams: ParsedUrlQuery) => {
  const changes: { type?: string | null } = {};
  if (!account) {
    return changes;
  }

  if (!isSupportedActivityTypeFilter(account, queryParams.type as string)) {
    changes.type = null;
  }
  return changes;
};

// `RootActivityLog` passes a URL parameter, hence the array type
const ActivityLog = ({ accountSlug }: { accountSlug: string | string[] }) => {
  const router = useRouter();
  const [selectedActivity, setSelectedActivity] = React.useState<ActivityLogActivity | null>(null);
  const routerQuery = useMemo(() => omit(router.query, ['slug', 'section']), [router.query]);
  const offset = parseInt(routerQuery.offset as string) || 0;
  const queryVariables = getQueryVariables(accountSlug as string, router);
  const { data, loading, error } = useQuery<AccountActivityLogQuery, AccountActivityLogQueryVariables>(
    activityLogQuery,
    {
      variables: queryVariables,

      fetchPolicy: 'network-only',
    },
  );

  const handleUpdateFilters = useCallback(
    (queryParams: ParsedUrlQueryInput) => {
      const pathname = router.asPath.split('?')[0];
      return router.push({
        pathname,
        query: omitBy({ ...routerQuery, ...queryParams }, value => !value),
      });
    },
    [routerQuery, router],
  );

  // Reset type if not supported by the account
  React.useEffect(() => {
    const changesThatRequireUpdate = getChangesThatRequireUpdate(data?.account, routerQuery);
    if (!isEmpty(changesThatRequireUpdate)) {
      handleUpdateFilters({ ...routerQuery, ...changesThatRequireUpdate });
    }
  }, [data?.account, routerQuery, handleUpdateFilters]);

  return (
    <Box mt={3} fontSize="13px">
      <ActivityFilters
        // Single-valued URL parameters
        filters={routerQuery as Record<string, string>}
        onChange={queryParams => handleUpdateFilters({ ...queryParams, offset: null })}
        account={data?.account}
      />
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : loading ? (
        <LoadingPlaceholder width="100%" height={163} />
      ) : !data?.activities?.nodes ? (
        <MessageBox type="error" withIcon>
          <FormattedMessage
            id="mustBeAdmin"
            defaultMessage="You must be an admin of this collective to see this page"
          />
        </MessageBox>
      ) : (
        <React.Fragment>
          {!data.activities.totalCount ? (
            <MessageBox type="info" withIcon>
              <FormattedMessage defaultMessage="No activity yet" id="aojEGT" />
            </MessageBox>
          ) : (
            <ActivitiesTable
              activities={data.activities}
              loading={loading}
              nbPlaceholders={queryVariables.limit}
              resetFilters={() => handleUpdateFilters({ type: null, offset: null })}
              openActivity={activity => setSelectedActivity(activity)}
            />
          )}
        </React.Fragment>
      )}
      {Number(data?.activities?.totalCount) > ACTIVITY_LIMIT && (
        <Container display="flex" justifyContent="center" fontSize="14px" my={3}>
          <Pagination
            offset={offset}
            total={data!.activities.totalCount!}
            limit={ACTIVITY_LIMIT}
            ignoredQueryParams={['slug', 'section']}
          />
        </Container>
      )}
      <ActivityDetailsDrawer activity={selectedActivity} onClose={() => setSelectedActivity(null)} />
    </Box>
  );
};

export default ActivityLog;
