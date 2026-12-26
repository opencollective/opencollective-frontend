import React from 'react';

import type { DashboardSectionProps } from '../../types';

import IncomingContributionsForHosted from './IncomingContributionsForHosted';
import IncomingContributionsForOrganizations from './IncomingContributionsForOrganizations';

const IncomingContributions = ({ account }: DashboardSectionProps) => {
  // The dashboard only renders sections once the account is loaded
  if (account!.type === 'ORGANIZATION') {
    return <IncomingContributionsForOrganizations accountSlug={account!.slug} />;
  } else {
    return <IncomingContributionsForHosted accountSlug={account!.slug} />;
  }
};

export default IncomingContributions;
