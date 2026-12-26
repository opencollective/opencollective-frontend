import React from 'react';
import { FormattedMessage } from 'react-intl';

import type LoggedInUser from '@/lib/LoggedInUser';

import Container from './Container';
import { Flex } from './Grid';
import Loading from './Loading';
import MessageBox from './MessageBox';
import type { PageProps } from './Page';
import Page from './Page';
import SignInOrJoinFree from './SignInOrJoinFree';
import { withUser } from './UserProvider';

type Props = Omit<PageProps, 'children' | 'loadingLoggedInUser' | 'LoggedInUser'> & {
  /** A child renderer to call when user is properly authenticated */
  children?: React.ReactNode | ((LoggedInUser: LoggedInUser) => React.ReactNode);
  /** Whether user can signup on this page */
  disableSignup?: boolean;
  /** Whether this page is limited to root users */
  rootOnly?: boolean;
  /** @ignore from withUser */
  loadingLoggedInUser?: boolean;
  /** @ignore from withUser */
  LoggedInUser?: LoggedInUser;
};

/**
 * A wrapper around `Page` that will display a spinner while user is loading.
 * If authentication fails, users will be prompted with a form to login that will
 * redirect them to the correct page once they do.
 *
 * Unless a `noRobots={true}` is provided, pages wrapped with this helper will not be indexed
 * by default.
 *
 * ## Usage
 *
 * ```jsx
 * <AuthenticatedPage>
 *   {(LoggedInUser) => (
 *     <div>
 *       Hello {LoggedInUser.collective.name}!
 *     </div>
 *   )}
 * </AuthenticatedPage>
 * ```
 */
class AuthenticatedPage extends React.Component<Props> {
  renderContent(loadingLoggedInUser: boolean | undefined, LoggedInUser?: LoggedInUser) {
    if (!LoggedInUser) {
      return (
        <Container display="flex" justifyContent="center" py={[5, null, 6]} px={2}>
          {loadingLoggedInUser ? (
            <Loading />
          ) : (
            <Flex flexDirection="column" alignItems="center">
              <MessageBox type="warning" mb={4} maxWidth={400} withIcon>
                <FormattedMessage
                  id="authorization.loginRequired"
                  defaultMessage="You need to be logged in to continue."
                />
              </MessageBox>
              <SignInOrJoinFree defaultForm="signin" disableSignup={this.props.disableSignup} />
            </Flex>
          )}
        </Container>
      );
    } else if (this.props.rootOnly && !LoggedInUser.isRoot) {
      return (
        <Flex flexDirection="column" alignItems="center">
          <MessageBox type="warning" my={[5, 6, 7]} maxWidth={400} withIcon>
            <FormattedMessage
              id="AuthenticatedPage.RootOnly"
              defaultMessage="This page is limited to site administrators"
            />
          </MessageBox>
        </Flex>
      );
    } else if (typeof this.props.children === 'function') {
      return this.props.children(LoggedInUser);
    } else {
      return this.props.children;
    }
  }

  render() {
    const { LoggedInUser, loadingLoggedInUser, ...pageProps } = this.props;

    return (
      <Page noRobots {...pageProps}>
        {this.renderContent(loadingLoggedInUser, LoggedInUser)}
      </Page>
    );
  }
}

export default withUser(AuthenticatedPage);
