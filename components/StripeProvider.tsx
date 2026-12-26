import React from 'react';
import { Elements } from '@stripe/react-stripe-js';
import type { Stripe } from '@stripe/stripe-js';
import type { NextPageContext } from 'next';

import { getStripe } from '../lib/stripe';

type Props = {
  children?: React.ReactNode;
  /** If we should automatically load stripe JS on mount (useful for styledguidest) */
  loadOnMount?: boolean;
  token?: string;
};

type State = {
  loading: boolean;
  isStripeLoaded?: boolean;
  stripe: Stripe | null;
};

const StripeLoaderContext = React.createContext<{ isStripeLoaded?: boolean; loadStripe: () => void | Promise<void> }>({
  isStripeLoaded: false,
  loadStripe() {},
});

/**
 * A wrapPropTypesper around StriperProvider context that loads the external script
 * on the client.
 */
class StripeProvider extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { loading: false, stripe: null };
  }

  async componentDidMount() {
    if (this.props.loadOnMount) {
      await this.loadStripe();
    }
  }

  /**
   * Loads stripe asynchronously, then update the Stripe context
   */
  loadStripe = async () => {
    if (this.state.loading || this.state.isStripeLoaded) {
      return;
    }

    this.setState({ loading: true });
    try {
      const stripe = await getStripe(this.props.token);
      this.setState({ stripe, loading: false, isStripeLoaded: true });
    } catch {
      // Stripe.js is often blocked by browser extensions or networks. Payment forms load it again when
      // needed and show an error there, so we only reset the state to allow a retry.
      this.setState({ loading: false });
    }
  };

  render() {
    return (
      <StripeLoaderContext.Provider
        value={{
          loadStripe: this.loadStripe,
          isStripeLoaded: this.state.isStripeLoaded,
        }}
      >
        <Elements stripe={this.state.stripe} {...this.props} />
      </StripeLoaderContext.Provider>
    );
  }
}

const { Consumer: StripeConsumer } = StripeLoaderContext;

type StripeLoaderContextValue = React.ContextType<typeof StripeLoaderContext>;
type WithInitialProps<P> = React.ComponentType<P> & { getInitialProps?: (context: NextPageContext) => unknown };

export const withStripeLoader = <P extends object>(WrappedComponent: WithInitialProps<P>) => {
  // Context values are provided by the HOC, but callers can still pass them as props to override them
  const withStripeLoader = (
    props: Omit<P, keyof StripeLoaderContextValue> & Partial<Pick<P, keyof StripeLoaderContextValue & keyof P>>,
  ) => (
    <StripeConsumer>
      {context => <WrappedComponent {...(context as StripeLoaderContextValue)} {...(props as P)} />}
    </StripeConsumer>
  );

  withStripeLoader.getInitialProps = async (context: NextPageContext) => {
    return WrappedComponent.getInitialProps ? await WrappedComponent.getInitialProps(context) : {};
  };

  return withStripeLoader;
};

export default StripeProvider;
