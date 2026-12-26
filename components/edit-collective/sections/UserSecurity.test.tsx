import '@testing-library/jest-dom';

import React from 'react';
import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { render, screen } from '@testing-library/react';

import LoggedInUser from '../../../lib/LoggedInUser';
import { withRequiredProviders } from '../../../test/providers';

import { UserContext } from '../../UserProvider';

import UserSecurity from './UserSecurity';

describe('UserSecurity', () => {
  it('shows an error instead of crashing when the account fails to load', async () => {
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new ApolloLink(() => new Observable(observer => observer.error(new Error('Server unavailable')))),
    });

    const user = new LoggedInUser({ id: 1, collective: { slug: 'user' }, hasPassword: true });
    const userContext = {
      LoggedInUser: user,
      loadingLoggedInUser: false,
      errorLoggedInUser: null,
      logout: jest.fn(),
      login: jest.fn(),
      refetchLoggedInUser: jest.fn(),
      updateLoggedInUserFromCache: jest.fn(),
    };
    render(
      withRequiredProviders(
        <UserContext.Provider value={userContext}>
          <UserSecurity slug="user" />
        </UserContext.Provider>,
        { ApolloProvider: { client } },
      ),
    );

    expect(await screen.findByText(/A network error occurred/)).toBeInTheDocument();
    expect(screen.getByText('Two-factor authentication')).toBeInTheDocument();
  });
});
