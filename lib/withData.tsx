// This file is mostly adapted from:
// https://github.com/zeit/next.js/blob/3949c82bdfe268f841178979800aa8e71bbf412c/examples/with-apollo/lib/withData.js

import React from 'react';
import type { ApolloClient } from '@apollo/client';
import { getDataFromTree } from '@apollo/client/react/ssr';
import type { AppContext } from 'next/app';

import { withTwoFactorAuthentication } from './two-factor-authentication/TwoFactorAuthenticationContext';
import { APOLLO_STATE_PROP_NAME, initClient } from './apollo-client';
import { compose } from './utils';

// Gets the display name of a JSX component for dev tools
function getComponentDisplayName(Component: { displayName?: string; name?: string }) {
  return Component.displayName || Component.name || 'Unknown';
}

type ContextWithApollo = AppContext['ctx'] & {
  Component: AppContext['Component'];
  req?: { apolloClient?: ApolloClient<unknown> };
};

type PageComponent = React.ComponentType<Record<string, unknown>> & {
  getInitialProps?: (context: ContextWithApollo) => Record<string, unknown> | Promise<Record<string, unknown>>;
};

const withData = (ComposedComponent: PageComponent) => {
  return class WithData extends React.Component<Record<string, unknown>> {
    static async getInitialProps(context: ContextWithApollo) {
      const { Component } = context;

      const client =
        context.req?.apolloClient ||
        initClient({
          initialState: window?.__NEXT_DATA__?.props?.[APOLLO_STATE_PROP_NAME],
        });

      // Evaluate the composed component's getInitialProps()
      let composedInitialProps: Record<string, unknown> = {};
      if (ComposedComponent.getInitialProps) {
        composedInitialProps = await ComposedComponent.getInitialProps({ ...context });
      }

      try {
        // Run all GraphQL queries
        const pageProps = composedInitialProps['pageProps'] as { skipDataFromTree?: boolean } | undefined;
        const skipDataFromTree = pageProps?.skipDataFromTree || false;
        if (!skipDataFromTree) {
          await getDataFromTree(<ComposedComponent Component={Component} {...composedInitialProps} />, { client });
        }
      } catch (error) {
        // Prevent Apollo Client GraphQL errors from crashing SSR.
        // Handle them in components via the data.error prop:
        // http://dev.apollodata.com/react/api-queries.html#graphql-query-data-error
        // if (process.env.DEBUG) {
        // // eslint-disable-next-line no-console
        console.error('>>> apollo error: ', error);
        throw error;
        // }
      }

      return {
        [APOLLO_STATE_PROP_NAME]: client.cache.extract(),
        ...composedInitialProps,
      };
    }

    static displayName = `WithData(${getComponentDisplayName(ComposedComponent)})`;

    constructor(props: Record<string, unknown>) {
      super(props);
    }

    render() {
      return <ComposedComponent {...this.props} />;
    }
  };
};

export default compose(withTwoFactorAuthentication, withData);
