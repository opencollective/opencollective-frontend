import React, { useEffect } from 'react';
import { useApolloClient } from '@apollo/client';
import dayjs from 'dayjs';
import type { InferGetServerSidePropsType } from 'next';
import { useRouter } from 'next/router';
import type { IntlShape, MessageValue } from 'react-intl';
import { defineMessages, useIntl } from 'react-intl';

import { getSSRQueryHelpers } from '../lib/apollo-client';
import { getCollectivePageMetadata, isHiddenAccount } from '../lib/collective';
import { generateNotFoundError } from '../lib/errors';
import type { ExpensePageQuery, ExpensePageQueryVariables } from '../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';
import { addParentToURLIfMissing, getCollectivePageCanonicalURL, getWrongParentRedirect } from '../lib/url-helpers';

import CollectiveNavbar from '../components/collective-navbar';
import { NAVBAR_CATEGORIES } from '../components/collective-navbar/constants';
import ErrorPage from '../components/ErrorPage';
import Expense from '../components/expenses/Expense';
import ExpenseInfoSidebar from '../components/expenses/ExpenseInfoSidebar';
import { expensePageQuery } from '../components/expenses/graphql/queries';
import MobileCollectiveInfoStickyBar from '../components/expenses/MobileCollectiveInfoStickyBar';
import { Box, Flex } from '../components/Grid';
import Page from '../components/Page';

export const getVariablesFromQuery = (query: { ExpenseId?: string | string[] | number; key?: string | string[] }) => {
  const firstOfCurrentYear = dayjs(new Date(new Date().getFullYear(), 0, 1))
    .utc(true)
    .toISOString();
  return {
    // `parseInt` converts numbers (passed by `ExpenseDrawer`) to strings first
    legacyExpenseId: parseInt(query.ExpenseId as string),
    // A single query parameter
    draftKey: (query.key || null) as string | null,
    totalPaidExpensesDateFrom: firstOfCurrentYear,
  };
};

const getPropsFromQuery = (query: Record<string, string>) => {
  return {
    legacyExpenseId: parseInt(query.ExpenseId),
    draftKey: query.key || null,
    collectiveSlug: query.collectiveSlug,
  };
};

const messages = defineMessages<{ readonly title: { readonly id: MessageValue; readonly title: MessageValue } }>({
  title: {
    id: 'ExpensePage.title',
    defaultMessage: '{title} · Expense #{id}',
  },
});

const SIDE_MARGIN_WIDTH = 'calc((100% - 1200px) / 2)';

const expensePageQueryHelper = getSSRQueryHelpers<
  ExpensePageQueryVariables,
  ReturnType<typeof getPropsFromQuery>,
  ExpensePageQuery
>({
  query: expensePageQuery,
  getVariablesFromContext: context => getVariablesFromQuery(context.query),
  // Route and query parameters given only once, so they are strings
  getPropsFromContext: context => getPropsFromQuery(context.query as Record<string, string>),
  getRedirectFromContext: ({ query }, data) =>
    getWrongParentRedirect(query, data.expense?.account, `/expenses/${query.ExpenseId}`, ['ExpenseId']),
});

// next.js export
// ts-unused-exports:disable-next-line
export const getServerSideProps = expensePageQueryHelper.getServerSideProps;

const getPageMetadata = (
  intl: IntlShape,
  legacyExpenseId: number,
  expense: ExpensePageQuery['expense'] | undefined,
) => {
  const baseMetadata = getCollectivePageMetadata(expense?.account);
  if (expense?.description) {
    return {
      ...baseMetadata,
      title: intl.formatMessage(messages.title, { id: legacyExpenseId, title: expense.description }),
    };
  } else {
    return baseMetadata;
  }
};

const isValidCollectiveSlug = (collectiveSlug: string, expense: NonNullable<ExpensePageQuery['expense']>) => {
  return [expense.account.slug, 'parent' in expense.account ? expense.account.parent?.slug : undefined]
    .filter(Boolean)
    .includes(collectiveSlug);
};

// next.js export
// ts-unused-exports:disable-next-line
export default function ExpensePage(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const queryResult = expensePageQueryHelper.useQuery(props);
  const router = useRouter();
  const client = useApolloClient();

  // Refetch data when logging in
  useEffect(() => {
    if (LoggedInUser && !queryResult.data?.loggedInAccount) {
      queryResult.refetch();
    }
  }, [LoggedInUser, queryResult.data?.loggedInAccount]);

  useEffect(() => {
    addParentToURLIfMissing(router, queryResult.data?.expense?.account, `/expenses/${props.legacyExpenseId}`);
  });

  const { collectiveSlug, draftKey } = props;
  const data = queryResult.data;
  const error = queryResult.error;
  const { refetch, fetchMore } = queryResult;

  if (!queryResult.loading) {
    if (!data || error) {
      return <ErrorPage data={data} />;
    } else if (!data.expense || isHiddenAccount(data.expense.account)) {
      return <ErrorPage error={generateNotFoundError(null)} log={false} />;
    } else if (!data.expense.account || !isValidCollectiveSlug(collectiveSlug, data.expense)) {
      return <ErrorPage error={generateNotFoundError(collectiveSlug)} log={false} />;
    }
  }

  const expense = data?.expense;
  const collective = expense?.account;
  const collectiveHost = collective && 'host' in collective ? collective.host : undefined;
  const metadata = getPageMetadata(intl, props.legacyExpenseId, expense);

  if (draftKey && !metadata.noRobots) {
    metadata.noRobots = true;
  }

  return (
    <Page collective={collective} canonicalURL={`${getCollectivePageCanonicalURL(collective)}/expense`} {...metadata}>
      <CollectiveNavbar collective={collective} isLoading={!collective} selectedCategory={NAVBAR_CATEGORIES.BUDGET} />
      <Flex flexDirection={['column', 'row']} px={[2, 3, 4]} py={[0, 5]} mt={3} data-cy="expense-page-content">
        <Box width={SIDE_MARGIN_WIDTH}></Box>
        <Box flex="1 1 650px" minWidth={300} maxWidth={[null, null, null, 792]} mr={[null, 2, 3, 4]} px={2}>
          <Expense
            // `Expense` declares its own shape, which expects the nullable fields of the query to be set
            data={data as React.ComponentProps<typeof Expense>['data']}
            loading={queryResult.loading}
            error={error}
            refetch={refetch}
            client={client}
            fetchMore={fetchMore}
            legacyExpenseId={props.legacyExpenseId}
            isRefetchingDataForUser={queryResult.loading}
            // `null` means no key: `Expense` reads it as missing (`draftKey || null`)
            draftKey={draftKey as string | undefined}
          />
        </Box>
        <Flex flex="1 1" justifyContent={['center', null, 'flex-start', 'flex-end']} pt={80}>
          <Box minWidth={270} width={['100%', null, null, 275]} px={2}>
            <ExpenseInfoSidebar
              isLoading={queryResult.loading}
              collective={collective}
              host={collectiveHost}
              expenseHost={expense?.host}
            />
          </Box>
        </Flex>
        <Box width={SIDE_MARGIN_WIDTH} />
      </Flex>
      <MobileCollectiveInfoStickyBar isLoading={queryResult.loading} collective={collective} host={collectiveHost} />
    </Page>
  );
}
