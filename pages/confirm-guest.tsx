import React, { Fragment } from 'react';
import { useMutation } from '@apollo/client';
import { Email } from '@styled-icons/material/Email';
import type { Request } from 'express';
import { useRouter } from 'next/router';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { useTheme } from 'styled-components';

import { gql } from '../lib/graphql/helpers';
import type {
  ConfirmGuestAccountMutation,
  ConfirmGuestAccountMutationVariables,
} from '../lib/graphql/types/v2/graphql';
import { removeGuestTokens } from '../lib/guest-accounts';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';

import Container from '../components/Container';
import { Box } from '../components/Grid';
import { getI18nLink } from '../components/I18nFormatters';
import Link from '../components/Link';
import MessageBox from '../components/MessageBox';
import MessageBoxGraphqlError from '../components/MessageBoxGraphqlError';
import Page from '../components/Page';
import Spinner from '../components/Spinner';
import { P } from '../components/Text';

const STATUS = {
  SUBMITTING: 'SUBMITTING',
  SUCCESS: 'SUCCESS',
  ERROR: 'ERROR',
};

const confirmGuestAccountMutation = gql`
  mutation ConfirmGuestAccount($email: EmailAddress!, $token: String!) {
    confirmGuestAccount(email: $email, emailConfirmationToken: $token) {
      accessToken
      account {
        id
        slug
        name
      }
    }
  }
`;

const MESSAGES = defineMessages({
  pageTitle: {
    id: 'confirmGuest.title',
    defaultMessage: 'Account verification',
  },
});

const ConfirmGuestPage = () => {
  const intl = useIntl();
  const theme = useTheme();
  const router = useRouter();
  const { login } = useLoggedInUser();
  const [status, setStatus] = React.useState(STATUS.SUBMITTING);
  const [callConfirmGuestAccount, { error, data }] = useMutation<
    ConfirmGuestAccountMutation,
    ConfirmGuestAccountMutationVariables
  >(confirmGuestAccountMutation);
  const { token, email } = router.query;

  const confirmGuestAccount = async () => {
    try {
      const response = await callConfirmGuestAccount({ variables: { email: email as string, token: token as string } });
      // The mutation rejects on errors, so it resolves with data
      const { accessToken, account } = response.data!.confirmGuestAccount;
      removeGuestTokens([email as string]);
      setStatus(STATUS.SUCCESS);
      await login(accessToken);
      router.push(`/${account.slug}`);
    } catch {
      setStatus(STATUS.ERROR);
    }
  };

  // Auto-submit on mount, or switch to "Pick profile"
  React.useEffect(() => {
    if (!email) {
      setStatus(STATUS.ERROR);
    } else {
      // Directly submit the confirmation
      setStatus(STATUS.SUBMITTING);
      confirmGuestAccount();
    }
  }, []);

  return (
    <Page title={intl.formatMessage(MESSAGES.pageTitle)}>
      <Container
        display="flex"
        py={[5, 6, 150]}
        px={2}
        flexDirection="column"
        alignItems="center"
        background="linear-gradient(180deg, #EBF4FF, #FFFFFF)"
      >
        {status === STATUS.SUBMITTING && (
          <Fragment>
            <Box my={3}>
              <Email size={42} color={theme.colors.primary[500]} />
            </Box>
            <MessageBox type="info" isLoading>
              <FormattedMessage id="confirmEmail.validating" defaultMessage="Validating your email address..." />
            </MessageBox>
          </Fragment>
        )}
        {status === STATUS.SUCCESS && (
          <Fragment>
            <Container mb={3} pb={3} px={4} textAlign="center" boxShadow="0px 8px 8px -10px rgb(146 146 146 / 40%)">
              <Box my={3}>
                <Email size={42} color={theme.colors.green[500]} />
              </Box>
              <strong>
                <FormattedMessage id="confirmEmail.success" defaultMessage="Your email has been confirmed" />
              </strong>
            </Container>
            <Container textAlign="center" p={2}>
              <Box my={2}>
                <Spinner size={32} />
              </Box>
              {data?.confirmGuestAccount?.account && (
                <P fontSize="13px" lineHeight="18px" textAlign="center">
                  <FormattedMessage id="confirmGuest.redirecting" defaultMessage="Redirecting to your profile..." />
                  <br />
                  <FormattedMessage
                    id="confirmGuest.dontWait"
                    defaultMessage="If you don't wish to wait, click <Link>here</Link>."
                    values={{
                      Link: getI18nLink({
                        as: Link,
                        href: `/${data.confirmGuestAccount?.account.slug}`,
                      }),
                    }}
                  />
                </P>
              )}
            </Container>
          </Fragment>
        )}
        {status === STATUS.ERROR && (
          <Fragment>
            <Box my={3}>
              <Email size={42} color={theme.colors.red[500]} />
            </Box>
            <MessageBoxGraphqlError error={error} />
          </Fragment>
        )}
      </Container>
    </Page>
  );
};

ConfirmGuestPage.getInitialProps = ({ req: { query } }: { req: Request }) => {
  return { token: query.token, email: query.email };
};

// next.js export
// ts-unused-exports:disable-next-line
export default ConfirmGuestPage;
