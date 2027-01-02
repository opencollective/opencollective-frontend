import React, { Component } from 'react';
import { FormattedMessage } from 'react-intl';
import { isEmail } from 'validator';

import { Box } from '../components/Grid';
import { getI18nLink } from '../components/I18nFormatters';
import { SingingChoir } from '../components/illustrations/SingingChoir';
import OpenEmailProviderButton from '../components/OpenEmailProviderButton';
import Page from '../components/Page';
import { P } from '../components/Text';

class SignInLinkSent extends Component<{ email?: string }> {
  static async getInitialProps({
    res,
    query = {},
    router,
  }: {
    res?: { statusCode?: number; setHeader: (key: string, value: string) => void; end: () => void };
    query?: { email?: string | string[] };
    router?: { push: (url: string) => void };
  }) {
    if (query.email) {
      return { email: query.email as string };
    }

    if (res) {
      res.statusCode = 302;
      res.setHeader('Location', '/signin');
      res.end();
    } else {
      router!.push('/signin'); // Without a response, this is a client-side navigation: the router is always there
    }
    return {};
  }

  render() {
    const { email } = this.props;
    const isValidEmail = email && isEmail(email);
    return (
      <Page title="Login Link Sent" noRobots showFooter={false}>
        <div className="flex flex-col items-center px-4 pt-8 pb-32 text-center sm:pt-16">
          <SingingChoir className="w-full max-w-[624px]" />
          <P fontSize="32px" lineHeight="40px" fontWeight={700} color="black.900">
            <FormattedMessage id="SignIn.LinkSent" defaultMessage="Your magic link is on its way!" />
          </P>
          {isValidEmail && (
            <P fontSize="20px" lineHeight="28px" color="black.800" fontWeight={500} mt={4}>
              <FormattedMessage
                defaultMessage="We've sent it to {email}"
                id="Yh1nOL"
                values={{ email: <strong>{email}</strong> }}
              />
            </P>
          )}
          <OpenEmailProviderButton email={email}>
            {(button: React.ReactNode) => <Box mt={3}>{button}</Box>}
          </OpenEmailProviderButton>
          <P color="black.800" fontSize="16px" fontWeight={500} lineHeight="24px" my={4}>
            <FormattedMessage
              id="SignIn.SuccessDetails"
              defaultMessage="You’ll be redirected from the link in the email, you can safely close this tab."
            />
            <br />
            <FormattedMessage
              id="signinLinkSent."
              defaultMessage="<Link>Learn more</Link> about our login system."
              values={{
                Link: getI18nLink({
                  href: 'https://documentation.opencollective.com/advanced/security-for-accounts/logging-into-your-account',
                  openInNewTab: true,
                }),
              }}
            />
          </P>
        </div>
      </Page>
    );
  }
}

// next.js export
// ts-unused-exports:disable-next-line
export default SignInLinkSent;
