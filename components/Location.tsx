import React from 'react';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';
import { isURL } from 'validator';

import Container from './Container';
import { Flex } from './Grid';
import Map from './Map';
import StyledLink from './StyledLink';
import { P } from './Text';

const LocationSection = styled.section`
  text-align: center;
`;

interface LocationProps {
  showTitle?: boolean;
  location?: {
    name?: string;
    address?: string;
    lat?: number;
    long?: number;
    country?: string;
  } | null;
}

/**
 * @deprecated Use `@/components/ui/Location` instead.
 */
function Location({ location, showTitle = true }: Readonly<LocationProps>) {
  if (!location) {
    return null;
  }

  const { name, address, lat, long, country } = location;
  if (name === 'Online') {
    if (address && isURL(address)) {
      return (
        <Flex flexDirection="column" alignItems="center">
          <P textAlign="center">
            <StyledLink openInNewTabNoFollow href={address}>
              {address}
            </StyledLink>
          </P>
        </Flex>
      );
    } else {
      return (
        <P textAlign="center">
          <FormattedMessage id="Location.online" defaultMessage="Online" />
        </P>
      );
    }
  } else if (!name && !address && !lat && !long && !country) {
    return null;
  }

  // Missing coordinates are coerced to `NaN`, which selects the search link (an empty address is looked up as "undefined")
  const openStreetMapLink =
    isNaN(lat as number) || isNaN(long as number)
      ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(address as string)}`
      : `https://www.openstreetmap.org/?mlat=${lat}&amp;mlon=${long}#map=16/${lat}/${long}`;

  return (
    <LocationSection id="location">
      <Container margin="30px 10px">
        {showTitle && <h1>Location</h1>}
        <Container font-size="1.05rem" margin="5px 0px">
          {name}
        </Container>
        <Container className="address" color="black.600">
          <StyledLink href={openStreetMapLink} openInNewTab>
            {[address, country].filter(Boolean).join(', ')}
          </StyledLink>
        </Container>
      </Container>
      {lat && long && (
        <div className="relative h-80 border">
          <Map lat={lat} long={long} />
        </div>
      )}
    </LocationSection>
  );
}

export default Location;
