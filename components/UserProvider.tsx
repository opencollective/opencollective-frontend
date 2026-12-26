import React from 'react';
import type { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import { withApollo } from '@apollo/client/react/hoc';
import { decodeJwt } from 'jose';
import { get, isEqual } from 'lodash-es';
import type { NextPageContext } from 'next';
import type { NextRouter } from 'next/router';
import Router, { withRouter } from 'next/router';
import type { IntlShape } from 'react-intl';

import * as auth from '../lib/auth';
import type { ApiError } from '../lib/errors';
import { createError, ERROR, formatErrorMessage } from '../lib/errors';
import { API_V1_CONTEXT } from '../lib/graphql/helpers';
import { loggedInUserQuery } from '../lib/graphql/v1/queries';
import withLoggedInUser from '../lib/hooks/withLoggedInUser';
import { getFromLocalStorage, LOCAL_STORAGE_KEYS, removeFromLocalStorage } from '../lib/local-storage';
import UserClass from '../lib/LoggedInUser';
import type { TwoFactorAuthContextValue } from '../lib/two-factor-authentication/TwoFactorAuthenticationContext';
import { withTwoFactorAuthenticationPrompt } from '../lib/two-factor-authentication/TwoFactorAuthenticationContext';
import injectIntl from '@/lib/injectIntl';

import { toast } from './ui/useToast';

type UserContextValue = {
  loadingLoggedInUser: boolean;
  errorLoggedInUser: Error | string | null;
  LoggedInUser: UserClass | null;
  logout: (arg?: { redirect?: string; skipQueryRefetch?: boolean }) => Promise<void | null>;
  login: (token?: string) => Promise<UserClass | null | undefined>;
  refetchLoggedInUser: () => Promise<unknown>;
  updateLoggedInUserFromCache: () => void;
};

export const UserContext = React.createContext<UserContextValue>({
  loadingLoggedInUser: true,
  errorLoggedInUser: null,
  LoggedInUser: null,
  logout: async () => null,
  login: async () => null,
  async refetchLoggedInUser() {},
  updateLoggedInUserFromCache: () => {},
});

type Props = {
  getLoggedInUser: (options?: {
    token?: string | null;
    twoFactorAuthenticatorCode?: string;
    twoFactorAuthenticationType?: string;
  }) => Promise<UserClass | null>;
  getLoggedInUserFromCache: () => UserClass | null;
  twoFactorAuthPrompt?: TwoFactorAuthContextValue['prompt'];
  router?: NextRouter;
  client?: ApolloClient<NormalizedCacheObject>;
  children?: React.ReactNode;
  intl?: IntlShape;
  initialLoggedInUser?: UserClass | null;
};

type State = {
  loadingLoggedInUser: boolean;
  LoggedInUser: UserClass | null;
  errorLoggedInUser: Error | string | null;
};

class UserProvider extends React.Component<Props, State> {
  state: State = {
    loadingLoggedInUser: this.props.initialLoggedInUser ? false : true,
    // `_app` always provides the initial user (or `null`)
    LoggedInUser: this.props.initialLoggedInUser as UserClass | null,
    errorLoggedInUser: null,
  };

  async componentDidMount() {
    window.addEventListener('storage', this.checkLogin);

    // Disable auto-login on SignIn page
    if (Router.pathname !== '/signin') {
      try {
        await this.login();
      } catch (e) {
        // The user closed the 2FA prompt: they simply stay logged out, `login` already stored the error in the state
        if (get(e, 'cause.type') !== ERROR.TWO_FACTOR_AUTH_CANCELED) {
          throw e;
        }
      }
    }
  }

  componentWillUnmount() {
    window.removeEventListener('storage', this.checkLogin);
  }

  checkLogin = (event: StorageEvent) => {
    if (event.key === 'LoggedInUser') {
      if (event.oldValue && !event.newValue) {
        return this.setState({ LoggedInUser: null });
      }
      if (!event.oldValue && event.newValue) {
        const { value } = JSON.parse(event.newValue);
        return this.setState({ LoggedInUser: new UserClass(value) });
      }

      // Both values are set here: the cases where one of them is missing are handled above
      const { value: oldValue } = JSON.parse(event.oldValue!);
      const { value } = JSON.parse(event.newValue!);

      if (!isEqual(oldValue, value)) {
        this.setState({ LoggedInUser: new UserClass(value) });
      }
    }
  };

  logout = async ({ redirect, skipQueryRefetch }: { redirect?: string; skipQueryRefetch?: boolean } = {}) => {
    auth.logout();

    this.setState({ LoggedInUser: null, errorLoggedInUser: null });
    // Clear the Apollo store without automatically refetching queries
    // `client` and `router` are injected by `withApollo` and `withRouter`
    await this.props.client!.clearStore();

    // By default, we refetch all queries to make sure we don't display stale data
    if (!skipQueryRefetch) {
      await this.props.client!.reFetchObservableQueries();
    } else {
      // Send any request to API to clear rootRedirectDashboard cookie
      await this.props.client!.query({
        query: loggedInUserQuery,
        context: API_V1_CONTEXT,
        fetchPolicy: 'network-only',
      });
    }

    if (redirect) {
      this.props.router!.push({
        pathname: redirect,
      });
    }
  };

  login = async (token?: string): Promise<UserClass | null | undefined> => {
    const { getLoggedInUser, twoFactorAuthPrompt, intl } = this.props;

    try {
      const LoggedInUser = token ? await getLoggedInUser({ token }) : await getLoggedInUser();
      this.setState({
        loadingLoggedInUser: false,
        errorLoggedInUser: null,
        LoggedInUser,
      });
      return LoggedInUser;
    } catch (error) {
      // Malformed tokens are detected and removed by the frontend in `lib/hooks/withLoggedInUser.js` (search for "malformed")
      // Invalid tokens are ignored in the API, the user is treated as unauthenticated (see `parseJwt` in `server/middleware/authentication.js`)
      // There can therefore only be two types of errors here:
      // - Network/server errors: we'll display a message
      // - Expired tokens: we'll logout the user with a "Your session has expired. Please sign-in again." message
      const errorType = get(error, 'networkError.result.error.type');

      // For expired tokens, we directly logout & show a toast as we want to make sure it gets
      // displayed not matter what page the user is on.
      if (!token && errorType === 'jwt_expired') {
        this.logout();
        this.setState({ loadingLoggedInUser: false });
        const message = formatErrorMessage(intl, createError(ERROR.JWT_EXPIRED));
        toast({ variant: 'error', message });
        return null;
      }

      if ((error as Error).message.includes('Two-factor authentication is enabled')) {
        while (true) {
          try {
            const token = getFromLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN);
            type PromptOptions = NonNullable<Parameters<TwoFactorAuthContextValue['prompt']['open']>[0]>;
            // The token was stored by the failed login
            const decodedToken = decodeJwt(token!) as {
              supported2FAMethods?: PromptOptions['supportedMethods'];
              authenticationOptions?: PromptOptions['authenticationOptions'];
            };

            // Injected by `withTwoFactorAuthenticationPrompt`
            const result = await twoFactorAuthPrompt!.open({
              supportedMethods: decodedToken.supported2FAMethods,
              authenticationOptions: decodedToken.authenticationOptions,
              allowRecovery: true,
            });

            // An empty result means the prompt is already open elsewhere. This could either be due to
            // React strict mode calling lifecycle methods twice or a developer mistake. The safest option is to early
            // return and let the other prompt handle the result.
            if (!result) {
              return;
            }

            const LoggedInUser = await getLoggedInUser({
              token: getFromLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN),
              twoFactorAuthenticatorCode: result.code,
              twoFactorAuthenticationType: result.type,
            });
            if (result.type === 'recovery_code') {
              this.props.router!.replace({
                pathname: '/dashboard/[slug]/user-security',
                query: { slug: LoggedInUser!.collective.slug },
              });
            } else {
              this.setState({
                loadingLoggedInUser: false,
                errorLoggedInUser: null,
                LoggedInUser,
              });
            }
            removeFromLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN);

            return LoggedInUser;
          } catch (e) {
            const apiError = e as ApiError;
            this.setState({ loadingLoggedInUser: false, errorLoggedInUser: apiError.message });

            // Stop loop if user cancelled the prompt
            if (apiError.type === 'TWO_FACTOR_AUTH_CANCELED') {
              throw new Error(formatErrorMessage(intl, apiError)!, { cause: e });
            }

            // Stop loop if too many requests or token is invalid
            if (
              apiError.type === 'too_many_requests' ||
              (apiError.type === 'unauthorized' && apiError.message.includes('Cannot use this token'))
            ) {
              throw new Error(apiError.message, { cause: e });
            }

            // Otherwise, retry 2fa prompt and show error
            toast({ variant: 'error', message: apiError.message });
          }
        }
      } else {
        // Store the error
        this.setState({ loadingLoggedInUser: false, errorLoggedInUser: (error as Error).message });
      }
    }
  };

  /**
   * Same as `login` but skip loading the user from localStorage cache. Note
   * that Apollo keeps a local cache too, so you should first use
   * [refetchQueries](https://www.apollographql.com/docs/react/api/react-apollo.html#graphql-mutation-options-refetchQueries)
   * if you really need to be up-to-date with server.
   */
  refetchLoggedInUser = async () => {
    const { getLoggedInUser } = this.props;
    try {
      const LoggedInUser = await getLoggedInUser();
      this.setState({
        errorLoggedInUser: null,
        loadingLoggedInUser: false,
        LoggedInUser,
      });
    } catch (error) {
      this.setState({ loadingLoggedInUser: false, errorLoggedInUser: error as Error });
    }
    return true;
  };

  /**
   * Reloads the logged in user from the Apollo cache
   */
  updateLoggedInUserFromCache = () => {
    const { getLoggedInUserFromCache } = this.props;
    const LoggedInUser = getLoggedInUserFromCache();
    this.setState({ LoggedInUser });
  };

  render() {
    return (
      <UserContext.Provider
        value={{
          ...this.state,
          logout: this.logout,
          login: this.login,
          refetchLoggedInUser: this.refetchLoggedInUser,
          updateLoggedInUserFromCache: this.updateLoggedInUserFromCache,
        }}
      >
        {this.props.children}
      </UserContext.Provider>
    );
  }
}

const { Consumer: UserConsumer } = UserContext;

type WithInitialProps<P> = React.ComponentType<P> & { getInitialProps?: (context: NextPageContext) => unknown };

const withUser = <P extends object>(WrappedComponent: WithInitialProps<P>) => {
  // Context values are provided by the HOC, but callers can still pass them as props to override them
  const WithUser = (props: Omit<P, keyof UserContextValue> & Partial<Pick<P, keyof UserContextValue & keyof P>>) => (
    <UserConsumer>{context => <WrappedComponent {...(context as UserContextValue)} {...(props as P)} />}</UserConsumer>
  );

  WithUser.getInitialProps = async (context: NextPageContext) => {
    return WrappedComponent.getInitialProps ? await WrappedComponent.getInitialProps(context) : {};
  };

  return WithUser;
};

export default injectIntl(
  withApollo(withLoggedInUser(withTwoFactorAuthenticationPrompt(withRouter(injectIntl(UserProvider))))),
);

export { withUser };
