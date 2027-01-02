import React from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import NextIllustration from '../collectives/HomeNextIllustration';
import { Box, Flex, Grid } from '../Grid';
import Link from '../Link';
import { SectionTitle } from '../marketing/Text';
import StyledButton from '../StyledButton';
import StyledCard from '../StyledCard';
import StyledLink from '../StyledLink';
import { P } from '../Text';

import NeedHelp from './NeedHelpSection';

const TopicCard = styled(StyledCard)`
  border-width: 1px;
  border-color: transparent;

  &:focus,
  &:active,
  &:hover {
    border-color: #1869f5;
  }
`;

const topics = [
  {
    iconSrc: '/static/images/help-and-support/collectiveProfile-icon.png',
    id: 'collectiveProfiles',
    link: 'https://documentation.opencollective.com/collectives/collectives',
  },
  {
    iconSrc: '/static/images/help-and-support/fiscalHosts-icon.png',
    id: 'fiscalHosts',
    link: 'https://documentation.opencollective.com/fiscal-hosts/fiscal-hosts',
  },
  {
    iconSrc: '/static/images/help-and-support/contributions-icon.png',
    id: 'contributions',
    link: 'https://documentation.opencollective.com/giving-to-collectives/giving-to-collectives',
  },
  {
    iconSrc: '/static/images/help-and-support/expenses-icon.png',
    id: 'expenses',
    link: 'https://documentation.opencollective.com/expenses-and-getting-paid/expenses-and-getting-paid',
  },
  {
    iconSrc: '/static/images/help-and-support/projects-icon.png',
    id: 'projects',
    link: 'https://documentation.opencollective.com/collectives/managing-money/projects',
  },
  {
    iconSrc: '/static/images/help-and-support/security-icon.png',
    id: 'security',
    link: 'https://documentation.opencollective.com/getting-started/security-for-accounts',
  },
] as const;

const messages = defineMessages({
  collectiveProfiles: {
    id: 'helpAndSupport.collectiveProfiles',
    defaultMessage: 'Collective Profiles',
  },
  fiscalHosts: {
    id: 'helpAndSupport.fiscalHosts',
    defaultMessage: 'Fiscal Hosts',
  },
  contributions: {
    id: 'Contributions',
    defaultMessage: 'Contributions',
  },
  expenses: {
    id: 'Expenses',
    defaultMessage: 'Expenses',
  },
  projects: {
    id: 'Projects',
    defaultMessage: 'Projects',
  },
  security: {
    id: 'Security',
    defaultMessage: 'Security',
  },
});

const BrowseTopics = () => {
  const { formatMessage } = useIntl();
  return (
    <React.Fragment>
      <Flex flexDirection="column" px="16px" alignItems="center" my="120px">
        <Flex
          width={[null, '568px', null, '1020px']}
          alignItems="center"
          mb={['24px', '48px']}
          justifyContent="space-between"
        >
          <Box>
            <SectionTitle textAlign="center">
              <FormattedMessage id="helpAndSupport.browseTopics" defaultMessage="Browse Topics" />
            </SectionTitle>
          </Box>
          <Box display={['none', 'inline-block']}>
            <Link href="https://documentation.opencollective.com" openInNewTab>
              <StyledButton minWidth={110} buttonStyle="marketing" whiteSpace="nowrap">
                <FormattedMessage id="helpAndSupport.viewAll" defaultMessage="View All" />
              </StyledButton>
            </Link>
          </Box>
        </Flex>
        <Grid
          justifyContent="center"
          alignItems="center"
          width={['100%', '568px', '864px', null, null, '1020px']}
          gridTemplateColumns={[null, 'repeat(2, 288px)', null, `repeat(3, 320px)`]}
          gridGap={['30px', null, '24px']}
        >
          {topics.map(({ id, iconSrc, link }) => (
            <StyledLink key={id} href={link} openInNewTab className="group">
              <TopicCard
                width={['288px', null, '272px', null, '320px']}
                padding="24px"
                borderRadius="16px"
                boxShadow="0px 8px 20px rgba(41, 41, 42, 0.07)"
                borderWidth="0"
              >
                <P
                  fontSize="24px"
                  fontWeight="500"
                  lineHeight="32px"
                  letterSpacing="-0.008em"
                  color="black.900"
                  mb="24px"
                >
                  {formatMessage(messages[id])}
                </P>
                <Box>
                  <NextIllustration
                    width={64}
                    height={64}
                    src={iconSrc}
                    alt={`${id} illustration`}
                    // The easing goes past the final pose, then comes back: a little wiggle
                    className="transition-transform duration-500 ease-[cubic-bezier(0.3,2.5,0.5,1)] motion-safe:group-hover:scale-110 motion-safe:group-hover:-rotate-6 motion-safe:group-focus-visible:scale-110 motion-safe:group-focus-visible:-rotate-6"
                  />
                </Box>
              </TopicCard>
            </StyledLink>
          ))}
        </Grid>
        <Box mt="24px" display={[null, 'none']}>
          <Link href="/">
            <StyledButton minWidth={288} my={[2, null, 0]} mr={[0, 3]} buttonStyle="marketing" whiteSpace="nowrap">
              <FormattedMessage id="helpAndSupport.viewAll" defaultMessage="View All" />
            </StyledButton>
          </Link>
        </Box>
      </Flex>

      <NeedHelp
        title={
          <FormattedMessage
            id="helpAndSupport.contactDescription"
            defaultMessage="Couldn’t find what you were looking for?"
          />
        }
        actions={
          <Link href="/contact">
            <StyledButton minWidth={134} buttonStyle="marketing" whiteSpace="nowrap">
              <FormattedMessage id="contactUs" defaultMessage="Contact us" />
            </StyledButton>
          </Link>
        }
      />
    </React.Fragment>
  );
};

export default BrowseTopics;
