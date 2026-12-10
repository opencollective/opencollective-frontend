// Open Collective Frontend imports
import React from 'react';
import { Clipboard } from '@styled-icons/feather/Clipboard';
import { Linkedin } from '@styled-icons/feather/Linkedin';
// Styled-icons
import { Mail } from '@styled-icons/feather/Mail';
import { Twitter } from '@styled-icons/feather/Twitter';
import copy from 'copy-to-clipboard';
import type { IntlShape, MessageValue } from 'react-intl';
import { defineMessages } from 'react-intl';

import { linkedInShareURL, mailToURL, tweetURL } from '../../lib/url-helpers';
import injectIntl from '@/lib/injectIntl';

import Container from '../Container';
import { Flex } from '../Grid';
import StyledLink from '../StyledLink';
import StyledRoundButton from '../StyledRoundButton';
import StyledTooltip from '../StyledTooltip';

const messages = defineMessages({
  shareTitle: {
    id: 'TierPage.Share.title',
    defaultMessage: 'Help {collective} reach their goal!',
  },
  copy: {
    id: 'Clipboard.Copy',
    defaultMessage: 'Copy to clipboard',
  },
  copied: {
    id: 'Clipboard.Copied',
    defaultMessage: 'Copied!',
  },
});

// Declares the values taken by the message above
const valueMessages = defineMessages<{ shareTitle: { collective: MessageValue } }>({
  shareTitle: messages.shareTitle,
});

let updateCopyBtnTimeout: ReturnType<typeof setTimeout> | null = null;

/**
 * Buttons to share the tier page.
 */
type ShareButtonsProps = {
  pageUrl: string;
  intl: IntlShape;
  collective: { name: string; twitterHandle?: string };
};

const ShareButtons = ({ pageUrl, intl, collective: { name, twitterHandle } }: ShareButtonsProps) => {
  const [copied, setCopied] = React.useState(false);
  const copyMsg = copied ? intl.formatMessage(messages.copied) : intl.formatMessage(messages.copy);
  const defaultShareTitle = intl.formatMessage(valueMessages.shareTitle, { collective: name });
  const twitterShareMsg = intl.formatMessage(valueMessages.shareTitle, {
    collective: twitterHandle ? `@${twitterHandle}` : name,
  });

  return (
    <Flex>
      <StyledLink title="Twitter" href={tweetURL({ url: pageUrl, text: twitterShareMsg })} openInNewTab>
        <StyledRoundButton size={40} mr="12px">
          <Twitter size={14} />
        </StyledRoundButton>
      </StyledLink>
      <StyledLink title="Linkedin" href={linkedInShareURL({ url: pageUrl, title: defaultShareTitle })} openInNewTab>
        <StyledRoundButton size={40} mr="12px">
          <Linkedin size={14} />
        </StyledRoundButton>
      </StyledLink>
      <StyledLink title="Mail" href={mailToURL('', { subject: defaultShareTitle })} openInNewTab>
        <StyledRoundButton size={40} mr="12px">
          <Mail size={14} />
        </StyledRoundButton>
      </StyledLink>
      <StyledTooltip
        delayHide={0}
        content={() => (
          <Container minWidth={125} textAlign="center">
            {copyMsg}
          </Container>
        )}
      >
        <StyledRoundButton
          size={40}
          onClick={async () => {
            const success = await copy(pageUrl);
            if (!success) {
              return;
            }

            setCopied(true);
            if (updateCopyBtnTimeout) {
              clearTimeout(updateCopyBtnTimeout);
            }
            updateCopyBtnTimeout = setTimeout(() => {
              setCopied(false);
              updateCopyBtnTimeout = null;
            }, 3000);
          }}
        >
          <Clipboard size={15} />
        </StyledRoundButton>
      </StyledTooltip>
    </Flex>
  );
};

export default injectIntl(ShareButtons);
