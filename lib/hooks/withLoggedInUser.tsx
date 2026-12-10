import React from 'react';
import type { ApolloClient, NormalizedCacheObject } from '@apollo/client';
import * as Sentry from '@sentry/browser';
import dayjs from 'dayjs';
import { decodeJwt } from 'jose';

import { exchangeLoginToken, refreshToken, refreshTokenWithTwoFactorCode } from '../api';
import { API_V1_CONTEXT } from '../graphql/helpers';
import { loggedInUserQuery } from '../graphql/v1/queries';
import { getFromLocalStorage, LOCAL_STORAGE_KEYS, setLocalStorage } from '../local-storage';
import LoggedInUser from '../LoggedInUser';

type WithLoggedInUserProps = {
  client?: ApolloClient<NormalizedCacheObject>;
};

type GetLoggedInUserOptions = {
  token?: string;
  twoFactorAuthenticatorCode?: string;
  twoFactorAuthenticationType?: string;
};

type WrappableComponent<P> = React.ComponentType<P> & {
  displayName?: string;
  getInitialProps?: (context: unknown) => Promise<Record<string, unknown>>;
};

const maybeRefreshSessionTokenAndStore = async (currentToken: string, isTwoFactorToken: boolean) => {
  const decodeResult = decodeJwt(currentToken);
  if (!decodeResult) {
    return null;
  }

  // Update token if it expires in less than a month
  // Without `exp`, the date is invalid and the token isn't refreshed
  const shouldUpdate = dayjs(decodeResult.exp! * 1000)
    .subtract(15, 'day')
    .isBefore(new Date());

  if (shouldUpdate) {
    // call to API again to exchange for long term token or 2FA token
    const res = await refreshToken(currentToken);
    const { token, error } = res;
    if (error) {
      return null;
    } else if (token) {
      setLocalStorage(
        isTwoFactorToken ? LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN : LOCAL_STORAGE_KEYS.ACCESS_TOKEN,
        token,
      );
      return token;
    }
  }

  return currentToken;
};

const withLoggedInUser = <P extends WithLoggedInUserProps = WithLoggedInUserProps>(
  WrappedComponent: WrappableComponent<P>,
) => {
  return class withLoggedInUser extends React.Component<P> {
    static async getInitialProps(context: unknown) {
      return typeof WrappedComponent.getInitialProps === 'function'
        ? await WrappedComponent.getInitialProps(context)
        : {};
    }

    static displayName = `withLoggedInUser(${WrappedComponent.displayName})`;

    getLoggedInUserFromServer = () => {
      return this.props
        .client!.query({ query: loggedInUserQuery, context: API_V1_CONTEXT, fetchPolicy: 'network-only' })
        .then(result => {
          const scope = Sentry.getCurrentScope();
          if (result.data?.LoggedInUser) {
            const user = result.data.LoggedInUser;
            scope.setUser({
              id: user.id,
              email: user.email,
              slug: user.collective?.slug,
              CollectiveId: user.collective?.id,
            });
            return new LoggedInUser(user);
          } else {
            scope.setUser(null);
            return null;
          }
        });
    };

    /**
     * If `token` is passed in `options`, function it will throw if
     * that token is invalid and it won't try to load user from the local cache
     * but instead force refetch it from the server.
     */
    getLoggedInUser = async (options: GetLoggedInUserOptions = {}) => {
      const { token = null, twoFactorAuthenticatorCode, twoFactorAuthenticationType } = options;

      // only Client Side for now
      if (!process.browser || !window) {
        return null;
      }

      if (token) {
        // Ensure token is valid
        const decodeResult = decodeJwt(token);
        if (!decodeResult || !decodeResult.exp) {
          throw new Error('Invalid token');
        }

        if (decodeResult.scope === 'session') {
          setLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN, token);
        }

        // We received directly a 'twofactorauth' prompt after login in with password
        else if (decodeResult.scope === 'twofactorauth') {
          if (twoFactorAuthenticatorCode && twoFactorAuthenticationType) {
            const newToken = await refreshTokenWithTwoFactorCode(token, {
              twoFactorAuthenticatorCode,
              twoFactorAuthenticationType,
            });
            setLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN, newToken);
          } else {
            setLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN, token);
            throw new Error('Two-factor authentication is enabled on this account. Please enter the code');
          }
        } else if (decodeResult.scope === 'login') {
          const { token: newToken, error } = await exchangeLoginToken(token);
          if (error || !newToken) {
            throw new Error(error || 'Invalid login token');
          }

          const decodedNewToken = decodeJwt(newToken);
          if (decodedNewToken.scope === 'twofactorauth') {
            setLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN, newToken);
            throw new Error('Two-factor authentication is enabled on this account. Please enter the code');
          }
          setLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN, newToken);
        } else {
          throw new Error(`Unsupported scope: ${decodeResult.scope}`);
        }
      } else {
        const localStorageToken =
          getFromLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN) ||
          getFromLocalStorage(LOCAL_STORAGE_KEYS.ACCESS_TOKEN);
        const isTwoFactorToken = !!getFromLocalStorage(LOCAL_STORAGE_KEYS.TWO_FACTOR_AUTH_TOKEN);

        if (!localStorageToken) {
          return null;
        }

        const decodedLocalStorageToken = decodeJwt(localStorageToken);

        // A null token means the token is malformed, clear it from local storage
        if (!decodedLocalStorageToken) {
          setLocalStorage(LOCAL_STORAGE_KEYS[isTwoFactorToken ? 'TWO_FACTOR_AUTH_TOKEN' : 'ACCESS_TOKEN'], null);
          return null;
        }

        if (isTwoFactorToken) {
          throw new Error('Two-factor authentication is enabled on this account. Please enter the code');
        }

        // refresh Access Token in the background if needed
        await maybeRefreshSessionTokenAndStore(localStorageToken, isTwoFactorToken);
      }

      // Synchronously
      return this.getLoggedInUserFromServer();
    };

    getLoggedInUserFromCache = () => {
      // `client` is always provided by `withApollo`
      const result = this.props.client!.readQuery({ query: loggedInUserQuery });
      return !result.LoggedInUser ? null : new LoggedInUser(result.LoggedInUser);
    };

    render() {
      const Component = WrappedComponent as React.ComponentType<P & WithLoggedInUserInjectedProps>;
      return (
        <Component
          getLoggedInUser={this.getLoggedInUser}
          getLoggedInUserFromCache={this.getLoggedInUserFromCache}
          {...this.props}
        />
      );
    }
  };
};

type WithLoggedInUserInjectedProps = {
  getLoggedInUser: (options?: GetLoggedInUserOptions) => Promise<LoggedInUser | null>;
  getLoggedInUserFromCache: () => LoggedInUser | null;
};

export default withLoggedInUser;
