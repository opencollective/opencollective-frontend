import React from 'react';
import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withRequiredProviders } from '../../test/providers';

import PersonalTokenSettings from './PersonalTokenSettings';

jest.mock('../WarnIfUnsavedChanges', () => ({ __esModule: true, default: () => null }));

describe('PersonalTokenSettings', () => {
  it('keeps the saved scopes when the token is updated again', async () => {
    const savedScopes: string[][] = [];
    let personalToken = {
      __typename: 'PersonalToken',
      id: 'token-1',
      name: 'My token',
      scope: ['account', 'expenses'],
      expiresAt: '2050-01-01',
      preAuthorize2FA: false,
      token: 'abcdef',
    };
    const link = new ApolloLink(({ operationName, variables }) => {
      if (operationName === 'UpdatePersonalToken') {
        personalToken = { ...personalToken, ...variables.personalToken };
        savedScopes.push(personalToken.scope);
        return Observable.of({ data: { updatePersonalToken: personalToken } });
      }
      return Observable.of({ data: { personalToken } });
    });
    const client = new ApolloClient({ link, cache: new InMemoryCache() });
    render(withRequiredProviders(<PersonalTokenSettings id="token-1" backPath="/" />, { ApolloProvider: { client } }));
    const save = async () => {
      const button = screen.getByRole('button', { name: 'Update token' });
      await userEvent.click(button);
      await waitFor(() => expect(button).toBeDisabled()); // No more changes to save
    };

    // Remove the last scope
    await userEvent.click(await screen.findByRole('combobox'));
    await userEvent.keyboard('{Backspace}{Escape}');
    await save();

    await userEvent.type(screen.getByDisplayValue('My token'), ' 2');
    await save();

    expect(savedScopes).toEqual([['account'], ['account']]);
  });
});
