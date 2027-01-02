import React from 'react';
import { FormattedMessage } from 'react-intl';

import Link from './Link';

const LINK_CLASS = 'text-foreground underline underline-offset-4 transition-colors hover:text-primary';

type ErrorFallbackLinksProps = {
  showHome?: boolean;
  showDiscover?: boolean;
  showDocumentation?: boolean;
  showSupport?: boolean;
};

/**
 * Some links to render on error pages
 */
export const ErrorFallbackLinks = ({
  showHome = true,
  showDiscover = false,
  showDocumentation = true,
  showSupport = true,
}: ErrorFallbackLinksProps) => {
  return (
    <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
      {showHome && (
        <Link href="https://opencollective.com/" className={LINK_CLASS}>
          <FormattedMessage id="home" defaultMessage="Home" />
        </Link>
      )}
      {showDiscover && (
        <Link href="https://opencollective.com/discover" className={LINK_CLASS}>
          <FormattedMessage id="menu.discover" defaultMessage="Discover" />
        </Link>
      )}
      {showDocumentation && (
        <Link href="https://documentation.opencollective.com" className={LINK_CLASS}>
          <FormattedMessage id="menu.documentation" defaultMessage="Documentation" />
        </Link>
      )}
      {showSupport && (
        <Link href="mailto:support@opencollective.com" className={LINK_CLASS}>
          <FormattedMessage id="community.support" defaultMessage="Support" />
        </Link>
      )}
    </div>
  );
};
