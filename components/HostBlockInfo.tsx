import React from 'react';
import { Ban } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import { cn } from '@/lib/utils';

import DateTime from './DateTime';

/** What being blocked entails */
export const HostBlockEffects = () => (
  <FormattedMessage
    defaultMessage="Blocked accounts can't contribute or submit expenses to your fiscal host. Their recurring contributions and expenses are skipped. Existing expenses can still be paid, with a security warning."
    id="HostBlock.BlockDescription"
  />
);

export type HostBlockLike = {
  reason: string;
  createdAt?: string | null;
  createdBy?: { name?: string | null } | null;
};

const HostBlockAttribution = ({ block, className }: { block: HostBlockLike; className?: string }) => {
  if (!block.createdAt && !block.createdBy?.name) {
    return null;
  }

  return (
    <div className={cn('text-xs', className)}>
      {block.createdBy?.name && (
        <FormattedMessage
          defaultMessage="Blocked by {name}"
          id="HostBlock.BlockedBy"
          values={{ name: block.createdBy.name }}
        />
      )}
      {block.createdAt && (
        <span>
          {block.createdBy?.name ? ' · ' : ''}
          <DateTime value={block.createdAt} dateStyle="medium" />
        </span>
      )}
    </div>
  );
};

/** Why an account is blocked, for the dark background of tooltips */
export const HostBlockTooltipContent = ({ block }: { block: HostBlockLike }) => (
  <div className="text-sm">
    <div className="flex items-center gap-1.5 font-medium">
      <Ban size={14} aria-hidden="true" />
      <FormattedMessage defaultMessage="Blocked" id="HostBlock.Badge" />
    </div>
    <div className="mt-1 break-words">{block.reason}</div>
    <HostBlockAttribution block={block} className="mt-1 text-slate-300" />
  </div>
);

/** Inline presentation of a block, used where there is room for the reason (hover cards, account overview) */
export const HostBlockSummary = ({
  block,
  className,
  showEffects = false,
}: {
  block: HostBlockLike;
  className?: string;
  showEffects?: boolean;
}) => (
  <div className={cn('rounded-md border border-red-200 bg-red-50 p-2.5 text-xs', className)} data-cy="host-block">
    <div className="flex items-center gap-1.5 font-medium text-red-700">
      <Ban size={14} aria-hidden="true" />
      <FormattedMessage defaultMessage="Blocked" id="HostBlock.Badge" />
    </div>
    <div className="mt-1.5 break-words">{block.reason}</div>
    <HostBlockAttribution block={block} className="mt-1.5 text-muted-foreground" />
    {showEffects && (
      <p className="mt-2 border-t border-red-200 pt-2 text-muted-foreground">
        <HostBlockEffects />
      </p>
    )}
  </div>
);
