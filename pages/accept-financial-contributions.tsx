import React from 'react';
import { graphql } from '@apollo/client/react/hoc';

import { canApplyToFiscalHost } from '../lib/collective';
import { gql } from '../lib/graphql/helpers';
import type {
  AcceptFinancialContributionsPageQuery,
  AcceptFinancialContributionsPageQueryVariables,
} from '../lib/graphql/types/v2/graphql';

import AuthenticatedPage from '../components/AuthenticatedPage';
import Container from '../components/Container';
import ErrorPage from '../components/ErrorPage';
import Loading from '../components/Loading';
import { withUser } from '../components/UserProvider';
import AcceptContributionsThroughAFiscalHost from '@/components/accept-financial-contributions/AcceptContributionsThroughAFiscalHost';
import { SuccessPage } from '@/components/accept-financial-contributions/SuccessPage';
import { UnsupportedAccountTypeForHostApplication } from '@/components/accept-financial-contributions/UnsupportedAccountTypeForHostApplication';

const acceptFinancialContributionsPageQuery = gql /* GraphQL */ `
  query AcceptFinancialContributionsPage($slug: String!) {
    account(slug: $slug, throwIfMissing: false) {
      id
      legacyId
      slug
      name
      type
      isActive
      ... on AccountWithHost {
        isApproved
        host {
          id
          legacyId
          name
          slug
          type
        }
      }
    }
  }
`;

type AcceptFinancialContributionsPageProps = {
  slug?: string;
  state?: string;
  hostSlug?: string;
  loadingLoggedInUser?: boolean;
  LoggedInUser?: Record<string, unknown>;
  data: {
    loading?: boolean;
    error?: unknown;
    account?: Record<string, unknown>;
  };
};

class AcceptFinancialContributionsPage extends React.Component<AcceptFinancialContributionsPageProps> {
  static async getInitialProps({ query }: { query: { slug?: string; state?: string; hostSlug?: string } }) {
    return {
      slug: query.slug,
      state: query.state,
      hostSlug: query.hostSlug,
    };
  }

  render() {
    const { data, state, hostSlug } = this.props;

    if (!data.loading && (!data || data.error)) {
      return <ErrorPage data={data} />;
    }

    const collective = data && data.account;
    return (
      <AuthenticatedPage>
        {data.loading ? (
          <Container py={[5, 6]}>
            <Loading />
          </Container>
        ) : state === 'success' ? (
          <SuccessPage collective={collective as never} hostSlug={hostSlug} />
        ) : collective && !canApplyToFiscalHost(collective) ? (
          <UnsupportedAccountTypeForHostApplication account={collective as never} />
        ) : (
          <AcceptContributionsThroughAFiscalHost collective={collective as never} />
        )}
      </AuthenticatedPage>
    );
  }
}

const addCollectivePageData = graphql<
  AcceptFinancialContributionsPageProps,
  AcceptFinancialContributionsPageQuery,
  AcceptFinancialContributionsPageQueryVariables,
  { data?: AcceptFinancialContributionsPageProps['data'] }
>(acceptFinancialContributionsPageQuery, {
  options: (props: AcceptFinancialContributionsPageProps) => ({
    variables: { slug: props.slug! },
  }),
});

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(addCollectivePageData(AcceptFinancialContributionsPage));
