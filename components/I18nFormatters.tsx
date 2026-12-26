import React from 'react';
import { FormattedMessage } from 'react-intl';

import Link from './Link';
import StyledLink from './StyledLink';

// utility library
export const getI18nLink =
  (linkProps: Record<string, unknown> & { icon?: React.ReactNode; children?: React.ReactNode }) =>
  (chunks: React.ReactNode) => (
    <StyledLink color="var(--color-primary)" {...linkProps}>
      {linkProps?.icon || null}
      {linkProps?.children || chunks}
    </StyledLink>
  );

// ts-unused-exports:disable-next-line
export const I18nParagraph = (chunks: React.ReactNode) => <p>{chunks}</p>;
export const I18nBold = (chunks: React.ReactNode) => <strong>{chunks}</strong>;
const I18nItalic = (chunks: React.ReactNode) => <i>{chunks}</i>;
// ts-unused-exports:disable-next-line
export const I18nCode = (chunks: React.ReactNode) => <code>{chunks}</code>;
// ts-unused-exports:disable-next-line
export const I18nOrderedList = (chunks: React.ReactNode) => <ol className="list-inside list-decimal">{chunks}</ol>;
// ts-unused-exports:disable-next-line
export const I18nUnorderedList = (chunks: React.ReactNode) => <ul className="list-inside list-disc">{chunks}</ul>;
// ts-unused-exports:disable-next-line
export const I18nListItem = (chunks: React.ReactNode) => <li>{chunks}</li>;

export const I18nUnderline = (chunks: React.ReactNode) => <u>{chunks}</u>;
export const I18nSupportLink = (chunks: React.ReactNode[]) => (
  <StyledLink as={Link} openInNewTab href="/contact">
    {chunks.length ? chunks : <FormattedMessage defaultMessage="support" id="o42xrK" />}
  </StyledLink>
);
export const I18nSignInLink = (chunks: React.ReactNode) => (
  <StyledLink
    as={Link}
    href={{ pathname: '/signin', query: { next: typeof window !== 'undefined' ? window.location.pathname : '' } }}
  >
    {chunks}
  </StyledLink>
);

// ts-unused-exports:disable-next-line
export const I18nTOSLink = (msg: React.ReactNode) => (
  <StyledLink as={Link} href="/tos">
    <span>{msg}</span>
  </StyledLink>
);

// ts-unused-exports:disable-next-line
export const I18nPrivacyLink = (msg: React.ReactNode) => (
  <StyledLink as={Link} href="/privacypolicy">
    <span>{msg}</span>
  </StyledLink>
);

export const i18nWithColon = (item: React.ReactNode) => (
  <FormattedMessage id="withColon" defaultMessage="{item}:" values={{ item }} />
);

export const WebsiteName = 'Open Collective';

/**
 * Allows some basic formatting of the message.
 *
 * @example
 * <FormattedMessage
 *   defaultMessage="A rich message with <strong>bold</strong>, <i>italic</i>, <code>code</code>, <u>underline</u>.{newLine}See props for more!"
 *   values={I18nFormatters}
 * />
 */
const I18nFormatters = {
  p: I18nParagraph,
  strong: I18nBold,
  i: I18nItalic,
  code: I18nCode,
  u: I18nUnderline,
  SupportLink: I18nSupportLink,
  SignInLink: I18nSignInLink,
  TOSLink: I18nTOSLink,
  PrivacyPolicyLink: I18nPrivacyLink,
  WebsiteName,
  ol: I18nOrderedList,
  ul: I18nUnorderedList,
  li: I18nListItem,
  newLine: <br />,
};

export default I18nFormatters;
