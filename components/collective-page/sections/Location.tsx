import React from 'react';
import { FormattedMessage } from 'react-intl';

import { isEmptyCollectiveLocation } from '../../../lib/collective';
import useLoggedInUser from '../../../lib/hooks/useLoggedInUser';

import Container from '../../Container';
import { Box } from '../../Grid';
import LocationComponent from '../../Location';
import { P } from '../../Text';
import ContainerSectionContent from '../ContainerSectionContent';
import SectionTitle from '../SectionTitle';

type LocationEvent = Parameters<typeof isEmptyCollectiveLocation>[0] & {
  location?: { name?: string | null; url?: string | null } | null;
  privateInstructions?: string | null;
};

const isEmptyOnlineLocation = (event: LocationEvent) => {
  return event.location?.name === 'Online' && !event.location.url && !event.privateInstructions;
};

const Location = ({ collective: event, refetch }: { collective: LocationEvent; refetch: () => Promise<unknown> }) => {
  const { LoggedInUser } = useLoggedInUser();
  const prevLoggedInUser = React.useRef(LoggedInUser);

  React.useEffect(() => {
    if (LoggedInUser && !prevLoggedInUser.current) {
      // To make sure user gets access to privateInstructions
      refetch();
      prevLoggedInUser.current = LoggedInUser;
    }
  }, [LoggedInUser, refetch]);

  if (isEmptyCollectiveLocation(event) || isEmptyOnlineLocation(event)) {
    return null;
  }

  return (
    <Box pb={4}>
      <ContainerSectionContent pb={4}>
        <SectionTitle textAlign="center">
          <FormattedMessage id="SectionLocation.Title" defaultMessage="Location" />
        </SectionTitle>
        <LocationComponent
          // Only the fields displayed by the location are selected, null values are handled like missing ones
          location={(event.location ?? undefined) as React.ComponentProps<typeof LocationComponent>['location']}
          showTitle={false}
        />
        {event.privateInstructions && (
          <Container maxWidth={700} mx="auto" mt={4}>
            <P fontWeight="bold" fontSize="18px">
              <FormattedMessage id="event.privateInstructions.label" defaultMessage="Private instructions" />
            </P>
            <P mt={3} fontSize="14px" whiteSpace="pre-wrap">
              {event.privateInstructions}
            </P>
          </Container>
        )}
      </ContainerSectionContent>
    </Box>
  );
};

export default Location;
