import React from 'react';
import { useQuery } from '@apollo/client';
import { omitBy } from 'lodash-es';
import type { NextRouter } from 'next/router';
import { useRouter } from 'next/router';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { ORDER_STATUS } from '../../lib/constants/order-status';
import { parseDateInterval } from '../../lib/date-utils';
import { gql } from '../../lib/graphql/helpers';
import type { Account, OrdersQuery, OrdersQueryVariables, OrderStatus } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { usePrevious } from '../../lib/hooks/usePrevious';

import { accountHoverCardFieldsFragment } from '../AccountHoverCard';
import { parseAmountRange } from '../budget/filters/AmountFilter';
import { orderBudgetItemFieldsFragment } from '../budget/OrderBudgetItem';
import { confirmContributionFieldsFragment } from '../contributions/ConfirmContributionForm';
import { DisputedContributionsWarning } from '../dashboard/sections/collectives/DisputedContributionsWarning';
import CreatePendingOrderModal from '../dashboard/sections/contributions/CreatePendingOrderModal';
import { Box, Flex } from '../Grid';
import Link from '../Link';
import LoadingPlaceholder from '../LoadingPlaceholder';
import MessageBox from '../MessageBox';
import MessageBoxGraphqlError from '../MessageBoxGraphqlError';
import Pagination from '../Pagination';
import SearchBar from '../SearchBar';
import StyledButton from '../StyledButton';

import OrdersFilters from './OrdersFilters';
import OrdersList from './OrdersList';

const accountOrdersQuery = gql`
  query Orders(
    $accountSlug: String
    $limit: Int!
    $offset: Int!
    $status: [OrderStatus]
    $minAmount: Int
    $maxAmount: Int
    $dateFrom: DateTime
    $dateTo: DateTime
    $searchTerm: String
  ) {
    account(slug: $accountSlug) {
      id
      slug
      currency
      legacyId
      name
      isHost
    }
    orders(
      account: { slug: $accountSlug }
      includeHostedAccounts: true
      filter: INCOMING
      status: $status
      searchTerm: $searchTerm
      limit: $limit
      offset: $offset
      dateFrom: $dateFrom
      dateTo: $dateTo
      minAmount: $minAmount
      maxAmount: $maxAmount
    ) {
      totalCount
      nodes {
        ...OrderBudgetItemFields
        ...ConfirmContributionFields
        paymentMethod {
          id
          providerType
          service
          type
        }
        fromAccount {
          id
          slug
          name
          imageUrl
          isIncognito
          ... on Individual {
            isGuest
          }
          ...AccountHoverCardFields
        }
        pendingContributionData {
          expectedAt
          paymentMethod
          ponumber
          memo
          fromAccountInfo {
            name
            email
          }
        }
        toAccount {
          id
          slug
          name
          imageUrl
          isHost
          ... on AccountWithHost {
            bankTransfersHostFeePercent: hostFeePercent(paymentMethodType: MANUAL)
          }
          ...AccountHoverCardFields
        }
        permissions {
          id
          canMarkAsExpired
          canMarkAsPaid
        }
      }
    }
  }
  ${orderBudgetItemFieldsFragment}
  ${confirmContributionFieldsFragment}
  ${accountHoverCardFieldsFragment}
`;

const ORDERS_PER_PAGE = 15;

const isValidStatus = (status: string) => {
  // Unknown statuses are not found
  return Boolean(ORDER_STATUS[status as keyof typeof ORDER_STATUS]);
};

const getVariablesFromQuery = (query: Record<string, string>, forcedStatus?: string) => {
  const amountRange = parseAmountRange(query.amount);
  const { from: dateFrom, to: dateTo } = parseDateInterval(query.period);
  const searchTerm = query.searchTerm || null;
  return {
    offset: parseInt(query.offset) || 0,
    limit: parseInt(query.limit) || ORDERS_PER_PAGE,
    // The status is checked against the known ones, or given by the page
    status: (forcedStatus ? forcedStatus : isValidStatus(query.status) ? query.status : null) as OrderStatus | null,
    minAmount: amountRange[0] && amountRange[0] * 100,
    maxAmount: amountRange[1] && amountRange[1] * 100,
    dateFrom,
    dateTo,
    searchTerm,
  };
};

const messages = defineMessages({
  searchPlaceholder: {
    id: 'Orders.Search.Placeholder',
    defaultMessage: 'Search all contributions...',
  },
});

const hasParams = (query: Record<string, string>) => {
  return Object.entries(query).some(([key, value]) => {
    return (
      ![
        'collectiveSlug',
        'hostCollectiveSlug',
        'limit',
        'offset',
        'paypalApprovalError',
        'section',
        'slug',
        'view',
      ].includes(key) && value
    );
  });
};

const ROUTE_PARAMS = ['hostCollectiveSlug', 'collectiveSlug', 'view', 'slug', 'section'];

const updateQuery = (router: NextRouter, newParams: Record<string, unknown>) => {
  const query = omitBy({ ...router.query, ...newParams }, (value, key) => !value || ROUTE_PARAMS.includes(key));
  const pathname = router.asPath.split('?')[0];
  return router.push({ pathname, query: query as Record<string, string> });
};

type OrdersWithDataProps = {
  accountSlug?: string;
  title?: React.ReactNode;
  status?: string;
  showPlatformTip?: boolean;
  canCreatePendingOrder?: boolean;
};

const OrdersWithData = ({
  accountSlug,
  title,
  status,
  showPlatformTip,
  canCreatePendingOrder,
}: OrdersWithDataProps) => {
  const router = useRouter() || ({ query: {} } as NextRouter);
  // Route params are read as single string values throughout this component
  const query = router.query as Record<string, string>;
  const intl = useIntl();
  const hasFilters = React.useMemo(() => hasParams(query), [query]);
  const [showCreatePendingOrderModal, setShowCreatePendingOrderModal] = React.useState(false);
  const queryVariables = { accountSlug, ...getVariablesFromQuery(query, status) };
  const queryParams = { variables: queryVariables };
  const { data, error, loading, variables, refetch } = useQuery<OrdersQuery, OrdersQueryVariables>(
    accountOrdersQuery,
    queryParams,
  );

  const { LoggedInUser } = useLoggedInUser();
  const prevLoggedInUser = usePrevious(LoggedInUser);
  // `type` is not selected by the query, so events and projects are checked like other accounts
  const isHostAdmin = LoggedInUser?.isAdminOfCollective(
    data?.account as OrdersQuery['account'] & Pick<Account, 'type'>,
  );

  // Refetch data when user logs in
  React.useEffect(() => {
    if (!prevLoggedInUser && LoggedInUser) {
      refetch();
    }
  }, [LoggedInUser]);

  return (
    <Box maxWidth={1000} width="100%" m="0 auto">
      <div className="flex flex-wrap justify-between gap-4">
        <h1 className="text-2xl leading-10 font-bold tracking-tight">
          {title || <FormattedMessage id="FinancialContributions" defaultMessage="Financial Contributions" />}
        </h1>
        <div className="w-[276px]">
          <SearchBar
            height="40px"
            defaultValue={query.searchTerm}
            onSubmit={(searchTerm: string) => updateQuery(router, { searchTerm, offset: null })}
            placeholder={intl.formatMessage(messages.searchPlaceholder)}
          />
        </div>
      </div>
      <hr className="my-5" />
      <Flex mb={34}>
        <Box flexGrow="1" mr="18px">
          {data?.account ? (
            <OrdersFilters
              currency={data.account.currency}
              filters={query}
              onChange={queryParams => updateQuery(router, { ...queryParams, offset: null })}
              hasStatus={!status}
            />
          ) : loading ? (
            <LoadingPlaceholder height={70} />
          ) : null}
        </Box>
        {isHostAdmin && canCreatePendingOrder && (
          <React.Fragment>
            <StyledButton
              onClick={() => setShowCreatePendingOrderModal(true)}
              buttonSize="small"
              buttonStyle="primary"
              height="38px"
              lineHeight="12px"
              mt="17px"
              data-cy="create-pending-contribution"
            >
              <FormattedMessage id="create" defaultMessage="Create" />
              &nbsp;+
            </StyledButton>
            {showCreatePendingOrderModal && (
              <CreatePendingOrderModal
                open={showCreatePendingOrderModal}
                setOpen={setShowCreatePendingOrderModal}
                hostSlug={data!.account!.slug} // Only host admins can open the modal
                onSuccess={() => refetch()}
              />
            )}
          </React.Fragment>
        )}
      </Flex>
      {Boolean(data?.account?.isHost && isHostAdmin) && <DisputedContributionsWarning hostSlug={accountSlug!} />}
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : !loading && !data!.orders?.nodes!.length ? (
        <MessageBox type="info" withIcon data-cy="zero-order-message">
          {hasFilters ? (
            <FormattedMessage
              id="OrdersList.Empty"
              defaultMessage="No contributions match the given filters. <ResetLink>Reset</ResetLink> to see all."
              values={{
                ResetLink(text) {
                  return (
                    <Link data-cy="reset-orders-filters" href={{ pathname: router.asPath.split('?')[0], query: {} }}>
                      {text}
                    </Link>
                  );
                },
              }}
            />
          ) : (
            <FormattedMessage id="orders.empty" defaultMessage="No contribution" />
          )}
        </MessageBox>
      ) : (
        <React.Fragment>
          <OrdersList
            isLoading={loading}
            orders={data?.orders?.nodes}
            nbPlaceholders={variables!.limit!} // The query is always given variables
            showPlatformTip={showPlatformTip}
          />
          <Flex mt={5} justifyContent="center">
            <Pagination
              total={data?.orders?.totalCount as number} // Missing while loading
              limit={variables!.limit!}
              offset={variables!.offset!}
              ignoredQueryParams={ROUTE_PARAMS}
            />
          </Flex>
        </React.Fragment>
      )}
    </Box>
  );
};

export default OrdersWithData;
