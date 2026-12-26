import React from 'react';
import { FormattedMessage } from 'react-intl';

import Link from './Link';

/**
 * `Contributor` type is meant to surface all types of contributors, even the one that
 * may not be registered yet on Open Collective -- for example, Github contributors.
 * The component will automatically fallback on displaying a `span` if the contributor
 * cannot be linked to on Open Collective.
 *
 * In the future it may also link to external profiles like Github.
 */
type LinkContributorProps = {
  contributor: {
    name?: string | null;
    collectiveSlug?: string | null;
    isGuest?: boolean | null;
    isIncognito?: boolean | null;
    hasPublicProfile?: boolean | null;
  };
  children?: React.ReactNode;
};

const LinkContributor = ({ contributor, children }: LinkContributorProps) => {
  if (contributor.isGuest) {
    return children || <FormattedMessage id="profile.guest" defaultMessage="Guest" />;
  } else if (contributor.isIncognito) {
    return children || <FormattedMessage id="profile.incognito" defaultMessage="Incognito" />;
  } else if (contributor.collectiveSlug && contributor.hasPublicProfile) {
    return <Link href={`/${contributor.collectiveSlug}`}>{children || contributor.name}</Link>;
  } else {
    return children || <span>{contributor.name}</span>;
  }
};

export default LinkContributor;
