import React from 'react';
import { FormattedMessage } from 'react-intl';

import { cn } from '../../lib/utils';

import Avatar from '../Avatar';

import type { ContributionFlowStepProfile } from './types';

/**
 * Shows the profile the contribution is made from. Nothing is rendered for guests (profile without an id).
 */
const ContributingAs = ({
  stepProfile,
  className,
}: {
  stepProfile: ContributionFlowStepProfile | null | undefined;
  className?: string;
}) => {
  if (!stepProfile?.id) {
    return null;
  }

  return (
    <div
      className={cn('flex items-center justify-between gap-2 py-[7px] leading-[18px] text-[#4e5052]', className)}
      data-cy="contributing-as"
    >
      <span className="shrink-0">
        <FormattedMessage id="ContributionFlow.ContributingAs" defaultMessage="Contributing as" />
      </span>
      <span className="flex min-w-0 items-center gap-2">
        <Avatar collective={stepProfile} radius={20} />
        <span className="truncate font-medium text-foreground" title={stepProfile.name ?? undefined}>
          {stepProfile.name || stepProfile.slug}
        </span>
      </span>
    </div>
  );
};

export default ContributingAs;
