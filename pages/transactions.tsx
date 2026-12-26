import React from 'react';
import type { InferGetServerSidePropsType } from 'next';
import { useRouter } from 'next/router';
import type { ParsedUrlQuery } from 'querystring';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { APOLLO_ERROR_PROP_NAME, APOLLO_QUERY_DATA_PROP_NAME, getSSRQueryHelpers } from '../lib/apollo-client';
import { isHiddenAccount, isIndividualAccount, loggedInUserCanAccessFinancialData } from '../lib/collective';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';
import { addParentToURLIfMissing, getCollectivePageCanonicalURL, getWrongParentRedirect } from '../lib/url-helpers';
import type { TransactionsPageQuery, TransactionsPageQueryVariables } from '@/lib/graphql/types/v2/graphql';
import { getSSRVariablesFromQuery } from '@/lib/hooks/useQueryFilter';

import Body from '../components/Body';
import CollectiveNavbar from '../components/collective-navbar';
import { NAVBAR_CATEGORIES } from '../components/collective-navbar/constants';
import ErrorPage from '../components/ErrorPage';
import Header from '../components/Header';
import Footer from '../components/navigation/Footer';
import PageFeatureNotSupported from '../components/PageFeatureNotSupported';
import Transactions, {
  defaultFilterValues,
  schema,
  toVariables,
  transactionsPageQuery,
} from '../components/transactions/TransactionsPageContent';
import type { FilterMeta } from '@/components/dashboard/sections/transactions/filters';

import Custom404 from './404';

const TransactionPageWrapper = styled.div`
  display: flex;
  flex-direction: column;
  min-height: 100vh;
  #footer {
    margin-top: auto;
  }
`;

type TransactionsPageProps = {
  // The raw URL query: the filters are only parsed (with `schema`) to build the query variables
  query: ParsedUrlQuery;
};

const transactionsPageQueryHelper = getSSRQueryHelpers<
  TransactionsPageQueryVariables,
  TransactionsPageProps,
  TransactionsPageQuery
>({
  query: transactionsPageQuery,
  getPropsFromContext: ctx => ({ query: ctx.query }),
  getVariablesFromContext: ctx => ({
    // `limit` always has a value, from the default of the filters schema
    ...(getSSRVariablesFromQuery<
      typeof schema,
      TransactionsPageQueryVariables,
      FilterMeta & { childrenAccounts?: unknown[] }
    >({
      query: ctx.query,
      schema,
      toVariables,
      defaultFilterValues,
    }) as Omit<TransactionsPageQueryVariables, 'slug'>),
    slug: ctx.query.collectiveSlug as string, // A route parameter
  }),
  getRedirectFromContext: (ctx, data) => getWrongParentRedirect(ctx.query, data.account, '/transactions'),
  skipClientIfSSRThrows404: true,
});

// next.js export
// ts-unused-exports:disable-next-line
export const getServerSideProps = transactionsPageQueryHelper.getServerSideProps;

// next.js export
// ts-unused-exports:disable-next-line
export default function TransactionsPage(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const { LoggedInUser } = useLoggedInUser();
  const data = props[APOLLO_QUERY_DATA_PROP_NAME];
  const error = props[APOLLO_ERROR_PROP_NAME];
  const account = data?.account;
  const transactions = data?.transactions;
  const router = useRouter();

  React.useEffect(() => {
    addParentToURLIfMissing(router, account, '/transactions');
  }, [router, account]);

  if (!account) {
    return <ErrorPage data={data} error={error || transactionsPageQueryHelper.getSSRErrorFromPageProps(props)} />;
  } else if (isHiddenAccount(account)) {
    return <Custom404 />;
  } else if (!loggedInUserCanAccessFinancialData(LoggedInUser, account)) {
    // Hack for funds that want to keep their budget "private"
    return <PageFeatureNotSupported showContactSupportLink={false} />;
  }

  return (
    <TransactionPageWrapper>
      <Header
        collective={account}
        LoggedInUser={LoggedInUser}
        canonicalURL={`${getCollectivePageCanonicalURL(account)}/transactions`}
        noRobots={(isIndividualAccount(account) && !('isHost' in account && account.isHost)) || !account.isActive}
      />
      <Body>
        <CollectiveNavbar
          collective={account}
          isAdmin={LoggedInUser && LoggedInUser.isAdminOfCollective(account)}
          selectedCategory={NAVBAR_CATEGORIES.BUDGET}
        />
        <div className="mx-auto my-16 max-w-[1260px] px-2 md:px-3 lg:px-4" data-cy="transactions-page-content">
          <h1 className="mb-6 text-[32px] leading-10">
            <FormattedMessage id="menu.transactions" defaultMessage="Transactions" />
          </h1>
          <Transactions transactions={transactions} account={account} LoggedInUser={LoggedInUser} />
        </div>
      </Body>
      <Footer />
    </TransactionPageWrapper>
  );
}
