import React from 'react';
import { Mail } from '@styled-icons/feather/Mail';
import { get } from 'lodash-es';
import { FormattedMessage } from 'react-intl';

import type LoggedInUser from '../../../lib/LoggedInUser';

import ContactCollectiveBtn from '../../ContactCollectiveBtn';
import Container from '../../Container';
import ContributorCard from '../../ContributorCard';
import StyledButton from '../../StyledButton';
import { H2, Span } from '../../Text';
import ContainerSectionContent from '../ContainerSectionContent';

const COLLECTIVE_CARD_WIDTH = 144;

/**
 * Our Team section for the About section category
 */
const SectionOurTeam = ({
  collective,
  coreContributors,
  LoggedInUser,
}: {
  collective: {
    id: number;
    slug: string;
    currency?: React.ComponentProps<typeof ContributorCard>['currency'];
    canContact?: boolean;
  } & React.ComponentProps<typeof ContactCollectiveBtn>['collective'];
  coreContributors: Array<React.ComponentProps<typeof ContributorCard>['contributor']>;
  LoggedInUser?: LoggedInUser | null;
}) => {
  const loggedUserCollectiveId = get(LoggedInUser, 'CollectiveId');

  return (
    <ContainerSectionContent py={[3, 4]}>
      <Container width="100%" maxWidth={700} margin="0 auto">
        <H2 textAlign="center" fontSize="20px" lineHeight="28px" fontWeight="500" color="black.700" mb={4}>
          <FormattedMessage id="OurTeam" defaultMessage="Our team" />
        </H2>
        <Container display="flex" flexWrap="wrap" justifyContent="space-evenly" py={2}>
          {coreContributors.map(contributor => (
            <ContributorCard
              key={contributor.id}
              m={2}
              width={COLLECTIVE_CARD_WIDTH}
              height="auto"
              contributor={contributor}
              currency={collective.currency}
              collectiveId={collective.id}
              collectiveSlug={collective.slug}
              isLoggedUser={loggedUserCollectiveId === contributor.collectiveId}
              hideTotalAmountDonated
            />
          ))}
        </Container>
        {collective.canContact && (
          <Container display="flex" flexDirection="column" alignItems="center">
            <ContactCollectiveBtn collective={collective} LoggedInUser={LoggedInUser}>
              {btnProps => (
                <StyledButton {...btnProps} buttonStyle="secondary" mt={[3, 4]}>
                  <Span mr="8px">
                    <Mail size={16} />
                  </Span>
                  <FormattedMessage defaultMessage="Contact Collective" id="FAYdqn" />
                </StyledButton>
              )}
            </ContactCollectiveBtn>
          </Container>
        )}
      </Container>
    </ContainerSectionContent>
  );
};

export default React.memo(SectionOurTeam);
