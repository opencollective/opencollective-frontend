import React from 'react';
import type { MutationFunction } from '@apollo/client';
import { graphql } from '@apollo/client/react/hoc';
import { get } from 'lodash-es';
import type { NextPageContext } from 'next';
import { withRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { gql } from '../lib/graphql/helpers';
import type { ConfirmOrderPageMutation, ConfirmOrderPageMutationVariables } from '../lib/graphql/types/v2/graphql';
import { getStripe } from '../lib/stripe';

import AuthenticatedPage from '../components/AuthenticatedPage';
import Container from '../components/Container';
import Link from '../components/Link';
import MessageBox from '../components/MessageBox';
import { Button } from '../components/ui/Button';
import { withUser } from '../components/UserProvider';

type ConfirmOrderPageProps = {
  id: number;
  confirmOrder: MutationFunction<ConfirmOrderPageMutation, ConfirmOrderPageMutationVariables>;
  loadingLoggedInUser?: boolean;
  LoggedInUser?: Record<string, unknown>;
  router: import('next/router').NextRouter;
};

type ConfirmOrderPageState = {
  status: number | string;
  isRequestSent: boolean;
  error: string | null | undefined;
  showDashboardLinkForOrder: ConfirmedOrder | null;
};

type ConfirmedOrder = ConfirmOrderPageMutation['confirmOrder']['order'];
type ConfirmOrderStripeError = NonNullable<ConfirmOrderPageMutation['confirmOrder']['stripeError']>;

class ConfirmOrderPage extends React.Component<ConfirmOrderPageProps, ConfirmOrderPageState> {
  static getInitialProps({ query }: NextPageContext) {
    // A route parameter, always a single string
    return { id: parseInt(query.id as string) };
  }

  state: ConfirmOrderPageState = {
    status: ConfirmOrderPage.SUBMITTING,
    isRequestSent: false,
    error: null,
    showDashboardLinkForOrder: null,
  };

  componentDidMount() {
    if (!this.props.loadingLoggedInUser && this.props.LoggedInUser) {
      this.triggerRequest();
    }
  }

  componentDidUpdate() {
    if (!this.state.isRequestSent && !this.props.loadingLoggedInUser && this.props.LoggedInUser) {
      this.triggerRequest();
    }
  }

  static SUBMITTING = 1;
  static ERROR = 3;

  async triggerRequest() {
    try {
      this.setState({ isRequestSent: true });
      const res = await this.props.confirmOrder({ variables: { order: { legacyId: this.props.id } } });
      // The mutation rejects on errors, so it resolves with data
      const orderConfirmed = res.data!.confirmOrder;
      if (orderConfirmed.stripeError) {
        this.handleStripeError({ order: orderConfirmed.order, stripeError: orderConfirmed.stripeError });
      } else {
        this.props.router.replace(
          // Contributions always have a contributor
          `/dashboard/${orderConfirmed.order.fromAccount!.slug}/payment-methods?successType=payment`,
        );
      }
    } catch (e) {
      const error = get(e, 'graphQLErrors.0') || e;
      this.setState({ status: ConfirmOrderPage.ERROR, error: (error as Error).message });
    }
  }

  handleStripeError = async ({
    order,
    stripeError: { message, account, response },
  }: {
    order: ConfirmedOrder;
    stripeError: ConfirmOrderStripeError;
  }) => {
    if (!response) {
      this.setState({ status: ConfirmOrderPage.ERROR, error: message });
      return;
    }
    if (response.paymentIntent) {
      const stripe = await getStripe(null, account ?? undefined); // `getStripe` treats a missing (null) account like undefined
      const result = await stripe.handleCardAction(response.paymentIntent.client_secret);
      if (result.error) {
        this.setState({
          status: ConfirmOrderPage.ERROR,
          error: result.error.message,
          showDashboardLinkForOrder: order,
        });
      }
      if (result.paymentIntent && result.paymentIntent.status === 'requires_confirmation') {
        this.triggerRequest();
      }
    }
  };

  render() {
    const { status, error } = this.state;

    return (
      <AuthenticatedPage title="Order confirmation">
        <Container
          display="flex"
          py={[5, 6]}
          px={2}
          flexDirection="column"
          alignItems="center"
          background="linear-gradient(180deg, #EBF4FF, #FFFFFF)"
        >
          {status === ConfirmOrderPage.SUBMITTING && (
            <MessageBox type="info" isLoading>
              <FormattedMessage id="Order.Confirm.Processing" defaultMessage="Confirming your payment method…" />
            </MessageBox>
          )}
          {status === ConfirmOrderPage.ERROR && (
            <div>
              <MessageBox type="error" withIcon>
                {error}
              </MessageBox>
              {this.state.showDashboardLinkForOrder && (
                <Link
                  href={`/dashboard/${this.state.showDashboardLinkForOrder.fromAccount!.slug}/outgoing-contributions?orderId=${this.state.showDashboardLinkForOrder.legacyId}`}
                  className="mt-4"
                >
                  <Button>
                    <FormattedMessage defaultMessage="Update your contribution in the Dashboard" id="cJ499a" />
                  </Button>
                </Link>
              )}
            </div>
          )}
        </Container>
      </AuthenticatedPage>
    );
  }
}

const confirmOrderPageMutation = gql`
  mutation ConfirmOrderPage($order: OrderReferenceInput!) {
    confirmOrder(order: $order) {
      order {
        id
        legacyId
        status
        fromAccount {
          id
          slug
        }
      }
      stripeError {
        message
        account
        response
      }
    }
  }
`;

const addConfirmOrderMutation = graphql<
  Omit<ConfirmOrderPageProps, 'router'>,
  ConfirmOrderPageMutation,
  ConfirmOrderPageMutationVariables,
  { confirmOrder: ConfirmOrderPageProps['confirmOrder'] }
>(confirmOrderPageMutation, {
  name: 'confirmOrder',
});

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(addConfirmOrderMutation(withRouter(ConfirmOrderPage)));
