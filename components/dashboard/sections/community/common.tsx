import React, { useCallback } from 'react';
import type { LucideProps } from 'lucide-react';
import {
  Archive,
  ArrowRightLeft,
  BookKey,
  Building2,
  Flag,
  HandCoins,
  HelpCircle,
  Pencil,
  Receipt,
  Store,
  User,
  UserRoundGroup,
} from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedDate, FormattedMessage, useIntl } from 'react-intl';

import type { GetActions } from '@/lib/actions/types';
import { CollectiveType } from '@/lib/constants/collectives';
import { gql } from '@/lib/graphql/helpers';
import type {
  CommunityAccountDetailQuery,
  CommunityTransactionSummary,
  DashboardVendorsQuery,
  KycStatusFieldsFragment,
  PeopleHostDashboardQuery,
  TransactionKind,
  VendorFieldsFragment,
} from '@/lib/graphql/types/v2/graphql';
import { AccountType, KycProvider } from '@/lib/graphql/types/v2/graphql';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';
import { getCountryDisplayName, getFlagEmoji } from '@/lib/i18n/countries';
import { i18nLegalDocumentStatus } from '@/lib/i18n/legal-document';

import { FiscalHostNoteModal } from '@/components/FiscalHostNoteModal';
import { KYCVerificationProviderBadge } from '@/components/kyc/components/KYCVerificationProviderBadge';
import { i18nKYCVerificationStatus } from '@/components/kyc/intl';
import { KYCVerificationStatusBadge } from '@/components/kyc/KYCVerificationStatusBadge';
import { KYCRequestModal } from '@/components/kyc/request/KYCRequestModal';
import { useModal } from '@/components/ModalContext';
import { DataList, DataListItem } from '@/components/ui/DataList';
import { HoverCard, HoverCardContent, HoverCardTrigger } from '@/components/ui/HoverCard';
import { Skeleton } from '@/components/ui/Skeleton';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/Tooltip';

import { Button } from '../../../ui/Button';
import { ALL_SECTIONS } from '../../constants';
import { LegalDocumentServiceBadge } from '../legal-documents/LegalDocumentServiceBadge';
import { LegalDocumentStatusBadge } from '../legal-documents/LegalDocumentStatusBadge';

import type { AccountDetailData, HostedAccountDetailData } from './queries';

type UsePersonActionsOptions = {
  accountSlug: string;
  hasKYCFeature: boolean;
  editVendor?: (vendor: VendorFieldsFragment) => void;
  archiveVendor?: (vendor: VendorFieldsFragment) => void;
};

export const getCollectiveTypeIcon = (
  type: AccountType | (typeof CollectiveType)[keyof typeof CollectiveType] | undefined,
  props?: LucideProps,
): React.ReactNode => {
  switch (type) {
    case AccountType.ORGANIZATION:
      return <Building2 {...props} />;
    case AccountType.VENDOR:
      return <Store {...props} />;
    case CollectiveType.USER:
    case AccountType.INDIVIDUAL:
      return <User {...props} />;
    case AccountType.COLLECTIVE:
      return <UserRoundGroup {...props} />;
  }
};

type TaxFormBadgeProps = {
  taxForms?: NonNullable<CommunityAccountDetailQuery['host']>['hostedLegalDocuments'];
  host?: CommunityAccountDetailQuery['host'];
  onClick?: () => void;
};

export function TaxFormBadge({ taxForms, onClick }: TaxFormBadgeProps) {
  const intl = useIntl();
  const taxForm = taxForms?.nodes?.[0];
  if (!taxForm) {
    return null;
  }
  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <LegalDocumentStatusBadge
          size="sm"
          status={taxForm.status}
          className="cursor-pointer"
          onClick={onClick}
          label={
            <React.Fragment>
              <FormattedMessage defaultMessage="Tax Form" id="7TBksX" />{' '}
            </React.Fragment>
          }
        />
      </HoverCardTrigger>
      <HoverCardContent className="w-72 text-sm" align="start">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">
              <FormattedMessage defaultMessage="US Tax Form" id="TaxForm.USTitle" />
              {taxForm.year && <span className="ml-1 text-muted-foreground">({taxForm.year})</span>}
            </span>
            <LegalDocumentServiceBadge size="sm" service={taxForm.service} />
          </div>
          <DataList className="gap-1 text-sm font-normal">
            <DataListItem
              label={<FormattedMessage defaultMessage="Status" id="LegalDocument.Status" />}
              value={i18nLegalDocumentStatus(intl, taxForm.status)}
              labelClassName="min-w-0 w-24 basis-auto"
            />
            {taxForm.requestedAt && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Requested" id="Expense.RequestedDate" />}
                value={<FormattedDate value={taxForm.requestedAt} dateStyle="medium" />}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
            {taxForm.updatedAt && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Last Updated" id="LastUpdated" />}
                value={<FormattedDate value={taxForm.updatedAt} dateStyle="medium" />}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
          </DataList>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

type TaxableCountryProps = {
  accountType?: AccountType;
  taxableCountry?: string | null;
  isUSEntity?: boolean | null;
  isLoading?: boolean;
};

export function TaxableCountry({ accountType, taxableCountry, isUSEntity, isLoading }: TaxableCountryProps) {
  const intl = useIntl();
  const label =
    accountType === AccountType.INDIVIDUAL ? (
      <FormattedMessage defaultMessage="Country of residence" id="TaxableCountry.residence" />
    ) : (
      <FormattedMessage defaultMessage="Country of incorporation" id="TaxableCountry.incorporation" />
    );

  const usPersonStatus =
    isUSEntity !== null && isUSEntity !== undefined ? (
      <span className="text-muted-foreground">
        {' · '}
        <FormattedMessage
          defaultMessage="US person: {value}"
          id="TaxableCountry.USPersonStatus"
          values={{
            value: isUSEntity ? (
              <FormattedMessage defaultMessage="Yes" id="a5msuh" />
            ) : (
              <FormattedMessage defaultMessage="No" id="oUWADl" />
            ),
          }}
        />
      </span>
    ) : null;

  const value = isLoading ? (
    <Skeleton className="h-4 w-1/2" />
  ) : taxableCountry ? (
    <span>
      {getFlagEmoji(taxableCountry)} {getCountryDisplayName(intl, taxableCountry)}
      {usPersonStatus}
    </span>
  ) : (
    <span className="text-muted-foreground">
      <FormattedMessage defaultMessage="Not provided yet" id="TaxableCountry.notProvidedYet" />
      {usPersonStatus}
    </span>
  );

  return (
    <DataListItem
      label={label}
      value={
        <div className="flex items-center gap-1.5">
          {value}
          <Tooltip delayDuration={100}>
            <TooltipTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={intl.formatMessage({
                  defaultMessage: 'How is this determined?',
                  id: 'TaxableCountry.tooltipTrigger',
                })}
                className="h-5 w-5 shrink-0 cursor-help text-muted-foreground hover:bg-transparent hover:text-muted-foreground"
              >
                <HelpCircle size={14} />
              </Button>
            </TooltipTrigger>
            <TooltipContent className="z-[9999] max-w-xs text-left">
              <FormattedMessage
                defaultMessage="Set from the US tax form (W-9, W-8BEN or W-8BEN-E) submitted by this account."
                id="TaxableCountry.tooltip"
              />
            </TooltipContent>
          </Tooltip>
        </div>
      }
    />
  );
}

type KYCStatusBadgeProps = {
  kycStatus: KycStatusFieldsFragment | null | undefined;
};

export function KYCStatusBadge({ kycStatus }: KYCStatusBadgeProps) {
  const intl = useIntl();
  const verification = kycStatus?.manual;
  if (!verification) {
    return null;
  }

  return (
    <HoverCard>
      <HoverCardTrigger asChild>
        <KYCVerificationStatusBadge
          size="sm"
          status={verification.status}
          className="cursor-pointer rounded-md text-xs font-medium"
          label={
            <React.Fragment>
              <FormattedMessage defaultMessage="KYC" id="KYC" />{' '}
            </React.Fragment>
          }
        />
      </HoverCardTrigger>
      <HoverCardContent className="w-72 text-sm" align="start">
        <div className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-medium">
              <FormattedMessage defaultMessage="KYC Verification" id="odBeoC" />
            </span>
            {verification.provider && <KYCVerificationProviderBadge provider={verification.provider} />}
          </div>
          <DataList className="gap-1 text-sm font-normal">
            <DataListItem
              label={<FormattedMessage defaultMessage="Status" id="LegalDocument.Status" />}
              value={i18nKYCVerificationStatus(intl, verification.status)}
              labelClassName="min-w-0 w-24 basis-auto"
            />
            {verification.requestedAt && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Requested" id="Expense.RequestedDate" />}
                value={<FormattedDate value={verification.requestedAt} dateStyle="medium" />}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
            {verification.verifiedAt && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Verified at" id="CJrQQ0" />}
                value={<FormattedDate value={verification.verifiedAt} dateStyle="medium" />}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
            {verification.revokedAt && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Revoked at" id="PDbgKg" />}
                value={<FormattedDate value={verification.revokedAt} dateStyle="medium" />}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
            {verification.createdByUser && (
              <DataListItem
                label={<FormattedMessage defaultMessage="Added by" id="KYC.AddedBy" />}
                value={verification.createdByUser.name}
                labelClassName="min-w-0 w-24 basis-auto"
              />
            )}
          </DataList>
        </div>
      </HoverCardContent>
    </HoverCard>
  );
}

export enum AccountDetailView {
  OVERVIEW = 'overview',
  TRANSACTIONS = 'transactions',
  ACTIVITIES = 'activities',
  KYC = 'kyc',
  FINANCIAL_CONTROLS = 'financial-controls',
  // Hosted account views (migrated from components/hosted-account-overview/)
  ACCOUNTS = 'accounts',
  MONEY_MOVEMENTS = 'money-movements',
  PAYMENT_REQUESTS = 'payment-requests',
  EXPECTED_FUNDS = 'expected-funds',
  AGREEMENTS = 'agreements',
  UPDATES = 'updates',
  ABOUT = 'about',
}

/** Account types shown with the hosted account profile flow (vs. the community/people/vendors flow) */
export const HOSTED_ACCOUNT_TYPES: AccountType[] = [
  AccountType.COLLECTIVE,
  AccountType.FUND,
  AccountType.PROJECT,
  AccountType.EVENT,
];

/** Narrows `AccountDetailData` to the hosted account flow. See `HostedAccountDetailData`. */
export const isHostedAccountData = (
  account: AccountDetailData | null | undefined,
): account is HostedAccountDetailData => Boolean(account && HOSTED_ACCOUNT_TYPES.includes(account.type));

/** Views of the hosted account Money Movements tab, used to seed the tab from overview links. */
export type MoneyMovementsView = 'ALL' | 'CONTRIBUTIONS' | 'PAYOUTS';

/**
 * Per-tab metadata for the Transactions / Money Movements tabs: the pending
 * payment-request count and the per-kind summary behind the view badges. Each
 * tab fetches this for itself rather than the shell query carrying it for every
 * tab. Shared by both tabs together with `getCountForView`.
 */
export const accountMoneyMovementsSummaryQuery = gql`
  query AccountMoneyMovementsSummary($accountId: String!, $hostSlug: String!) {
    account(id: $accountId) {
      id
      pendingExpenses: expenses(
        status: [PENDING, APPROVED, ON_HOLD, INCOMPLETE, ERROR]
        direction: SUBMITTED
        host: { slug: $hostSlug }
      ) {
        totalCount
      }
      communityStats(host: { slug: $hostSlug }) {
        id
        transactionSummary {
          kind
          debitCount
          creditCount
          debitTotal {
            valueInCents
            currency
          }
          creditTotal {
            valueInCents
            currency
          }
        }
      }
    }
  }
`;

/** Adds a `count` to a Money Movements / Transactions view based on the per-kind summary. */
export const getCountForView = <TView extends { filter?: { kind?: TransactionKind[] } }>(
  view: TView,
  transactionSummary?: CommunityTransactionSummary[],
): TView & { count?: number } => {
  const summaries = transactionSummary?.filter(summary => view.filter?.kind?.includes(summary.kind as TransactionKind));
  if (!summaries || summaries.length === 0) {
    return view;
  }
  const count = summaries.reduce((acc, summary) => acc + summary.creditCount + summary.debitCount, 0);
  return { ...view, count };
};

type CommunityAccount = NonNullable<
  | NonNullable<NonNullable<PeopleHostDashboardQuery['community']>['nodes']>[number]
  | NonNullable<NonNullable<DashboardVendorsQuery['community']>['nodes']>[number]
>;

export function usePersonActions(opts: UsePersonActionsOptions) {
  const intl = useIntl();
  const { showModal } = useModal();
  const router = useRouter();
  const { LoggedInUser } = useLoggedInUser();

  return useCallback<GetActions<CommunityAccount>>(
    contributor => {
      const actions: Required<ReturnType<GetActions<CommunityAccount>>> = {
        primary: [],
        secondary: [],
      };

      // The contributor in this context is actually an Account from the community query
      const account = contributor as unknown as {
        slug?: string;
        name?: string;
        type?: string;
        fiscalHostNote?: { type: 'WARNING' | 'INFO' | 'POSITIVE'; note: string } | null;
      };
      const contributorSlug = account.slug;
      const hostSlug = router.query.slug as string;

      if (!contributorSlug || !hostSlug) {
        return actions;
      }

      actions.primary.push({
        key: 'view-expenses',
        label: intl.formatMessage({
          defaultMessage: 'View All Expenses',
          id: 'ViewAllExpenses',
        }),
        Icon: Receipt,
        onClick: () => {
          router.push({
            pathname: `/dashboard/${hostSlug}/${ALL_SECTIONS.HOST_PAYMENT_REQUESTS}`,
            query: {
              searchTerm: `@${contributorSlug}`,
            },
          });
        },
      });

      actions.primary.push({
        key: 'view-contributions',
        label: intl.formatMessage({
          defaultMessage: 'View All Contributions',
          id: 'ViewAllContributions',
        }),
        Icon: HandCoins,
        onClick: () => {
          router.push({
            pathname: `/dashboard/${hostSlug}/incoming-contributions`,
            query: { searchTerm: `@${contributorSlug}` },
          });
        },
      });

      actions.primary.push({
        key: 'view-transactions',
        label: intl.formatMessage({
          defaultMessage: 'View All Transactions',
          id: 'transactions.viewAll',
        }),
        Icon: ArrowRightLeft,
        onClick: () => {
          router.push({
            pathname: `/dashboard/${hostSlug}/host-transactions`,
            query: { searchTerm: `@${contributorSlug}` },
          });
        },
      });

      actions.secondary.push({
        key: 'fiscal-host-note',
        label: intl.formatMessage({
          defaultMessage: 'Flag account',
          id: 'FiscalHostNote.FlagAccount',
        }),
        Icon: Flag,
        onClick: () =>
          showModal(FiscalHostNoteModal, {
            host: { slug: opts.accountSlug },
            account: {
              id: contributor.id,
              name: account.name,
              fiscalHostNote: account.fiscalHostNote,
            },
            refetchQueries: ['PeopleHostDashboard', 'DashboardVendors', 'CommunityAccountDetail'],
          }),
      });

      if (account.type === CollectiveType.VENDOR) {
        if (opts.editVendor) {
          actions.secondary.push({
            key: 'edit-vendor',
            label: intl.formatMessage({
              defaultMessage: 'Edit',
              id: 'Edit',
            }),
            Icon: Pencil,
            onClick: () => {
              // Checked above, `opts` is not reassigned
              opts.editVendor!(contributor as unknown as VendorFieldsFragment);
            },
          });
        }
        if (opts.archiveVendor) {
          actions.secondary.push({
            key: 'archive-vendor',
            label: (contributor as unknown as VendorFieldsFragment).isArchived
              ? intl.formatMessage({
                  defaultMessage: 'Unarchive Vendor',
                  id: 'Vendor.UnarchiveVendor',
                })
              : intl.formatMessage({
                  defaultMessage: 'Archive Vendor',
                  id: 'Vendor.ArchiveVendor',
                }),
            Icon: Archive, // Replace with Unarchive icon if available
            onClick: () => {
              opts.archiveVendor!(contributor as unknown as VendorFieldsFragment);
            },
          });
        }
      }

      if (opts.hasKYCFeature && account.type === CollectiveType.INDIVIDUAL) {
        actions.secondary.push({
          key: 'request-kyc',
          label: intl.formatMessage({
            defaultMessage: 'Submit Manual KYC Verification',
            id: 'y47Tc8',
          }),
          Icon: BookKey,
          onClick: () =>
            showModal(KYCRequestModal, {
              requestedByAccount: { slug: opts.accountSlug },
              verifyAccount: { id: contributor.id },
              provider: KycProvider.MANUAL as any,
              refetchQueries: ['PeopleHostDashboard'],
            }),
        });
      }

      return actions;
    },
    [intl, showModal, router, opts, LoggedInUser],
  );
}
