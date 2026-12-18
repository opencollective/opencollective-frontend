import { useCallback } from 'react';
import { Ban, Copy, ExternalLink, Flag, MailQuestionMark } from 'lucide-react';
import { useIntl } from 'react-intl';

import type { Action } from '@/lib/actions/types';
import { CollectiveType } from '@/lib/constants/collectives';
import { getCollectivePageRoute } from '@/lib/url-helpers';

import { FiscalHostNoteModal } from '@/components/FiscalHostNoteModal';
import { HostBlockAccountModal } from '@/components/HostBlockAccountModal';
import { useModal } from '@/components/ModalContext';
import { useToast } from '@/components/ui/useToast';

import { RequestContributorInfoModal } from './RequestContributorInfoModal';

type ActionableAccount = {
  id: string;
  slug?: string;
  name?: string | null;
  type?: string;
  legalName?: string | null;
  isPrivate?: boolean | null;
  isIncognito?: boolean | null;
  location?: { country?: string | null; address?: string | null; structured?: Record<string, unknown> | null } | null;
  hostBlocks?: Array<{ id: string; isSource: boolean }> | null;
  fiscalHostNote?: { type: 'WARNING' | 'INFO' | 'POSITIVE'; note?: string | null } | null;
};

const refetchQueries = [
  'CommunityAccountDetail',
  'PeopleHostDashboard',
  'DashboardVendors',
  'CommunityAccountActivities',
  'HostedAccountActivities',
];

/**
 * The actions available on any account of a fiscal host community. Shared by the account details header and the
 * row menus of the People and Vendors tables.
 */
export function useAccountActions({ hostSlug }: { hostSlug: string }) {
  const intl = useIntl();
  const { showModal } = useModal();
  const { toast } = useToast();

  return useCallback(
    (account: ActionableAccount, { url }: { url: string }): Action[] => {
      const host = { slug: hostSlug };
      const isPersonOrOrganization = (
        [CollectiveType.USER, 'INDIVIDUAL', CollectiveType.ORGANIZATION] as string[]
      ).includes(account.type ?? '');
      const isBlocked = Boolean(account.hostBlocks?.length);
      // Blocked through another account: that one must be unblocked instead
      const isBlockSource = Boolean(account.hostBlocks?.some(block => block.isSource));
      const profileRoute = account.slug && !account.isPrivate && getCollectivePageRoute(account as never);

      const actions: Action[] = [
        {
          key: 'fiscal-host-note',
          'data-cy': 'flag-account-btn',
          label: intl.formatMessage({ defaultMessage: 'Flag account', id: 'FiscalHostNote.FlagAccount' }),
          Icon: Flag,
          onClick: () =>
            showModal(FiscalHostNoteModal, {
              host,
              account: { id: account.id, name: account.name, fiscalHostNote: account.fiscalHostNote },
              refetchQueries,
            }),
        },
      ];

      if (isPersonOrOrganization && (!isBlocked || isBlockSource)) {
        actions.push({
          key: 'host-block',
          'data-cy': 'block-account-btn',
          label: isBlockSource
            ? intl.formatMessage({ defaultMessage: 'Unblock', id: 'HostBlock.Unblock' })
            : intl.formatMessage({ defaultMessage: 'Block', id: 'HostBlock.Block' }),
          Icon: Ban,
          onClick: () =>
            showModal(HostBlockAccountModal, {
              host,
              account: {
                id: account.id,
                name: account.name,
                type: account.type === CollectiveType.ORGANIZATION ? 'ORGANIZATION' : 'INDIVIDUAL',
                isIncognito: account.isIncognito,
              },
              isBlocked: isBlockSource,
              blockId: account.hostBlocks?.find(block => block.isSource)?.id,
              refetchQueries,
            }),
        });
      }

      if (isPersonOrOrganization) {
        actions.push({
          key: 'request-contributor-info',
          'data-cy': 'request-contributor-info-btn',
          label: intl.formatMessage({ defaultMessage: 'Request information', id: 'RequestContributorInfo.Title' }),
          Icon: MailQuestionMark,
          onClick: () =>
            showModal(RequestContributorInfoModal, {
              host,
              account: {
                id: account.id,
                name: account.name,
                legalName: account.legalName,
                location: account.location,
              },
              refetchQueries: ['CommunityAccountActivities'],
            }),
        });
      }

      if (profileRoute) {
        actions.push({
          key: 'view-profile',
          label: intl.formatMessage({ defaultMessage: 'View Profile', id: 'viewProfile' }),
          Icon: ExternalLink,
          href: profileRoute,
        });
      }

      actions.push({
        key: 'copy-url',
        label: intl.formatMessage({ defaultMessage: 'Copy URL', id: 'P8QaSQ' }),
        Icon: Copy,
        onClick: async () => {
          await navigator.clipboard.writeText(url);
          toast({
            variant: 'success',
            message: intl.formatMessage({ defaultMessage: 'Copied!', id: 'Clipboard.Copied' }),
          });
        },
      });

      return actions;
    },
    [intl, showModal, toast, hostSlug],
  );
}
