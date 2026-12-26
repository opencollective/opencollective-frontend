import React from 'react';
import { Email } from '@styled-icons/material/Email';
import type { NextPageContext } from 'next';
import { FormattedMessage } from 'react-intl';

import Container from '../components/Container';
import { Box } from '../components/Grid';
import MessageBox from '../components/MessageBox';
import Page from '../components/Page';
import { withUser } from '../components/UserProvider';

/**
 * Email Unsubscription page.
 */
type UnsubscribeEmailProps = {
  email?: string;
  slug?: string;
  type?: string;
  token?: string;
};

type UnsubscribeEmailState = { state?: string; errorMessage?: string };

class UnsubscribeEmail extends React.Component<UnsubscribeEmailProps, UnsubscribeEmailState> {
  static getInitialProps({ query }: NextPageContext) {
    return { email: query.email, slug: query.slug, type: query.type, token: query.token };
  }

  constructor(props: UnsubscribeEmailProps) {
    super(props);
    this.state = {
      state: 'unsubscribing',
    };
  }

  async componentDidMount() {
    let state: string, errorMessage: string | undefined, response: Promise<{ error?: { message: string } }> | undefined;
    await fetch(
      `/api/services/email/unsubscribe/${this.props.email}/${this.props.slug}/${this.props.type}/${this.props.token}`,
    ).then(res => {
      response = res.json();
    });
    // Assigned in the `then` above; if `fetch` rejects we never get here
    response!.then(res => {
      if (res.error) {
        state = 'error';
        errorMessage = res.error.message;
      } else {
        state = 'success';
      }
      this.setState({ state: state, errorMessage: errorMessage });
    });
  }

  getIconColor(state: string | undefined) {
    if (state === 'success') {
      return '#00A34C';
    } else if (state === 'error') {
      return '#CC1836';
    }
  }

  render() {
    return (
      <Page title="Unsubscribe Email" noRobots>
        <Container
          display="flex"
          py={[5, 6]}
          px={2}
          flexDirection="column"
          alignItems="center"
          background="linear-gradient(180deg, #EBF4FF, #FFFFFF)"
        >
          <Box my={3}>
            <Email size={42} color={this.getIconColor(this.state.state)} />
          </Box>
          {this.state.state === 'success' && (
            <MessageBox mb={3} type="success" withIcon>
              <FormattedMessage id="unsubscribe.success" defaultMessage="You've unsubscribed successfully!" />
            </MessageBox>
          )}
          {this.state.state === 'unsubscribing' && (
            <MessageBox mb={3} type="white" withIcon>
              <FormattedMessage id="unsubscribe.unsubscribing" defaultMessage="Unsubscribing your email..." />
            </MessageBox>
          )}
          {this.state.state === 'error' && (
            <MessageBox mb={3} type="error" withIcon>
              <span>{this.state.errorMessage}</span>
            </MessageBox>
          )}
        </Container>
      </Page>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(UnsubscribeEmail);
