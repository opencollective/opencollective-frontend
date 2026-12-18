import React from 'react';
import type { DataValue } from '@apollo/client/react/hoc';
import { graphql } from '@apollo/client/react/hoc';
import { get, omit, pick } from 'lodash-es';
import type { NextPageContext } from 'next';
import type { Router } from 'next/router';
import { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';

import { generateNotFoundError, getErrorFromGraphqlException } from '../../lib/errors';
import type {
  ContributionFlowAccountQuery,
  ContributionFlowAccountQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import { PaymentMethodLegacyType } from '../../lib/graphql/types/v2/graphql';
import { addParentToURLIfMissing, getContributionFlowAccountSlug } from '../../lib/url-helpers';
import { isHiddenAccount } from '@/lib/collective';
import injectIntl from '@/lib/injectIntl';
import type LoggedInUser from '@/lib/LoggedInUser';

import CollectiveThemeProvider from '../../components/CollectiveThemeProvider';
import Container from '../../components/Container';
import ContributionBlocker, { getContributionBlocker } from '../../components/contribution-flow/ContributionBlocker';
import { contributionFlowAccountQuery } from '../../components/contribution-flow/graphql/queries';
import ContributionFlowContainer from '../../components/contribution-flow/index';
import { EmbedContributionFlowUrlQueryHelper } from '../../components/contribution-flow/query-parameters';
import { getContributionFlowMetadata } from '../../components/contribution-flow/utils';
import EmbeddedPage from '../../components/EmbeddedPage';
import ErrorPage from '../../components/ErrorPage';
import { Box } from '../../components/Grid';
import Loading from '../../components/Loading';
import { withStripeLoader } from '../../components/StripeProvider';
import { withUser } from '../../components/UserProvider';

import Custom404 from '../404';

class EmbedContributionFlowPage extends React.Component<{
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
  static getInitialProps({ query, res }: NextPageContext) {
    if (res) {
      res.removeHeader('X-Frame-Options');
    }

    return {
      // Route parameters
      collectiveSlug: getContributionFlowAccountSlug(query),
      tierId: parseInt(query.tierId as string) || null,
      // Query parameters
      error: query.error,
      queryParams: EmbedContributionFlowUrlQueryHelper.decode(query),
    };
  }

  componentDidMount() {
    this.loadExternalScripts();
    const { router, data } = this.props;
    const account = data?.account;
    const path = router.asPath;
    // Path after the account, whether or not the URL is nested under a parent (`/embed/:parent/(events|projects)/:slug`)
    const rawPath = path.replace(new RegExp(`^/embed/(?:[^/]+/(?:events|projects)/)?${account?.slug}/`, 'i'), '/');
    addParentToURLIfMissing(router, account, rawPath, undefined, { prefix: '/embed' });
    this.postMessage('initialized');
    window.addEventListener('resize', this.onResize);
  }

  componentDidUpdate(prevProps: Readonly<EmbedContributionFlowPage['props']>) {
    const hostPath = 'data.account.host';
    if (get(this.props, hostPath) !== get(prevProps, hostPath)) {
      this.loadExternalScripts();
    }
    if (this.props.LoggedInUser && !prevProps.LoggedInUser) {
      this.props.data.refetch();
    }
  }

  componentWillUnmount(): void {
    window.removeEventListener('resize', this.onResize);
  }

  onResize = () => {
    this.postMessage('resized');
  };

  postMessage(event: string, payload: Record<string, unknown> | null = null) {
    if (window.parent) {
      try {
        const size = { height: document.body.scrollHeight, width: document.body.scrollWidth };
        const message: { event: string; size: typeof size; payload?: Record<string, unknown> } = { event, size };
        if (payload) {
          message.payload = payload;
        }

        window.parent.postMessage(message, '*');
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Post message failed', e);
      }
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
    return {
      ...getContributionFlowMetadata(intl, data?.account, data?.tier),
      canonicalURL: null,
    };
  }

  renderPageContent() {
    const { data, LoggedInUser } = this.props;
    const { account, tier, loading, me } = data || {};

    if (loading) {
      return (
        <Container py={[5, 6]}>
          <Loading />
        </Container>
      );
    }

    const contributionBlocker = getContributionBlocker(LoggedInUser, account!, tier, Boolean(this.props.tierId));
    if (contributionBlocker) {
      return <ContributionBlocker blocker={contributionBlocker} account={account} />;
    } else {
      return (
        <Box height="100%" pt={3}>
          <ContributionFlowContainer
            isEmbed
            collective={account}
            host={'host' in account! ? account.host : undefined}
            tier={tier}
            error={this.props.error}
            contributorProfiles={me?.contributorProfiles || []}
            onStepChange={(step: unknown) =>
              this.postMessage('stepChange', {
                step,
                height: document.body.scrollHeight,
                width: document.body.scrollWidth,
              })
            }
            onSuccess={(order: {
              id: string;
              legacyId: number;
              status: string;
              frequency: string;
              amount: object;
              platformTipAmount?: object | null;
              tier?: { id: string } | null;
              fromAccount: { id: string };
              toAccount: { id: string };
            }) =>
              this.postMessage('success', {
                order: {
                  id: order.id,
                  legacyId: order.legacyId,
                  status: order.status,
                  frequency: order.frequency,
                  amount: omit(order.amount, ['__typename']),
                  platformTipAmount: omit(order.platformTipAmount, ['__typename']),
                  tier: order.tier ? pick(order.tier, ['id']) : null,
                  fromAccount: pick(order.fromAccount, ['id']),
                  toAccount: pick(order.toAccount, ['id']),
                },
              })
            }
          />
        </Box>
      );
    }
  }

  render() {
    const { data, queryParams } = this.props;
    if (!data.loading && !data.account) {
      const error = data.error
        ? getErrorFromGraphqlException(data.error)
        : generateNotFoundError(this.props.collectiveSlug);

      return <ErrorPage error={error} />;
    } else if (!data.loading && data.account && isHiddenAccount(data.account)) {
      return <Custom404 />;
    } else {
      return (
        <CollectiveThemeProvider collective={queryParams.useTheme ? data.account : null}>
          {/* `backgroundColor` is a string when set in the URL query, see EmbedContributionFlowUrlQueryHelper */}
          <EmbeddedPage backgroundColor={queryParams.backgroundColor as string | undefined}>
            {this.renderPageContent()}
          </EmbeddedPage>
        </CollectiveThemeProvider>
      );
    }
  }
}

const addContributionFlowData = graphql<
  Pick<React.ComponentProps<typeof EmbedContributionFlowPage>, 'collectiveSlug' | 'tierId'>,
  ContributionFlowAccountQuery,
  ContributionFlowAccountQueryVariables
>(contributionFlowAccountQuery, {
  options: props => ({
    variables: { collectiveSlug: props.collectiveSlug, tierId: props.tierId, includeTier: Boolean(props.tierId) },
  }),
});

// next.js export
// ts-unused-exports:disable-next-line
export default addContributionFlowData(withUser(injectIntl(withStripeLoader(withRouter(EmbedContributionFlowPage)))));
