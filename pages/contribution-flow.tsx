import React from 'react';
import type { DataValue } from '@apollo/client/react/hoc';
import { graphql } from '@apollo/client/react/hoc';
import { get, omit } from 'lodash-es';
import type { NextPageContext } from 'next';
import type { Router } from 'next/router';
import { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';

import { generateNotFoundError, getErrorFromGraphqlException } from '../lib/errors';
import type {
  ContributionFlowAccountQuery,
  ContributionFlowAccountQueryVariables,
} from '../lib/graphql/types/v2/graphql';
import { PaymentMethodLegacyType } from '../lib/graphql/types/v2/graphql';
import { addParentToURLIfMissing, getCollectivePageRoute, getContributionFlowAccountSlug } from '../lib/url-helpers';
import { isHiddenAccount } from '@/lib/collective';
import injectIntl from '@/lib/injectIntl';
import type LoggedInUser from '@/lib/LoggedInUser';

import Container from '../components/Container';
import ContributionBlocker, {
  CONTRIBUTION_BLOCKER,
  getContributionBlocker,
} from '../components/contribution-flow/ContributionBlocker';
import { contributionFlowAccountQuery } from '../components/contribution-flow/graphql/queries';
import ContributionFlowContainer from '../components/contribution-flow/index';
import { getContributionFlowMetadata } from '../components/contribution-flow/utils';
import ErrorPage from '../components/ErrorPage';
import Loading from '../components/Loading';
import Page from '../components/Page';
import Redirect from '../components/Redirect';
import { withStripeLoader } from '../components/StripeProvider';
import { withUser } from '../components/UserProvider';

import Custom404 from './404';

class NewContributionFlowPage extends React.Component<{
  router: Router;
  collectiveSlug: string;
  tierId: number;
  error: string;
  queryParams: Record<string, unknown>;
  loadStripe: () => void;
  intl: IntlShape;
  LoggedInUser: LoggedInUser;
  data: DataValue<ContributionFlowAccountQuery, ContributionFlowAccountQueryVariables>;
}> {
  static getInitialProps({ query, asPath }: NextPageContext) {
    return {
      // Route parameters
      collectiveSlug: getContributionFlowAccountSlug(query, asPath),
      tierId: parseInt(query.tierId as string) || null,
      // Query parameters
      error: query.error,
    };
  }

  componentDidMount() {
    this.loadExternalScripts();
    const { router, data } = this.props;
    const account = data?.account;
    const { verb, step, tierSlug, tierId } = router.query;
    const stepPath = step ? `/${String(step).replace(/^\//, '')}` : '';
    const subPath = tierId ? `/contribute/${tierSlug || 'tier'}-${tierId}/checkout${stepPath}` : `/${verb}${stepPath}`;
    const queryParameters = omit(router.query, [
      'verb',
      'step',
      'tierSlug',
      'tierId',
      'collectiveSlug',
      'eventSlug',
      'parentCollectiveSlug',
      'collectiveType',
    ]);
    addParentToURLIfMissing(router, account, subPath, queryParameters);
  }

  componentDidUpdate(prevProps: Readonly<NewContributionFlowPage['props']>) {
    const hostPath = 'data.account.host';
    if (get(this.props, hostPath) !== get(prevProps, hostPath)) {
      this.loadExternalScripts();
    }
    if (this.props.LoggedInUser && !this.props.data.me) {
      this.props.data.refetch();
    }
  }

  loadExternalScripts() {
    const supportedPaymentMethods: Array<PaymentMethodLegacyType | null> = get(
      this.props.data,
      'account.host.supportedPaymentMethods',
      [],
    );
    if (supportedPaymentMethods.includes(PaymentMethodLegacyType.CREDIT_CARD)) {
      this.props.loadStripe();
    }
  }

  getPageMetadata() {
    const { intl, data } = this.props;
    return getContributionFlowMetadata(intl, data?.account, data?.tier);
  }

  renderPageContent() {
    const { data = {} as NewContributionFlowPage['props']['data'], LoggedInUser, error } = this.props;
    const { account, tier, me } = data;

    if (data.loading) {
      return (
        <Container py={[5, 6]}>
          <Loading />
        </Container>
      );
    }

    const contributionBlocker = getContributionBlocker(LoggedInUser, account!, tier, Boolean(this.props.tierId));

    if (contributionBlocker) {
      if (contributionBlocker.reason === CONTRIBUTION_BLOCKER.NO_CUSTOM_CONTRIBUTION) {
        return <Redirect to={`${getCollectivePageRoute(account)}/contribute`} />;
      }

      return <ContributionBlocker blocker={contributionBlocker} account={account} />;
    } else {
      return (
        <ContributionFlowContainer
          collective={account}
          host={'host' in account! ? account.host : undefined}
          tier={tier}
          contributorProfiles={me?.contributorProfiles || []}
          error={error}
        />
      );
    }
  }

  getNoRobots = () => {
    const { router } = this.props;
    const personalInfoFields = ['contributeAs', 'customData', 'redirect', 'email', 'name', 'legalName'];
    return personalInfoFields.some(field => Boolean(router.query?.[field]));
  };

  render() {
    const { data } = this.props;
    if (!data.loading && !data.account) {
      const error = data.error
        ? getErrorFromGraphqlException(data.error)
        : generateNotFoundError(this.props.collectiveSlug);

      return <ErrorPage error={error} />;
    } else if (!data.loading && data.account && isHiddenAccount(data.account)) {
      return <Custom404 />;
    }

    return (
      <Page
        {...this.getPageMetadata()}
        showFooter={false}
        showMenuItems={false}
        showSearch={false}
        collective={data.account}
        noRobots={this.getNoRobots()}
      >
        {this.renderPageContent()}
      </Page>
    );
  }
}

const addContributionFlowData = graphql<
  Pick<React.ComponentProps<typeof NewContributionFlowPage>, 'collectiveSlug' | 'tierId'>,
  ContributionFlowAccountQuery,
  ContributionFlowAccountQueryVariables
>(contributionFlowAccountQuery, {
  options: props => ({
    variables: { collectiveSlug: props.collectiveSlug, tierId: props.tierId, includeTier: Boolean(props.tierId) },
  }),
});

// next.js export
// ts-unused-exports:disable-next-line
export default addContributionFlowData(withUser(injectIntl(withStripeLoader(withRouter(NewContributionFlowPage)))));
