import React from 'react';
import { cx } from 'class-variance-authority';
import { flatten, groupBy, uniqBy } from 'lodash-es';
import { ChevronDown, ChevronsUpDown, ChevronUp, Plus, UserCog } from 'lucide-react';
import memoizeOne from 'memoize-one';
import type { ReactElement } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CollectiveType } from '../../lib/constants/collectives';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import type { GraphQLV1Collective } from '@/lib/custom_typings/GraphQLV1';
import type LoggedInUser from '@/lib/LoggedInUser';
import { cn } from '@/lib/utils';

import Avatar from '../Avatar';
import Link from '../Link';
import { Button } from '../ui/Button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/Collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../ui/DropdownMenu';
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar } from '../ui/Sidebar';

import { ROOT_PROFILE_KEY } from './constants';
import { DashboardContext } from './DashboardContext';

const CREATE_NEW_LINKS: Record<string, string> = {
  ORGANIZATION: '/signup/organization',
  FUND: '/fund/create',
  COLLECTIVE: '/signup/collective',
};

const EMPTY_GROUP_STATE: Record<string, { emptyMessage: ReactElement; linkLabel: ReactElement }> = {
  [CollectiveType.COLLECTIVE]: {
    emptyMessage: (
      <FormattedMessage defaultMessage="Create a collective to collect and spend money transparently" id="MZB6HL" />
    ),
    linkLabel: <FormattedMessage id="home.create" defaultMessage="Create a Collective" />,
  },
  [CollectiveType.ORGANIZATION]: {
    emptyMessage: (
      <FormattedMessage
        defaultMessage="A profile representing a company or organization instead of an individual"
        id="CBITv6"
      />
    ),
    linkLabel: <FormattedMessage id="host.organization.create" defaultMessage="Create an Organization" />,
  },
};

const getGroupedAdministratedAccounts = memoizeOne(
  (loggedInUser: LoggedInUser | null | undefined): Record<string, GraphQLV1Collective[]> => {
    const isAdministratedAccount = (m: LoggedInUser['memberOf'][number]) =>
      ['ADMIN', 'ACCOUNTANT', 'COMMUNITY_MANAGER'].includes(m.role) &&
      // The LoggedInUser query fetches `isIncognito`, the API v1 type doesn't list it
      !(m.collective as { isIncognito?: boolean }).isIncognito;
    let administratedAccounts = loggedInUser?.memberOf.filter(isAdministratedAccount).map(m => m.collective) || [];

    // Filter out accounts if the user is also an admin of the parent of that account (since we already show the parent)
    // The LoggedInUser query fetches `children` for every membership
    const childAccountIds = flatten<{ id: number }>(administratedAccounts.map(a => a.children!)).map(a => a.id);
    administratedAccounts = administratedAccounts
      .filter(a => !childAccountIds.includes(a.id))
      .filter(a => a.type !== 'VENDOR');
    administratedAccounts = uniqBy([...administratedAccounts], a => a.id).filter(Boolean);

    // Filter out Archived accounts and group it separately
    const archivedAccounts = administratedAccounts.filter(a => a.isArchived);
    const activeAccounts = administratedAccounts.filter(a => !a.isArchived);

    const groupedAccounts: Record<string, GraphQLV1Collective[]> = {
      [CollectiveType.COLLECTIVE]: [],
      [CollectiveType.ORGANIZATION]: [],
      ...groupBy(activeAccounts, a => a.type),
    };
    if (archivedAccounts?.length > 0) {
      groupedAccounts['ARCHIVED'] = archivedAccounts;
    }
    return groupedAccounts;
  },
);

/**
 * Returns true when `account` already appears in the grouped accounts, either at the top level or
 * as a child of one of them.
 */
export const isAccountInGroupedAccounts = (
  groupedAccounts: Record<string, any[]>,
  account: { slug?: string | null },
): boolean => {
  if (!account?.slug) {
    return false;
  }
  return Object.values(groupedAccounts).some(
    accounts =>
      accounts.some(a => a.slug === account.slug) ||
      accounts.some(a => a.children?.some((child: { slug: string }) => child.slug === account.slug)),
  );
};

/**
 * Ensures the currently active account appears in the grouped accounts. The active account is not
 * necessarily part of `memberOf`: events and projects inherit their admins from their parent, and it
 * may also have just been created.
 */
export const includeActiveAccountInGroups = (
  groupedAccounts: Record<string, any[]>,
  activeAccount: { slug?: string | null; type?: string } | null | undefined,
  loggedInUserCollective?: { slug?: string | null } | null,
): Record<string, any[]> => {
  if (
    !activeAccount?.slug ||
    activeAccount.type === 'ROOT' ||
    activeAccount.slug === loggedInUserCollective?.slug ||
    isAccountInGroupedAccounts(groupedAccounts, activeAccount)
  ) {
    return groupedAccounts;
  }

  return {
    ...groupedAccounts,
    // A missing type keeps being listed under "undefined"
    [activeAccount.type as string]: [...(groupedAccounts[activeAccount.type as string] || []), activeAccount],
  };
};

const generateOptionDescription = (collective: GraphQLV1Collective, LoggedInUser: LoggedInUser | null) => {
  if (LoggedInUser && !LoggedInUser.isAdminOfCollective(collective)) {
    if (LoggedInUser.isAccountantOnly(collective)) {
      return <FormattedMessage id="Member.Role.ACCOUNTANT" defaultMessage="Accountant" />;
    } else if (LoggedInUser.isCommunityManagerOnly(collective)) {
      return <FormattedMessage id="Member.Role.COMMUNITY_MANAGER" defaultMessage="Community Manager" />;
    }
  }

  return (
    <FormattedMessage
      id="AccountSwitcher.Description"
      defaultMessage="{type, select, USER {Personal profile} COLLECTIVE {Collective admin} ORGANIZATION {Organization admin} EVENT {Event admin} FUND {Fund admin} PROJECT {Project admin} other {}}"
      values={{ type: collective?.type }}
    />
  );
};

const Option = ({
  collective,
  description,
  isChild,
  isDisplay,
}: {
  collective: any;
  description?: string | ReactElement;
  isChild?: boolean;
  className?: string;
  isDisplay?: boolean;
}) => {
  const { LoggedInUser } = useLoggedInUser();
  description = description || generateOptionDescription(collective, LoggedInUser);
  return (
    <div className="flex items-center gap-2">
      <Avatar collective={collective} size={isDisplay ? 32 : isChild ? 20 : 24} useIcon={isChild} className={''} />
      <div className="grid flex-1 text-left text-sm leading-tight">
        <span className="truncate font-medium">{collective?.name}</span>
        {isDisplay && <span className="truncate text-xs">{description}</span>}
      </div>
    </div>
  );
};

const RootOption = () => (
  <div className="flex items-center gap-2">
    <UserCog size={24} className="shrink-0 text-slate-600" />
    <div className="flex min-w-0 flex-col overflow-hidden">
      <span className="truncate text-sm font-medium">Platform Admin</span>
    </div>
  </div>
);

const MenuEntry = ({
  account,
  activeSlug,
  handleClose,
}: {
  account: GraphQLV1Collective;
  activeSlug: string | null | undefined;
  handleClose: () => void;
}) => {
  const hasActiveChild = !!account.children?.some(child => child.slug === activeSlug);
  const [expanded, setExpanded] = React.useState(hasActiveChild);
  const isActive = activeSlug === account.slug || (hasActiveChild && !expanded);

  React.useEffect(() => {
    if (hasActiveChild) {
      setExpanded(true);
    }
  }, [hasActiveChild]);
  return (
    <Collapsible open={expanded} onOpenChange={setExpanded}>
      <DropdownMenuItem
        className={cn(isActive && 'bg-slate-100')}
        onSelect={e => {
          // Prevent navigation only if clicking the expand button
          const target = e.target as HTMLElement;
          const button = target.closest('button[data-expand-button]');
          if (button) {
            e.preventDefault();
          }
        }}
      >
        <Link
          href={`/dashboard/${account.slug}`}
          title={account.name}
          shallow
          onClick={() => handleClose()}
          className="flex min-w-0 flex-1 items-center"
        >
          <Option collective={account} className="flex-1" />
        </Link>
        {account.children && account.children.length > 0 && (
          <CollapsibleTrigger asChild>
            <Button
              data-expand-button
              variant="ghost"
              size="icon-xs"
              className="ml-2 h-6 w-6 shrink-0 text-slate-400 hover:bg-slate-200 hover:text-slate-600"
              onClick={e => e.stopPropagation()}
            >
              {expanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </Button>
          </CollapsibleTrigger>
        )}
      </DropdownMenuItem>
      {account.children && account.children.length > 0 && (
        <CollapsibleContent className="m-0 p-0">
          {account.children
            ?.slice() // Create a copy to that we can sort the otherwise immutable array
            .sort((a, b) => a.name.localeCompare(b.name))
            .map(child => {
              const isChildActive = activeSlug === child.slug;
              return (
                <DropdownMenuItem key={child.id} asChild className={cn('pl-6', isChildActive && 'bg-slate-100')}>
                  <Link href={`/dashboard/${child.slug}`} title={child.name} shallow onClick={handleClose}>
                    <Option collective={child} isChild />
                  </Link>
                </DropdownMenuItem>
              );
            })}
        </CollapsibleContent>
      )}
    </Collapsible>
  );
};

const AccountSwitcher = () => {
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const { account: dashboardAccount, activeSlug } = React.useContext(DashboardContext);

  const [open, setOpen] = React.useState(false);
  const loggedInUserCollective = LoggedInUser?.collective;

  let groupedAccounts = getGroupedAdministratedAccounts(LoggedInUser);
  // The active account is not necessarily part of `memberOf`: events and projects inherit their
  // admins from their parent, and it may also have just been created. Make sure it is listed so the
  // user can see it and switch back to it.
  groupedAccounts = includeActiveAccountInGroups(groupedAccounts, dashboardAccount, loggedInUserCollective);
  const rootAccounts = flatten(Object.values(groupedAccounts));
  // Accounts without children leave `undefined` entries, only searched when the dashboard account is not loaded
  const allAdministratedAccounts = [
    ...rootAccounts,
    ...flatten(rootAccounts.map(a => a.children as GraphQLV1Collective[])),
  ];
  const activeAccount =
    dashboardAccount || allAdministratedAccounts.find(a => a.slug === activeSlug) || loggedInUserCollective;
  const handleClose = () => setOpen(false);
  const { isMobile, state } = useSidebar();

  const desktopSidebarCollapsed = !isMobile && state === 'collapsed';
  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu open={open} onOpenChange={setOpen}>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              tooltip={intl.formatMessage({ defaultMessage: 'Switch workspace', id: '5ELw4E' })}
              className="group-data-[collapsible=icon]:my-2! data-[state=open]:bg-sidebar-accent"
            >
              {activeSlug === ROOT_PROFILE_KEY ? <RootOption /> : <Option collective={activeAccount} isDisplay />}
              <ChevronsUpDown size={18} className="ml-auto" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className={cx(
              'max-h-[70vh] overflow-y-auto',
              desktopSidebarCollapsed ? 'w-60' : 'w-(--radix-dropdown-menu-trigger-width)',
            )}
            align="start"
            sideOffset={8}
            onCloseAutoFocus={e => {
              e.preventDefault();
            }}
          >
            <DropdownMenuItem
              asChild
              className={cn(activeSlug === loggedInUserCollective?.slug && 'bg-slate-100')}
              onSelect={handleClose}
            >
              <Link
                href={`/dashboard/${loggedInUserCollective?.slug}`}
                title={loggedInUserCollective?.name}
                className="min-w-0 flex-1"
                shallow
              >
                <Option collective={loggedInUserCollective} />
              </Link>
            </DropdownMenuItem>
            {LoggedInUser?.isRoot && (
              <DropdownMenuItem asChild className={cn(activeSlug === ROOT_PROFILE_KEY && 'bg-slate-100')}>
                <Link
                  href={`/dashboard/${ROOT_PROFILE_KEY}/all-collectives`}
                  title="Platform Admin"
                  className="min-w-0 flex-1"
                  shallow
                >
                  <RootOption />
                </Link>
              </DropdownMenuItem>
            )}
            {Object.entries(groupedAccounts).map(([collectiveType, accounts]) => {
              return (
                <div key={collectiveType} className="mt-2 mb-1">
                  <div className="flex items-center gap-2 px-1">
                    <span className="text-xs font-medium whitespace-nowrap text-muted-foreground uppercase">
                      <FormattedMessage
                        id="AccountSwitcher.Category.Titles"
                        defaultMessage="{type, select, USER {My workspace} COLLECTIVE {My Collectives} ORGANIZATION {My Organizations} EVENT {My Events} FUND {My Funds} PROJECT {My Projects} ARCHIVED {Archived} other {}}"
                        values={{ type: collectiveType }}
                      />
                    </span>
                    <DropdownMenuSeparator className="flex-1" />
                    {CREATE_NEW_LINKS[collectiveType] && accounts.length > 0 && (
                      <Link href={CREATE_NEW_LINKS[collectiveType]} onClick={handleClose}>
                        <Button variant="ghost" size="icon-xs" className="h-6 w-6 text-slate-400 hover:text-slate-600">
                          <Plus size={12} />
                        </Button>
                      </Link>
                    )}
                  </div>
                  {EMPTY_GROUP_STATE[collectiveType] && accounts.length === 0 && (
                    <div className="mx-1 flex flex-col">
                      <p className="text-xs text-muted-foreground">{EMPTY_GROUP_STATE[collectiveType].emptyMessage}</p>
                      <Button asChild variant="outline" size="xs">
                        <Link
                          className="my-2"
                          href={CREATE_NEW_LINKS[collectiveType] || '/create'}
                          onClick={handleClose}
                        >
                          <Plus size={12} />
                          {EMPTY_GROUP_STATE[collectiveType].linkLabel}
                        </Link>
                      </Button>
                    </div>
                  )}
                  {accounts
                    ?.sort((a, b) => a.name.localeCompare(b.name))
                    .map(account => (
                      <MenuEntry key={account.id} account={account} activeSlug={activeSlug} handleClose={handleClose} />
                    ))}
                </div>
              );
            })}
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
};

export default AccountSwitcher;
