import React from 'react';
import { compact } from 'lodash-es';
import { MoreHorizontal } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import type { Action } from '@/lib/actions/types';

import Link from '@/components/Link';
import { DropdownActionItem } from '@/components/table/RowActionsMenu';
import { Button } from '@/components/ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/DropdownMenu';

/**
 * The order of the actions in every account menu (vendors, people, organizations and hosted accounts). A divider
 * separates each group.
 */
const ACTION_GROUPS = [
  // Look
  [
    'view-details',
    'view-profile',
    'visit-dashboard',
    'view-transactions',
    'view-disbursed-grants',
    'view-grant-requests',
    'copy-url',
  ],
  // Manage
  ['edit-settings', 'edit-vendor', 'add-funds', 'add-expense', 'create-grant-request', 'add-agreement'],
  // Reach out
  ['contact', 'invite-admin', 'request-contributor-info', 'request-kyc'],
  // Restrict
  ['fiscal-host-note', 'freeze', 'host-block'],
  // Hard to undo
  ['convert-to-vendor', 'archive-vendor', 'unhost'],
];

/** Sorts the actions following `ACTION_GROUPS`, marking where the dividers go */
export const sortAccountActions = (actions: Action[]): Action[] =>
  ACTION_GROUPS.map(keys => compact(keys.map(key => actions.find(action => action.key === key))))
    .filter(group => group.length)
    .flatMap((group, groupIndex) =>
      group.map((action, index) => ({ ...action, separatorBefore: groupIndex > 0 && index === 0 })),
    );

type AccountActionsMenuProps = {
  actions: Action[];
  /** Keys of the actions shown as buttons next to the menu, instead of inside it */
  mainActionKeys?: string[];
  /** Replaces the default three dots button */
  children?: React.ReactNode;
};

export function AccountActionsMenu({ actions, mainActionKeys = [], children }: AccountActionsMenuProps) {
  const mainActions = compact(mainActionKeys.map(key => actions.find(action => action.key === key)));
  const menuActions = sortAccountActions(actions.filter(action => !mainActions.includes(action)));

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {mainActions.map(action => {
        const content = (
          <React.Fragment>
            {action.Icon && <action.Icon size={16} />}
            <span>{action.label}</span>
          </React.Fragment>
        );
        return (
          <Button
            key={action.key}
            asChild={Boolean(action.href)}
            variant="outline"
            size="sm"
            className="gap-1.5"
            onClick={action.onClick}
            disabled={action.disabled}
            data-cy={action['data-cy']}
          >
            {action.href ? <Link href={action.href}>{content}</Link> : content}
          </Button>
        );
      })}
      {menuActions.length > 0 && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            {children || (
              <Button variant="outline" size="icon-sm" data-cy="more-actions-btn">
                <MoreHorizontal size={16} />
                <span className="sr-only">
                  <FormattedMessage defaultMessage="More actions" id="S8/4ZI" />
                </span>
              </Button>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent className="min-w-[240px]" align="end">
            {menuActions.map(action => (
              <React.Fragment key={action.key}>
                {action.separatorBefore && <DropdownMenuSeparator />}
                <DropdownActionItem action={action} />
              </React.Fragment>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
