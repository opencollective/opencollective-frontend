import React from 'react';
import { groupBy, isNil, mapValues, toPairs } from 'lodash-es';
import {
  Banknote,
  Eye,
  FilePlus2,
  Mail,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  Receipt,
  ReceiptText,
  SquareSigma,
  Unlink,
  UserPlus,
  View,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { IntlShape } from 'react-intl';
import { FormattedDate, FormattedMessage } from 'react-intl';

import { HOST_FEE_STRUCTURE } from '../../../../lib/constants/host-fee-structure';
import type {
  CommunityAccountDetailQuery,
  HostedCollectiveDetailQuery,
  HostedCollectiveFieldsFragment,
} from '../../../../lib/graphql/types/v2/graphql';
import { MemberRole } from '../../../../lib/graphql/types/v2/graphql';
import formatCollectiveType from '../../../../lib/i18n/collective-type';
import { getDashboardRoute } from '../../../../lib/url-helpers';
import { CollectiveType } from '@/lib/constants/collectives';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';

import InviteMemberModal from '@/components/edit-collective/sections/team/InviteMemberModal';
import { useModal } from '@/components/ModalContext';
import { SubmitGrantFlowModal } from '@/components/submit-grant/SubmitGrantFlow';

import { AccountHoverCard } from '../../../AccountHoverCard';
import AddAgreementModal from '../../../agreements/AddAgreementModal';
import Avatar from '../../../Avatar';
import ContactCollectiveModal from '../../../ContactCollectiveModal';
import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import type { ColumnDef, TableMeta } from '../../../table/tableFeatures';
import { Badge } from '../../../ui/Badge';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../ui/DropdownMenu';
import { TableActionsButton } from '../../../ui/Table';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../ui/Tooltip';
import { DashboardContext } from '../../DashboardContext';
import { HostCreateExpenseModal } from '../expenses/HostCreateExpenseModal';

import AddFundsModal from './AddFundsModal';
import FreezeAccountModal from './FreezeAccountModal';
import UnhostAccountModal from './UnhostAccountModal';

export interface HostedCollectivesDataTableMeta extends TableMeta<any> {
  openCollectiveDetails?: (c: HostedCollectiveFieldsFragment) => void;
}

type AdminMember = NonNullable<NonNullable<HostedCollectiveFieldsFragment['members']['nodes']>[number]>;
type AdminInvitation = NonNullable<NonNullable<HostedCollectiveFieldsFragment['memberInvitations']>[number]>;
/** The team column lists admins, or the pending invitations when there is none */
type TeamEntry = { id: string } & Partial<Pick<AdminMember, 'account'>> &
  Partial<Pick<AdminInvitation, 'memberAccount'>>;

export const cols: Record<string, ColumnDef<any>> = {
  collective: {
    accessorKey: 'collective',
    header: () => <FormattedMessage id="Collective" defaultMessage="Collective" />,
    cell: ({ row, table }) => {
      const { intl } = table.options.meta as {
        intl: IntlShape;
      };
      const account = row.original;
      const children = mapValues(groupBy(account.childrenAccounts?.nodes, 'type'), 'length');
      const isChild = account.parent;
      const admins = account.members?.nodes || [];
      const invitedAdmins = account.memberInvitations || [];

      const secondLine = isChild ? (
        <FormattedMessage
          defaultMessage="{childAccountType} by {parentAccount}"
          id="9f14iS"
          values={{
            childAccountType: (
              <Badge size="xs" type="outline">
                {formatCollectiveType(intl, account.type)}
              </Badge>
            ),
            parentAccount: account.parent.name,
          }}
        />
      ) : (
        toPairs(children)
          .map(([type, count]) => count && `${count} ${formatCollectiveType(intl, type, count)}`)
          .join(', ')
      );
      return (
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Avatar collective={account} radius={48} />
            {account.isFrozen && (
              <Badge type="info" size="xs" className="ml-2">
                <FormattedMessage id="CollectiveStatus.Frozen" defaultMessage="Frozen" />
              </Badge>
            )}
            {admins.length === 0 && invitedAdmins.length > 0 && (
              <Badge size="xs" className="whitespace-nowrap">
                <FormattedMessage defaultMessage="Invited" id="NmK6zP" />
              </Badge>
            )}
            <div className="flex flex-col items-start">
              <div className="flex items-center text-sm">{account.name}</div>
              <div className="text-xs">{secondLine}</div>
            </div>
          </div>
          {Boolean(account.policies?.COLLECTIVE_ADMINS_CAN_SEE_PAYOUT_METHODS) && (
            <Tooltip>
              <TooltipTrigger asChild>
                <View className="cursor-help" size="16" />
              </TooltipTrigger>
              <TooltipContent>
                <FormattedMessage
                  defaultMessage="All Collective Admins can view sensitive payout method details"
                  id="CollectiveAdminsPayoutMethods"
                />
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      );
    },
  },
  host: {
    accessorKey: 'host',
    header: () => <FormattedMessage id="Member.Role.HOST" defaultMessage="Host" />,
    cell: ({ row }) => {
      const host = row.original.isHost ? row.original : row.original.host;
      if (!host) {
        return null;
      }
      return (
        <div className="flex items-center">
          <Avatar collective={host} className="mr-4" radius={24} />
          <div className="flex flex-col items-start">
            <div className="flex items-center text-sm">{host.name}</div>
          </div>
        </div>
      );
    },
  },
  childCollective: {
    accessorKey: 'collective',
    header: () => <FormattedMessage id="Fields.name" defaultMessage="Name" />,
    cell: ({ row }) => {
      const collective = row.original;
      return <div className="text-sm">{collective.name}</div>;
    },
  },
  team: {
    accessorKey: 'team',
    header: () => <FormattedMessage id="Team" defaultMessage="Team" />,
    cell: ({ row }) => {
      const DISPLAYED_TEAM_MEMBERS = 3;
      const account = row.original;
      const admins = account.members?.nodes || [];
      const invitedAdmins = account.memberInvitations || [];
      const displayed =
        admins.length > DISPLAYED_TEAM_MEMBERS
          ? admins.slice(0, DISPLAYED_TEAM_MEMBERS - 1)
          : admins.length === 0
            ? invitedAdmins
            : admins;
      const left = admins.length > 0 && admins.length - displayed.length;

      return (
        <div className="flex gap-[-4px]">
          {displayed.map((admin: TeamEntry) => (
            <AccountHoverCard
              key={admin.id}
              // Members have an `account`, invitations a `memberAccount`
              account={(admin.account || admin.memberAccount)!}
              includeAdminMembership={{ accountSlug: account.slug }}
              trigger={
                <div className="ml-[-8px] flex items-center first:ml-0">
                  <Avatar collective={admin.account || admin.memberAccount} radius={24} displayTitle={false} />
                </div>
              }
            />
          ))}
          {left ? (
            <div className="ml-[-8px] flex h-6 w-6 items-center justify-center rounded-full bg-blue-50 text-[11px] font-semibold text-blue-400 first:ml-0">
              +{left}
            </div>
          ) : null}
        </div>
      );
    },
  },
  fee: {
    accessorKey: 'fee',
    header: () => <FormattedMessage defaultMessage="Fee" id="uT4OlP" />,
    cell: ({ row }) => {
      const collective = row.original;
      return isNil(collective.hostFeePercent) ? (
        ''
      ) : (
        <div className="whitespace-nowrap">
          {collective.hostFeesStructure === HOST_FEE_STRUCTURE.DEFAULT ? (
            <FormattedMessage
              id="DefaultFee"
              defaultMessage="Default (%{hostFeePercent})"
              values={{ hostFeePercent: collective.hostFeePercent }}
            />
          ) : (
            `${collective.hostFeePercent}%`
          )}
        </div>
      );
    },
  },
  hostedSince: {
    accessorKey: 'hostedSince',
    header: () => <FormattedMessage id="HostedSince" defaultMessage="Hosted since" />,
    cell: ({ row }) => {
      const collective = row.original;
      const since = collective.approvedAt;
      return isNil(since) ? (
        ''
      ) : (
        <div suppressHydrationWarning className="whitespace-nowrap">
          <FormattedDate value={since} day="numeric" month="long" year="numeric" />
        </div>
      );
    },
  },
  unhostedAt: {
    accessorKey: 'unhostedAt',
    header: () => <FormattedMessage defaultMessage="Unhosted since" id="UnhostedSince" />,
    cell: ({ row }) => {
      const unhostedAt = row.original.unhostedAt;
      return isNil(unhostedAt) ? (
        ''
      ) : (
        <div suppressHydrationWarning className="whitespace-nowrap">
          <FormattedDate value={unhostedAt} day="numeric" month="long" year="numeric" />
        </div>
      );
    },
  },
  balance: {
    accessorKey: 'balance',
    header: () => <FormattedMessage id="Balance" defaultMessage="Balance" />,
    cell: ({ row }) => {
      const collective = row.original;
      const balance = collective.stats.balance;
      return (
        <div className="font-medium text-foreground">
          <FormattedMoneyAmount amount={balance.valueInCents} currency={balance.currency} showCurrencyCode={true} />
        </div>
      );
    },
  },
  consolidatedBalance: {
    accessorKey: 'consolidatedBalence',
    header: () => <FormattedMessage defaultMessage="Current balance" id="kuYpoI" />,
    cell: ({ row }) => {
      const collective = row.original;
      const isChild = !!collective.parent?.id;
      const stats = collective.stats;
      const hasDifferentBalances = stats.balance?.valueInCents !== stats.consolidatedBalance?.valueInCents;
      const displayBalance = isChild ? stats.balance : stats.consolidatedBalance;
      return (
        <div className="flex items-center font-medium text-foreground">
          <FormattedMoneyAmount
            amount={displayBalance.valueInCents}
            currency={displayBalance.currency}
            showCurrencyCode={true}
          />

          {!isChild && hasDifferentBalances && (
            <Tooltip>
              <TooltipTrigger className="cursor-help align-middle">
                <SquareSigma className="ml-1" size="16" />
              </TooltipTrigger>
              <TooltipContent className="font-normal">
                <FormattedMessage
                  id="Tooltip.ConsolidatedBalance"
                  defaultMessage="Includes the balance of all events and projects"
                />
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      );
    },
  },
  totalAmountRaised: {
    accessorKey: 'totalAmountRaised',
    header: () => <FormattedMessage id="budgetSection-raised" defaultMessage="Total raised" />,
    cell: ({ row }) => {
      const collective = row.original;
      const isChild = !!collective.parent?.id;
      const stats = collective.stats;

      const netAmountDifference =
        stats.consolidatedTotalAmountRaised.valueInCents - stats.consolidatedTotalNetAmountRaised.valueInCents;

      const hasChildActivity =
        stats.consolidatedTotalAmountRaised.valueInCents !== stats.totalAmountRaised.valueInCents;

      return (
        <div className="flex items-center font-medium whitespace-nowrap text-foreground">
          {netAmountDifference === 0 ? (
            <span className="inline-flex items-center">
              <FormattedMoneyAmount
                amount={stats.consolidatedTotalNetAmountRaised.valueInCents}
                currency={stats.consolidatedTotalNetAmountRaised.currency}
                showCurrencyCode={true}
              />
              {!isChild && hasChildActivity && (
                <Tooltip>
                  <TooltipTrigger className="cursor-help align-middle">
                    <SquareSigma className="ml-1" size="16" />
                  </TooltipTrigger>
                  <TooltipContent className="font-normal">
                    <FormattedMessage
                      defaultMessage="Includes the contribution to all events and projects"
                      id="bcvJEF"
                    />
                  </TooltipContent>
                </Tooltip>
              )}
            </span>
          ) : (
            <Tooltip>
              <span className="inline-flex items-center">
                <TooltipTrigger asChild>
                  <span className="border-b-2 border-dotted">
                    <FormattedMoneyAmount
                      amount={stats.consolidatedTotalNetAmountRaised.valueInCents}
                      currency={stats.consolidatedTotalNetAmountRaised.currency}
                      showCurrencyCode={true}
                    />
                  </span>
                </TooltipTrigger>

                {!isChild && hasChildActivity && (
                  <Tooltip>
                    <TooltipTrigger className="cursor-help align-middle">
                      <SquareSigma className="ml-1" size="16" />
                    </TooltipTrigger>
                    <TooltipContent className="font-normal">
                      <FormattedMessage
                        defaultMessage="Includes the contribution to all events and projects"
                        id="bcvJEF"
                      />
                    </TooltipContent>
                  </Tooltip>
                )}
              </span>
              <TooltipContent>
                <FormattedMessage
                  defaultMessage="Total raised before fees: {amount}"
                  id="hRpDEz"
                  values={{
                    amount: (
                      <FormattedMoneyAmount
                        amount={stats.consolidatedTotalAmountRaised.valueInCents}
                        currency={stats.consolidatedTotalAmountRaised.currency}
                        showCurrencyCode={true}
                      />
                    ),
                  }}
                />
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      );
    },
  },
  totalAmountSpent: {
    accessorKey: 'totalAmountSpent',
    header: () => <FormattedMessage defaultMessage="Total disbursed" id="dIoEln" />,
    cell: ({ row }) => {
      const collective = row.original;
      const isChild = !!collective.parent?.id;
      const stats = collective.stats;

      const hasChildActivity = stats.consolidatedTotalAmountSpent.valueInCents !== stats.totalAmountSpent.valueInCents;

      return (
        <div className="flex items-center font-medium text-foreground">
          <FormattedMoneyAmount
            amount={Math.abs(stats.consolidatedTotalAmountSpent.valueInCents)}
            currency={stats.consolidatedTotalAmountSpent.currency}
            showCurrencyCode={true}
          />
          {!isChild && hasChildActivity && (
            <Tooltip>
              <TooltipTrigger className="cursor-help align-middle">
                <SquareSigma className="ml-1" size="16" />
              </TooltipTrigger>
              <TooltipContent className="font-normal">
                <FormattedMessage
                  defaultMessage="Includes the disbursements from all events and projects"
                  id="7yv7k/"
                />
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      );
    },
  },
  actions: {
    accessorKey: 'actions',
    header: '',
    cell: ({ row, table }) => {
      const collective = row.original;
      const { onEdit, host, openCollectiveDetails } = table.options.meta as any;
      return (
        host?.id === collective.host?.id && (
          // Stop propagation since the row is clickable
          // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions
          <div className="flex flex-1 items-center justify-end" onClick={e => e.stopPropagation()}>
            <MoreActionsMenu collective={collective} onEdit={onEdit} openCollectiveDetails={openCollectiveDetails}>
              <TableActionsButton data-cy="more-actions-btn" className="h-8 w-8">
                <MoreHorizontal className="relative h-3 w-3" aria-hidden="true" />
              </TableActionsButton>
            </MoreActionsMenu>
          </div>
        )
      );
    },
  },
};

export const MoreActionsMenu = ({
  collective,
  children,
  onEdit,
  onEditSettings,
  openCollectiveDetails,
}: {
  collective: NonNullable<CommunityAccountDetailQuery['account']> | NonNullable<HostedCollectiveDetailQuery['account']>;
  children: React.ReactNode;
  onEdit?: () => void;
  /** Shows an "Edit" item opening the hosted edit-settings modal (AccountDetails header). */
  onEditSettings?: () => void;
  openCollectiveDetails?: (c: HostedCollectiveFieldsFragment) => void;
}) => {
  const router = useRouter();
  const { showModal } = useModal();
  const { account } = React.useContext(DashboardContext);
  const [openModal, setOpenModal] = React.useState<
    null | 'ADD_FUNDS' | 'ADD_EXPENSE' | 'FREEZE' | 'UNHOST' | 'ADD_AGREEMENT' | 'CONTACT' | 'INVITE_ADMIN'
  >(null);

  const { LoggedInUser } = useLoggedInUser();

  // Only rendered in the dashboard, which requires a logged in user
  const isCollectiveAdmin = LoggedInUser!.isAdminOfCollective(collective);
  const adminMembers = collective?.members?.nodes || [];
  const canInviteAdmin = Boolean(
    adminMembers.length === 0 && LoggedInUser?.isHostAdmin(collective) && !isCollectiveAdmin,
  );

  return (
    <React.Fragment>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
        <DropdownMenuContent className="min-w-[240px]" align="end">
          {onEditSettings && (
            <React.Fragment>
              <DropdownMenuItem className="cursor-pointer" data-cy="actions-edit-settings" onClick={onEditSettings}>
                <Pencil className="mr-2" size="16" />
                <FormattedMessage id="Edit" defaultMessage="Edit" />
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </React.Fragment>
          )}
          {openCollectiveDetails && (
            <React.Fragment>
              <DropdownMenuItem
                className="cursor-pointer"
                // Only passed by the hosted accounts tables, whose rows are `HostedCollectiveFields`
                onClick={() => openCollectiveDetails(collective as HostedCollectiveFieldsFragment)}
              >
                <Eye className="mr-2" size="16" />
                <FormattedMessage defaultMessage="View details" id="MnpUD7" />
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </React.Fragment>
          )}
          {isCollectiveAdmin && (
            <a href={getDashboardRoute(collective)}>
              <DropdownMenuItem className="cursor-pointer" data-cy="actions-visit-dashboard">
                <Eye className="mr-2" size="16" />
                <FormattedMessage defaultMessage="Visit dashboard" id="I7Vl8J" />
              </DropdownMenuItem>
            </a>
          )}
          <DropdownMenuItem
            className="cursor-pointer"
            data-cy="actions-view-transactions"
            onClick={() => router.push(getDashboardRoute(account, `host-transactions?account=${collective.slug}`))}
          >
            <ReceiptText className="mr-2" size="16" />
            <FormattedMessage defaultMessage="View transactions" id="DfQJQ6" />
          </DropdownMenuItem>
          {collective.type === CollectiveType.FUND && (
            <DropdownMenuItem
              className="cursor-pointer"
              data-cy="actions-view-disbursed-grants"
              onClick={() =>
                router.push(getDashboardRoute(account, `hosted-grants?account=${collective.slug}&status=PAID`))
              }
            >
              <ReceiptText className="mr-2" size="16" />
              <FormattedMessage defaultMessage="View disbursed grants" id="P/PQ+i" />
            </DropdownMenuItem>
          )}
          {collective.type === CollectiveType.FUND && (
            <DropdownMenuItem
              className="cursor-pointer"
              data-cy="actions-view-grants-requests"
              onClick={() =>
                router.push(getDashboardRoute(account, `hosted-grants?account=${collective.slug}&status=ALL`))
              }
            >
              <ReceiptText className="mr-2" size="16" />
              <FormattedMessage defaultMessage="View grant requests" id="HABa5r" />
            </DropdownMenuItem>
          )}
          {canInviteAdmin && (
            <React.Fragment>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                className="cursor-pointer"
                data-cy="invite-admin-btn"
                onClick={() => setOpenModal('INVITE_ADMIN')}
              >
                <UserPlus className="mr-2" size="16" />
                <FormattedMessage defaultMessage="Invite admin" id="collective.invite.admin" />
              </DropdownMenuItem>
            </React.Fragment>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            data-cy="actions-add-funds"
            onClick={() => setOpenModal('ADD_FUNDS')}
          >
            <Banknote className="mr-2" size="16" />
            <FormattedMessage defaultMessage="Add funds" id="sx0aSl" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          {collective.type === CollectiveType.FUND && (
            <DropdownMenuItem
              className="cursor-pointer"
              data-cy="actions-create-grant-request"
              onClick={() => {
                showModal(SubmitGrantFlowModal, { account: collective });
              }}
            >
              <ReceiptText className="mr-2" size="16" />
              <FormattedMessage defaultMessage="Create grant request" id="TnG9DJ" />
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            className="cursor-pointer"
            data-cy="actions-add-expense"
            onClick={() => setOpenModal('ADD_EXPENSE')}
          >
            <Receipt className="mr-2" size="16" />
            <FormattedMessage defaultMessage="Add expense" id="6/UjBO" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            data-cy="actions-add-agreement"
            onClick={() => setOpenModal('ADD_AGREEMENT')}
          >
            <FilePlus2 className="mr-2" size="16" />
            <FormattedMessage defaultMessage="Add agreement" id="aHYj2r" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className="cursor-pointer"
            data-cy="actions-contact"
            onClick={() => setOpenModal('CONTACT')}
          >
            <Mail className="mr-2" size="16" />
            <FormattedMessage id="Contact" defaultMessage="Contact" />
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer" data-cy="actions-freeze" onClick={() => setOpenModal('FREEZE')}>
            {collective.isFrozen ? (
              <React.Fragment>
                <Play className="mr-2" size="16" />
                <FormattedMessage
                  defaultMessage="Unfreeze {collectiveType, select, FUND {fund} other {collective}}"
                  id="62ZM+e"
                  values={{ collectiveType: collective.type }}
                />
              </React.Fragment>
            ) : (
              <React.Fragment>
                <Pause className="mr-2" size="16" />
                <FormattedMessage
                  defaultMessage="Freeze {collectiveType, select, FUND {fund} other {collective}}"
                  id="pq79Xh"
                  values={{ collectiveType: collective.type }}
                />
              </React.Fragment>
            )}
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem className="cursor-pointer" data-cy="actions-unhost" onClick={() => setOpenModal('UNHOST')}>
            <Unlink className="mr-2" size="16" />
            <FormattedMessage defaultMessage="Unhost" id="2KTLpo" />
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {openModal && (
        <React.Fragment>
          {openModal === 'ADD_FUNDS' && 'host' in collective && (
            <AddFundsModal
              host={collective.host}
              collective={collective}
              onClose={() => setOpenModal(null)}
              onSuccess={onEdit}
            />
          )}
          {openModal === 'ADD_EXPENSE' && 'host' in collective && (
            <HostCreateExpenseModal
              open
              setOpen={() => setOpenModal(null)}
              // All callers only render the menu for accounts hosted by the current host
              host={collective.host!}
              account={collective}
            />
          )}
          {openModal === 'FREEZE' && (
            <FreezeAccountModal collective={collective} onClose={() => setOpenModal(null)} onSuccess={onEdit} />
          )}
          {openModal === 'UNHOST' && 'host' in collective && (
            <UnhostAccountModal
              collective={collective}
              host={collective.host!}
              onClose={() => setOpenModal(null)}
              onSuccess={onEdit}
            />
          )}
          {openModal === 'ADD_AGREEMENT' && 'host' in collective && (
            <AddAgreementModal
              account={collective}
              hostLegacyId={collective.host!.legacyId}
              onClose={() => setOpenModal(null)}
              onCreate={() => setOpenModal(null)}
            />
          )}
          {openModal === 'CONTACT' && (
            <ContactCollectiveModal
              collective={{ ...collective, id: collective.legacyId }}
              onClose={() => setOpenModal(null)}
            />
          )}
          {openModal === 'INVITE_ADMIN' && (
            <InviteMemberModal
              // BUG kept as is: the modal and its form read `intl`, which is never given here (see guard list)
              intl={undefined!}
              collective={collective as any}
              membersIds={[
                // Collection nodes are database rows, never `null`
                ...adminMembers.map(m => m!.account?.id),
                ...((collective as any).memberInvitations?.map((i: AdminInvitation) => i.memberAccount?.id) ?? []),
              ]}
              cancelHandler={() => {
                setOpenModal(null);
                onEdit?.();
              }}
              fixedRole={MemberRole.ADMIN}
              showDescription={false}
              showSince={false}
            />
          )}
        </React.Fragment>
      )}
    </React.Fragment>
  );
};
