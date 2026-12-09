import React from 'react';
import { FormattedMessage } from 'react-intl';

import Container from './Container';
import StyledLink from './StyledLink';

/** Returns info about email's provider, or null if unknown provider */
const getProvider = (email?: string) => {
  const providers = [
    {
      name: 'Gmail',
      regexp: /@gmail\.com$/,
      link: 'https://mail.google.com/mail/u/2/#advanced-search/subject=Open+Collective%3A+Sign+In&amp;subset=all&amp;within=2d',
    },
    {
      name: 'Outlook',
      regexp: /@(outlook|hotmail)\.(.+)$/,
      link: 'https://outlook.live.com/mail/inbox',
    },
  ];

  return providers.find(provider => provider.regexp.test(email as string));
};

/**
 * If email is recognized as a known provider (GMail/Hotmail), a button will be displayed
 * with a link to directly open user's inbox. Otherwise, this will return null;
 */
const OpenEmailProviderButton = ({
  email,
  children,
}: {
  email?: string;
  children: (button: React.ReactNode) => React.ReactNode;
}) => {
  const provider = getProvider(email);
  return !provider
    ? null
    : children(
        <Container mt="24px" mb="24px">
          <StyledLink data-cy="open-inbox-link" href={provider.link}>
            <FormattedMessage defaultMessage="Go to your mail" id="EDXxE/" />
          </StyledLink>
        </Container>,
      );
};

export default OpenEmailProviderButton;
