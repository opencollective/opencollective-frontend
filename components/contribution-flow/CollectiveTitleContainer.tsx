import React from 'react';

import { getCollectivePageRoute } from '../../lib/url-helpers';

import Container from '../Container';
import Link from '../Link';
import StyledLink from '../StyledLink';

type CollectiveTitleContainerProps = {
  collective: Parameters<typeof getCollectivePageRoute>[0];
  useLink?: boolean;
  children: React.ReactNode;
  linkColor?: string;
};

const CollectiveTitleContainer = ({
  collective,
  useLink,
  children,
  linkColor = undefined,
}: CollectiveTitleContainerProps) => {
  if (useLink) {
    return (
      <StyledLink as={Link} href={getCollectivePageRoute(collective)} color={linkColor}>
        {children}
      </StyledLink>
    );
  } else {
    return <Container>{children}</Container>;
  }
};

export default CollectiveTitleContainer;
