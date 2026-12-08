import React from 'react';
import type { MutationFunction } from '@apollo/client';
import { graphql } from '@apollo/client/react/hoc';
import { Email } from '@styled-icons/material/Email';
import { get } from 'lodash-es';
import { ArrowLeft } from 'lucide-react';
import type { NextPageContext } from 'next';
import { FormattedMessage } from 'react-intl';

import { gql } from '../lib/graphql/helpers';
import type { ConfirmEmailMutation, ConfirmEmailMutationVariables } from '../lib/graphql/types/v2/graphql';
import type { UserContextProps } from '../lib/hooks/useLoggedInUser';

import Container from '../components/Container';
import { Box } from '../components/Grid';
import Link from '../components/Link';
import MessageBox from '../components/MessageBox';
import Page from '../components/Page';
import { Button } from '../components/ui/Button';
import { withUser } from '../components/UserProvider';

type ConfirmEmailError = { message?: string; extensions?: { code?: unknown } };

type ConfirmEmailFn = MutationFunction<ConfirmEmailMutation, ConfirmEmailMutationVariables>;

class ConfirmEmailPage extends React.Component<{
  token: string;
  loadingLoggedInUser: boolean;
  confirmEmail: ConfirmEmailFn;
  refetchLoggedInUser: UserContextProps['refetchLoggedInUser'];
  login: UserContextProps['login'];
}> {
  static getInitialProps({ query }: NextPageContext) {
    return { token: query.token };
  }

  state: { status: string; error: ConfirmEmailError | null; validationTriggered: boolean } = {
    status: 'submitting',
    error: null,
    validationTriggered: false,
  };

  componentDidMount() {
    if (!this.props.loadingLoggedInUser) {
      this.triggerEmailValidation();
    }
  }

  componentDidUpdate() {
    if (!this.state.validationTriggered && !this.props.loadingLoggedInUser) {
      this.triggerEmailValidation();
    }
  }

  /**
   * The reason for the logic around the trigger of this function is that `refetchLoggedInUser`
   * will not be effective if user is already loading (Apollo discards duplicate queries).
   */
  async triggerEmailValidation() {
    try {
      this.setState({ validationTriggered: true });
      const result = await this.props.confirmEmail({ variables: { token: this.props.token } });
      // The mutation rejects on errors, so it resolves with data
      if (result.data!.confirmEmail.sessionToken) {
        await this.props.login(result.data!.confirmEmail.sessionToken);
      } else {
        await this.props.refetchLoggedInUser();
      }

      this.setState({ status: 'success' });
    } catch (e) {
      const error = get(e, 'graphQLErrors.0') || e;
      // The first GraphQL error of the `ApolloError`, or the thrown error itself
      this.setState({ status: 'error', error: error as ConfirmEmailError });
    }
  }

  getIconColor(status: string) {
    if (status === 'submitting') {
      return '#3385FF';
    } else if (status === 'error') {
      return '#CC1836';
    } else {
      return '#00A34C';
    }
  }

  render() {
    const { status, error } = this.state;

    return (
      <Page title="Email confirmation">
        <Container
          display="flex"
          py={[5, 6]}
          px={2}
          flexDirection="column"
          alignItems="center"
          background="linear-gradient(180deg, #EBF4FF, #FFFFFF)"
        >
          <Box my={3}>
            <Email size={42} color={this.getIconColor(status)} />
          </Box>
          {status === 'submitting' && (
            <MessageBox fontSize="16px" type="info" isLoading>
              <FormattedMessage id="confirmEmail.validating" defaultMessage="Validating your email address..." />
            </MessageBox>
          )}
          {status === 'success' && (
            <React.Fragment>
              <MessageBox fontSize="16px" mb={4} type="success" withIcon>
                <FormattedMessage id="confirmEmail.sucess" defaultMessage="Your email has been changed" />
              </MessageBox>
              <Link href="/dashboard">
                <Button variant="outline">
                  <ArrowLeft size={16} />
                  <FormattedMessage defaultMessage="Go back to your Dashboard" id="ReeYyf" />
                </Button>
              </Link>
            </React.Fragment>
          )}
          {status === 'error' && (
            <MessageBox fontSize="16px" type="error" withIcon>
              {/* `error` is set together with the `error` status */}
              {error!.extensions?.code === 'INVALID_TOKEN' ? (
                <FormattedMessage
                  id="confirmEmail.error.InvalidToken"
                  defaultMessage="The confirmation link is invalid or has expired"
                />
              ) : (
                error!.message
              )}
            </MessageBox>
          )}
        </Container>
      </Page>
    );
  }
}

const confirmUserEmailMutation = gql`
  mutation ConfirmEmail($token: NonEmptyString!) {
    confirmEmail(token: $token) {
      sessionToken
      individual {
        id
        email
      }
    }
  }
`;

const addConfirmUserEmailMutation = graphql<
  Record<string, unknown>,
  ConfirmEmailMutation,
  ConfirmEmailMutationVariables,
  { confirmEmail: ConfirmEmailFn }
>(confirmUserEmailMutation, {
  name: 'confirmEmail',
});

// next.js export
// ts-unused-exports:disable-next-line
export default addConfirmUserEmailMutation(withUser(ConfirmEmailPage));
