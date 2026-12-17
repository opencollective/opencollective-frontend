import '@testing-library/jest-dom';

import React from 'react';
import { ApolloLink, Observable } from '@apollo/client';
import { MockedProvider } from '@apollo/client/testing';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IntlProvider } from 'react-intl';
import { ThemeProvider } from 'styled-components';

import type LoggedInUser from '../../lib/LoggedInUser';
import theme from '../../lib/theme';

import CommentForm from './CommentForm';

jest.mock('next/router', () => ({
  __esModule: true,
  withRouter: (Component: any) => Component,
  useRouter: () => ({ asPath: '/', query: {} }),
}));

jest.mock('../RichTextEditor', () => ({ onChange }: any) => (
  <textarea data-testid="comment-editor" onChange={e => onChange({ target: { value: e.target.value } })} />
));

const errorLink = new ApolloLink(
  () =>
    new Observable(observer => {
      observer.next({ errors: [{ message: 'You cannot edit or delete comments on expenses that are paid' }] });
      observer.complete();
    }),
);

describe('CommentForm', () => {
  it('displays the error and does not leave an unhandled rejection when posting fails', async () => {
    const unhandledRejections: any = [];
    const onUnhandledRejection = (reason: any) => unhandledRejections.push(reason);
    process.on('unhandledRejection', onUnhandledRejection);

    try {
      render(
        <MockedProvider link={errorLink}>
          <IntlProvider locale="en" messages={{}}>
            <ThemeProvider theme={theme}>
              <CommentForm
                ExpenseId="expense-id" // The form only needs the user to be set
                LoggedInUser={{ id: 1 } as LoggedInUser}
                loadingLoggedInUser={false}
              />
            </ThemeProvider>
          </IntlProvider>
        </MockedProvider>,
      );

      await userEvent.type(screen.getByTestId('comment-editor'), 'Hello');
      await userEvent.click(screen.getByRole('button', { name: 'Post reply' }));

      expect(
        await screen.findByText('You cannot edit or delete comments on expenses that are paid'),
      ).toBeInTheDocument();

      // Let pending promise rejections surface
      await new Promise(resolve => setTimeout(resolve, 0));
      await waitFor(() => expect(unhandledRejections).toEqual([]));
    } finally {
      process.off('unhandledRejection', onUnhandledRejection);
    }
  });
});
