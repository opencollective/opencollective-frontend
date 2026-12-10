import React from 'react';
import { FormattedMessage } from 'react-intl';

import type { ContributionFlowCollective } from '../contribution-flow/types';
import { Box } from '../Grid';
import HTMLContent from '../HTMLContent';
import { getI18nLink } from '../I18nFormatters';
import Link from '../Link';
import StyledLink from '../StyledLink';

import FAQ, { Content, Entry, Title } from './FAQ';

/**
 * FAQ associated to the new contribution flow.
 */
// The parent only has a contribution policy when it is an account with contributions
const getParentContributionPolicy = (collective: ContributionFlowCollective) =>
  collective.parent && 'contributionPolicy' in collective.parent ? collective.parent.contributionPolicy : undefined;

const ContributeFAQ = ({
  collective,
  ...props
}: { collective: ContributionFlowCollective } & Omit<React.ComponentProps<typeof FAQ>, 'ref'>) => (
  <FAQ withBorderLeft withNewButtons {...props}>
    <Entry>
      <Title>
        <FormattedMessage id="NewContributionFlow.FAQ.Secure.Title" defaultMessage="Is my contribution secure?" />
      </Title>
      <Content>
        <FormattedMessage
          id="ContributeFAQ.Safe"
          defaultMessage="Open Collective doesn't store sensitive payment data (e.g. Credit Card numbers), instead relying on our payment processor, Stripe, a secure solution that is widely adopted. If our systems are compromised, your payment information is not at risk, because we simply don't store it. <LearnMoreLink>Learn more</LearnMoreLink>."
          values={{
            LearnMoreLink: getI18nLink({
              openInNewTab: true,
              href: 'https://documentation.opencollective.com/advanced/security-for-accounts',
            }),
          }}
        />
      </Content>
    </Entry>
    <Entry>
      <Title>
        <FormattedMessage id="ContributeFAQ.PlatformTip.Title" defaultMessage="What is a platform tip?" />
      </Title>
      <Content>
        <FormattedMessage
          id="ContributeFAQ.PlatformTip.Content"
          defaultMessage="A platform tip is an optional donation from you to help maintain and improve the platform. <Link>Learn more</Link>"
          values={{
            Link: getI18nLink({
              openInNewTab: true,
              href: 'https://documentation.opencollective.com/giving-to-collectives/platform-tips',
            }),
          }}
        />
      </Content>
    </Entry>
    {(collective.contributionPolicy || getParentContributionPolicy(collective)) && (
      <Entry>
        <Title>
          <FormattedMessage
            id="ContributeFAQ.Policy.Title"
            defaultMessage="Does {name} have a contribution policy?"
            values={{ name: collective.name }}
          />
        </Title>
        <Content>
          {collective.contributionPolicy && <HTMLContent fontSize="13px" content={collective.contributionPolicy} />}
          {getParentContributionPolicy(collective) &&
            getParentContributionPolicy(collective) !== collective.contributionPolicy && (
              <HTMLContent fontSize="13px" content={getParentContributionPolicy(collective)} />
            )}
        </Content>
      </Entry>
    )}
    {collective.host.contributionPolicy && collective.name !== collective.host.name && (
      <Entry>
        <Title>
          <FormattedMessage
            id="ContributeFAQ.Policy.Title"
            defaultMessage="Does {name} have a contribution policy?"
            values={{ name: collective.host.name }}
          />
        </Title>
        <Content>
          <HTMLContent fontSize="13px" content={collective.host.contributionPolicy} />
        </Content>
      </Entry>
    )}
    <Entry>
      <Title>
        <FormattedMessage
          id="createProfile.faq.persoVSOrg.title"
          defaultMessage="What's the difference between an individual and an organization profile?"
        />
      </Title>
      <Content>
        <FormattedMessage
          id="createProfile.faq.persoVsOrg.content"
          defaultMessage="Organizations represent a company or entity, while individual profiles represent a person. Organization profiles can have multiple team members (individual profiles) who have access to edit it and make financial contributions in its name. If a contribution or expense is for a company, it's important to use an organization profile so the correct billing information shows up on receipts and invoices."
        />
      </Content>
    </Entry>
    <Entry>
      <Title>
        <FormattedMessage defaultMessage="What information is shared with the Collectives?" id="Ntwzwf" />
      </Title>
      <Content>
        <FormattedMessage
          defaultMessage="When you contribute to a Collective we share your email address with the Administrators. If you wish to keep your contribution private choose the ‘incognito’ profile. Read our <PrivacyPolicyLink>privacy policy</PrivacyPolicyLink>."
          id="LfwUBd"
          values={{ PrivacyPolicyLink: getI18nLink({ href: '/privacypolicy', openInNewTab: true, as: Link }) }}
        />
      </Content>
    </Entry>
    <Entry>
      <Title>
        <FormattedMessage
          id="ContributeDetails.faq.isIncognito.title"
          defaultMessage="What is an incognito contribution?"
        />
      </Title>
      <Content>
        <FormattedMessage
          id="ContributeDetails.faq.isIncognito.content"
          defaultMessage={`Publicly, the contribution amount and date will be visible in the transparent budget, but your identity will be obscured, appearing only as "incognito". The contribution will not be linked to your public profile.`}
        />
      </Content>
    </Entry>
    <Box mt={2}>
      <StyledLink
        as={StyledLink}
        href="https://documentation.opencollective.com/giving-to-collectives/payment-methods"
        openInNewTab
        fontSize="12px"
        color="black.700"
      >
        <FormattedMessage id="moreInfo" defaultMessage="More info" />
        &nbsp;&rarr;
      </StyledLink>
    </Box>
  </FAQ>
);

export default ContributeFAQ;
