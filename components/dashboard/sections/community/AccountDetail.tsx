import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { compact, get, pick } from 'lodash-es';
import { Archive, ArrowLeft, Flag, MailQuestionMark, Pencil } from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';

import { FEATURES, isFeatureEnabled, requiresUpgrade } from '@/lib/allowed-features';
import { CollectiveType } from '@/lib/constants/collectives';
import { i18nGraphqlException } from '@/lib/errors';
import { gql } from '@/lib/graphql/helpers';
import {
  type AccountReferenceInput,
  AccountType,
  type CommunityAccountDetailQuery,
  type CommunityAccountDetailQueryVariables,
  type ConvertOrganizationToVendorMutation,
  type ConvertOrganizationToVendorMutationVariables,
  LegalDocumentType,
  type SetVendorArchiveMutation,
  type SetVendorArchiveMutationVariables,
  type VendorFieldsFragment,
} from '@/lib/graphql/types/v2/graphql';
import formatCollectiveType from '@/lib/i18n/collective-type';
import { getCollectivePageRoute } from '@/lib/url-helpers';

import { ContributionDrawer } from '@/components/contributions/ContributionDrawer';
import ExpenseDrawer from '@/components/expenses/ExpenseDrawer';
import { FiscalHostNoteModal } from '@/components/FiscalHostNoteModal';
import { KYCTabPeopleDashboard } from '@/components/kyc/dashboard/KYCTabPeopleDashboard';
import { useModal } from '@/components/ModalContext';
import StyledModal from '@/components/StyledModal';
import Tabs from '@/components/Tabs';
import { Badge } from '@/components/ui/Badge';
import { setVendorArchiveMutation, vendorFieldsFragment } from '@/components/vendors/queries';
import VendorForm from '@/components/vendors/VendorForm';

import Avatar from '../../../Avatar';
import ConfirmationModal from '../../../ConfirmationModal';
import { CopyID } from '../../../CopyId';
import Link from '../../../Link';
import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { Button } from '../../../ui/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../../ui/DropdownMenu';
import { Skeleton } from '../../../ui/Skeleton';
import { useToast } from '../../../ui/useToast';
import type { DashboardContextType } from '../../DashboardContext';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { makeReplaceSubpath } from '../../utils';
import { MoreActionsMenu } from '../collectives/common';
import { useContributionActions } from '../contributions/actions';
import { useLegalDocumentActions } from '../legal-documents/actions';
import LegalDocumentDrawer from '../legal-documents/LegalDocumentDrawer';
import type { TransactionsTableProps } from '../transactions/TransactionsTable';

import { About } from './tabs/About';
import { Accounts } from './tabs/Accounts';
import { Activities } from './tabs/Activities';
import { Agreements } from './tabs/Agreements';
import { ExpectedFunds } from './tabs/ExpectedFunds';
import { ManagedDisbursements } from './tabs/ManagedDisbursements';
import { MoneyMovements } from './tabs/MoneyMovements';
import { Overview } from './tabs/Overview';
import { PaymentRequests } from './tabs/PaymentRequests';
import { Transactions } from './tabs/Transactions';
import { Updates } from './tabs/Updates';
import {
  AccountDetailView,
  getCollectiveTypeIcon,
  HOSTED_ACCOUNT_TYPES,
  isHostedAccountData,
  KYCStatusBadge,
  type MoneyMovementsView,
  TaxFormBadge,
} from './common';
import { EditCollectiveSettingsModal } from './EditCollectiveSettingsModal';
import { communityAccountDetailQuery } from './queries';
import { RequestContributorInfoModal } from './RequestContributorInfoModal';

const convertOrganizationMutation = gql`
  mutation ConvertOrganizationToVendor($organization: AccountReferenceInput!, $host: AccountReferenceInput!) {
    convertOrganizationToVendor(organization: $organization, host: $host) {
      id
      ...VendorFields
    }
  }
  ${vendorFieldsFragment}
`;

/** Old tab subpath of the Money Movements tab, kept working for existing links. */
const LEGACY_MONEY_MOVEMENTS_SUBPATH = 'payment-intents';

type AccountDetailsProps = {
  onClose: () => void;
  account?: AccountReferenceInput;
  host?: DashboardContextType['account'];
  expectedAccountType?: AccountType;
};

export function AccountDetails(props: AccountDetailsProps) {
  const { account: dashboardAccount } = React.useContext(DashboardContext);
  const intl = useIntl();
  const router = useRouter();
  const rawTab = router.query?.subpath?.[1] as string | undefined;
  // Legacy URL compat: the Money Movements tab used to live under `payment-intents`.
  const selectedTab =
    rawTab === LEGACY_MONEY_MOVEMENTS_SUBPATH
      ? AccountDetailView.MONEY_MOVEMENTS
      : rawTab || AccountDetailView.OVERVIEW;

  const setSelectedTab = React.useCallback(
    (tab: AccountDetailView) => {
      if (selectedTab !== tab) {
        const pushSubpath = makeReplaceSubpath(router);
        // Every caller passes `account`
        pushSubpath(`${props.account!.id}/${tab}`);
      }
    },
    [router, props.account!.id, selectedTab],
  );

  const { toast } = useToast();
  const { showModal } = useModal();
  const [openExpenseId, setOpenExpenseId] = React.useState<number | null>(null);
  const [openContributionId, setOpenContributionId] = React.useState<number | null>(null);
  const [editVendor, setEditVendor] = React.useState<VendorFieldsFragment | null>(null);
  const [displayConvertToVendor, setDisplayConvertToVendor] = React.useState(false);
  const [openLegalDocument, setOpenLegalDocument] = React.useState(false);
  const [displayArchiveConfirmation, setDisplayArchiveConfirmation] = React.useState(false);
  // Shared by the Overview tab's Details pencil and the header More Actions item.
  const [isEditSettingsOpen, setEditSettingsOpen] = React.useState(false);
  // Seeds the hosted Money Movements tab from overview links (e.g. "total received" -> Contributions).
  const [moneyMovementsView, setMoneyMovementsView] = React.useState<MoneyMovementsView | undefined>(undefined);

  const query = useQuery<CommunityAccountDetailQuery, CommunityAccountDetailQueryVariables>(
    communityAccountDetailQuery,
    {
      variables: {
        // Callers reference the account by `id`
        accountId: props.account!.id!,
        hostSlug: dashboardAccount.slug,
        includeFiscalHostNote: true,
      },
      fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
    },
  );

  const account = query.data?.account;
  const host = query.data?.host;
  // An `undefined` type is not in the list
  const isHostedAccount = HOSTED_ACCOUNT_TYPES.includes(account?.type as AccountType);
  const canFlagAccount = Boolean(
    account &&
    [
      AccountType.INDIVIDUAL,
      AccountType.ORGANIZATION,
      AccountType.VENDOR,
      AccountType.COLLECTIVE,
      AccountType.FUND,
      AccountType.PROJECT,
      AccountType.EVENT,
    ].includes(account.type),
  );
  const canRequestContributorInfo = Boolean(
    account && [AccountType.INDIVIDUAL, AccountType.ORGANIZATION].includes(account.type),
  );
  const isLoading = query.loading || !query.data;
  const refetch = () => query.refetch();
  const taxForms = host?.hostedLegalDocuments;

  const [archiveVendor] = useMutation<SetVendorArchiveMutation, SetVendorArchiveMutationVariables>(
    setVendorArchiveMutation,
  );
  const [convertOrganizationToVendor] = useMutation<
    ConvertOrganizationToVendorMutation,
    ConvertOrganizationToVendorMutationVariables
  >(convertOrganizationMutation);
  const isUpgradeRequired = requiresUpgrade(dashboardAccount, FEATURES.TAX_FORMS);
  const getLegalDocumentActions = useLegalDocumentActions(host, query.refetch, isUpgradeRequired);
  const getContributionActions = useContributionActions({
    accountSlug: account?.slug ?? '',
    hostSlug: dashboardAccount.slug,
    refetchList: query.refetch,
  });

  const handleSetArchive = React.useCallback(
    async (vendor: VendorFieldsFragment) => {
      await archiveVendor({
        variables: { vendor: pick(vendor, ['id']), archive: !vendor.isArchived },
        refetchQueries: ['CommunityAccountDetail', 'DashboardVendors'],
      });
      await query.refetch();
    },
    [archiveVendor, query],
  );

  const handleConvertOrganizationToVendor = React.useCallback(async () => {
    try {
      const result = await convertOrganizationToVendor({
        // Only offered once the organization is loaded
        variables: { organization: { id: account!.id }, host: { id: dashboardAccount.id } },
      });
      toast({
        variant: 'success',
        message: <FormattedMessage defaultMessage="Organization converted to vendor" id="HwKF7/" />,
      });
      setEditVendor(result.data!.convertOrganizationToVendor as VendorFieldsFragment);
      setDisplayConvertToVendor(false);
      await query.refetch();
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
    }
  }, [convertOrganizationToVendor, account, dashboardAccount, toast, intl, query]);

  const handleTransactionTableRowClick = React.useCallback<NonNullable<TransactionsTableProps['onClickRow']>>(
    row => {
      if ('expense' in row.original && row.original?.expense) {
        setOpenExpenseId(row.original.expense.legacyId);
        return true;
      } else if ('order' in row.original && row.original?.order) {
        setOpenContributionId(row.original.order.legacyId);
        return true;
      }
      return false;
    },
    [setOpenContributionId, setOpenExpenseId],
  );

  const handleTabChange = React.useCallback(
    (tab: AccountDetailView, view?: MoneyMovementsView) => {
      setMoneyMovementsView(view);
      setSelectedTab(tab);
    },
    [setSelectedTab],
  );

  // The tab bar adapts to the flow; values come straight from the single detail query.
  const tabs = React.useMemo(() => {
    if (isHostedAccount) {
      return [
        {
          id: AccountDetailView.OVERVIEW,
          label: <FormattedMessage defaultMessage="Overview" id="AdminPanel.Menu.Overview" />,
        },
        {
          id: AccountDetailView.ACCOUNTS,
          label: <FormattedMessage defaultMessage="Accounts" id="FvanT6" />,
          // +1 for the synthetic "main account" row shown alongside children.
          count: account ? (account.childrenAccounts?.nodes?.length || 0) + 1 : undefined,
        },
        {
          id: AccountDetailView.MONEY_MOVEMENTS,
          label: <FormattedMessage defaultMessage="Money Movements" id="MoneyMovements" />,
        },
        {
          id: AccountDetailView.PAYMENT_REQUESTS,
          label: <FormattedMessage defaultMessage="Payment Requests" id="PaymentRequests" />,
        },
        {
          id: AccountDetailView.EXPECTED_FUNDS,
          label: <FormattedMessage defaultMessage="Expected Funds" id="ExpectedFunds" />,
        },
        {
          id: AccountDetailView.AGREEMENTS,
          label: <FormattedMessage defaultMessage="Agreements" id="Agreements" />,
          // The API always returns `totalCount`, it is only `undefined` while loading
          count: host?.hostedAccountAgreements?.totalCount as number | undefined,
        },
        {
          id: AccountDetailView.UPDATES,
          label: <FormattedMessage defaultMessage="Updates" id="updates" />,
          count: account?.updates?.totalCount as number | undefined,
        },
        {
          id: AccountDetailView.ABOUT,
          label: <FormattedMessage defaultMessage="About" id="collective.about.title" />,
        },
        {
          id: AccountDetailView.ACTIVITIES,
          label: <FormattedMessage defaultMessage="Activities" id="Activities" />,
        },
      ];
    }
    return compact([
      {
        id: AccountDetailView.OVERVIEW,
        label: <FormattedMessage defaultMessage="Overview" id="AdminPanel.Menu.Overview" />,
      },
      {
        id: AccountDetailView.TRANSACTIONS,
        label: <FormattedMessage defaultMessage="Money Movement" id="MoneyMovement" />,
      },
      account?.type === CollectiveType.INDIVIDUAL && {
        id: AccountDetailView.FINANCIAL_CONTROLS,
        label: <FormattedMessage defaultMessage="Managed Disbursements" id="ManagedDisbursements" />,
      },
      {
        id: AccountDetailView.ACTIVITIES,
        label: <FormattedMessage defaultMessage="Activities" id="Activities" />,
      },
      ...(account?.type === CollectiveType.INDIVIDUAL && isFeatureEnabled(dashboardAccount, FEATURES.KYC)
        ? [
            {
              id: AccountDetailView.KYC,
              label: 'KYC',
              count: Object.values(account && 'kycStatus' in account ? account.kycStatus : {}).filter(
                // `Object.values` also lists `__typename`, which has no status
                kyc => !!get(kyc, 'status'),
              ).length,
            },
          ]
        : []),
    ]);
  }, [account, host, isHostedAccount, dashboardAccount]);

  const canBeConvertedToVendor =
    account?.type === 'ORGANIZATION' && 'canBeVendorOf' in account ? account.canBeVendorOf : false;

  const rejectedExpensesCount = account?.rejectedExpenses?.totalCount || 0;
  const spamExpensesCount = account?.spamExpenses?.totalCount || 0;

  // Canonicalize legacy Money Movements URLs.
  React.useEffect(() => {
    if (rawTab === LEGACY_MONEY_MOVEMENTS_SUBPATH) {
      makeReplaceSubpath(router)(`${props.account!.id}/${AccountDetailView.MONEY_MOVEMENTS}`);
    }
  }, [rawTab, props.account!.id, router]);

  const moreActions = isHostedAccount ? (
    account &&
    'host' in account &&
    host?.id === account.host?.id && (
      <MoreActionsMenu collective={account} onEdit={refetch} onEditSettings={() => setEditSettingsOpen(true)}>
        <Button size="sm" variant="outline" data-cy="more-actions-btn">
          <FormattedMessage defaultMessage="More Actions" id="A7ugfn" />
        </Button>
      </MoreActionsMenu>
    )
  ) : (
    <React.Fragment>
      {account?.type === CollectiveType.VENDOR && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" data-cy="more-actions-btn">
              <FormattedMessage defaultMessage="More Actions" id="A7ugfn" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              className="cursor-pointer"
              data-cy="actions-edit-vendor"
              onClick={() => {
                setEditVendor(account as unknown as VendorFieldsFragment);
              }}
              disabled={!host}
            >
              <Pencil className="mr-2" size="16" />
              <FormattedMessage id="Edit" defaultMessage="Edit" />
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              className="cursor-pointer"
              data-cy="actions-archive-vendor"
              onClick={() => {
                setDisplayArchiveConfirmation(true);
              }}
            >
              <Archive className="mr-2" size="16" />
              {(account as unknown as VendorFieldsFragment).isArchived ? (
                <FormattedMessage id="collective.unarchive.confirm.btn" defaultMessage="Unarchive" />
              ) : (
                <FormattedMessage id="collective.archive.confirm.btn" defaultMessage="Archive" />
              )}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {canBeConvertedToVendor && (
        <Button
          size="sm"
          onClick={() => {
            setDisplayConvertToVendor(true);
          }}
        >
          <FormattedMessage defaultMessage="Convert to Vendor" id="ConvertToVendor" />
        </Button>
      )}
    </React.Fragment>
  );

  const tabPanel = (
    <React.Fragment>
      {selectedTab === AccountDetailView.OVERVIEW && (
        <Overview
          query={query}
          expectedAccountType={props.expectedAccountType}
          handleTransactionTableRowClick={handleTransactionTableRowClick}
          handleTabChange={handleTabChange}
          onEditVendor={() => setEditVendor(account as unknown as VendorFieldsFragment)}
          onEditSettings={() => setEditSettingsOpen(true)}
        />
      )}
      {selectedTab === AccountDetailView.TRANSACTIONS && !isHostedAccount && account && (
        <Transactions
          account={account}
          hostSlug={dashboardAccount.slug}
          handleTransactionTableRowClick={handleTransactionTableRowClick}
        />
      )}
      {selectedTab === AccountDetailView.MONEY_MOVEMENTS && isHostedAccount && account && (
        <MoneyMovements
          account={account}
          hostSlug={dashboardAccount.slug}
          initialView={moneyMovementsView}
          handleTransactionTableRowClick={handleTransactionTableRowClick}
        />
      )}
      {selectedTab === AccountDetailView.PAYMENT_REQUESTS && isHostedAccount && account && (
        <PaymentRequests account={account} hostSlug={dashboardAccount.slug} onOpenExpense={setOpenExpenseId} />
      )}
      {selectedTab === AccountDetailView.ACTIVITIES && (
        <Activities account={account} host={dashboardAccount} setOpenExpenseId={setOpenExpenseId} />
      )}
      {selectedTab === AccountDetailView.FINANCIAL_CONTROLS && (
        <ManagedDisbursements
          query={query}
          openExpenseLegacyId={openExpenseId}
          setOpenExpenseLegacyId={setOpenExpenseId}
        />
      )}
      {selectedTab === AccountDetailView.KYC && (
        <KYCTabPeopleDashboard requestedByAccount={dashboardAccount} verifyAccount={props.account!} />
      )}
      {selectedTab === AccountDetailView.ABOUT && <About account={account} />}
      {selectedTab === AccountDetailView.UPDATES && <Updates account={account} />}
      {selectedTab === AccountDetailView.ACCOUNTS && (
        <Accounts account={account} host={host} loading={isLoading} onEdit={refetch} />
      )}
      {selectedTab === AccountDetailView.EXPECTED_FUNDS && (
        <ExpectedFunds account={account} hostSlug={dashboardAccount.slug} />
      )}
      {selectedTab === AccountDetailView.AGREEMENTS && (
        <Agreements account={account} hostSlug={dashboardAccount.slug} />
      )}
    </React.Fragment>
  );

  return (
    <div className="flex h-full flex-col">
      <button className="mb-4 flex w-fit items-center text-xs text-gray-500" onClick={() => history.back()}>
        <ArrowLeft size="14px" className="mr-1" />
        <FormattedMessage defaultMessage="Go Back" id="GoBack" />
      </button>
      <DashboardHeader
        title={
          <div className="flex items-center gap-3">
            {isLoading ? (
              <React.Fragment>
                <Skeleton className="aspect-square size-9" />
                <Skeleton className="h-6 w-48" />
              </React.Fragment>
            ) : (
              <React.Fragment>
                <Avatar collective={account} radius={60} />
                <div className="flex flex-col overflow-hidden">
                  <div className="text-ellipsis">{account?.name || account?.slug}</div>
                  <div className="flex flex-wrap items-center gap-1">
                    <Badge size="sm" type="outline" className="gap-1 rounded-full">
                      {getCollectiveTypeIcon(account?.type, { size: 12 })}
                      {/* Rendered once the account is loaded */}
                      {formatCollectiveType(intl, account?.type as AccountType)}
                    </Badge>
                    {account?.isFrozen && (
                      <Badge size="sm" type="info">
                        <FormattedMessage id="CollectiveStatus.Frozen" defaultMessage="Frozen" />
                      </Badge>
                    )}
                    {account && 'isArchived' in account && account.isArchived && (
                      <Badge size="sm" type="neutral" className="gap-1 rounded-full">
                        <FormattedMessage defaultMessage="Archived" id="AccountStatus.Archived" />
                      </Badge>
                    )}
                    {account?.isPrivate && (
                      <Badge size="sm" type="outline">
                        <FormattedMessage defaultMessage="Private" id="Private" />
                      </Badge>
                    )}
                    {account?.type === CollectiveType.INDIVIDUAL &&
                      isFeatureEnabled(dashboardAccount, FEATURES.KYC) && (
                        <KYCStatusBadge kycStatus={account && 'kycStatus' in account ? account.kycStatus : {}} />
                      )}
                    <TaxFormBadge taxForms={taxForms} host={host} onClick={() => setOpenLegalDocument(true)} />
                    {rejectedExpensesCount > 0 && (
                      <Badge size="sm" type={'error'}>
                        <FormattedMessage
                          defaultMessage="{count} rejected expenses"
                          id="RejectedExpensesCount"
                          values={{
                            count: rejectedExpensesCount,
                          }}
                        />
                      </Badge>
                    )}
                    {spamExpensesCount > 0 && (
                      <Badge size="sm" type={'error'}>
                        <FormattedMessage
                          defaultMessage="{count} spam expenses"
                          id="SpamExpensesCount"
                          values={{
                            count: spamExpensesCount,
                          }}
                        />
                      </Badge>
                    )}
                  </div>
                </div>
              </React.Fragment>
            )}
          </div>
        }
        actions={
          <React.Fragment>
            {canFlagAccount && (
              <Button
                variant="outline"
                size="sm"
                data-cy="flag-account-btn"
                onClick={() =>
                  // The button is only shown with a loaded account
                  showModal(FiscalHostNoteModal, {
                    host: { slug: dashboardAccount.slug },
                    account: {
                      id: account!.id,
                      name: account!.name,
                      fiscalHostNote: account!.fiscalHostNote,
                    },
                    refetchQueries: ['CommunityAccountDetail', 'PeopleHostDashboard', 'DashboardVendors'],
                  })
                }
              >
                <Flag size={16} className="mr-1" />
                <FormattedMessage defaultMessage="Flag account" id="FiscalHostNote.FlagAccount" />
              </Button>
            )}
            {canRequestContributorInfo && (
              <Button
                variant="outline"
                size="sm"
                data-cy="request-contributor-info-btn"
                onClick={() =>
                  showModal(RequestContributorInfoModal, {
                    host: { slug: dashboardAccount.slug },
                    account: {
                      id: account!.id,
                      name: account!.name,
                      legalName: account!.legalName,
                      location: account!.location,
                    },
                    refetchQueries: ['CommunityAccountActivities'],
                  })
                }
              >
                <MailQuestionMark size={16} className="mr-1" />
                <FormattedMessage defaultMessage="Request information" id="RequestContributorInfo.Title" />
              </Button>
            )}
            {account?.slug && !account.isPrivate && getCollectivePageRoute(account) && (
              <Button variant="outline" size="sm" asChild>
                <Link href={getCollectivePageRoute(account)}>
                  <FormattedMessage defaultMessage="View Profile" id="viewProfile" />
                </Link>
              </Button>
            )}
            <CopyID
              tooltipLabel={<FormattedMessage defaultMessage="Copy URL" id="P8QaSQ" />}
              value={typeof window !== 'undefined' && window.location.href}
              className="relative inline-flex h-9 items-center justify-center gap-1 rounded-md border border-input bg-background px-3 text-sm font-medium ring-offset-background transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:outline-hidden disabled:pointer-events-none disabled:opacity-50"
              Icon={null}
              toastOnCopy
            >
              <FormattedMessage defaultMessage="Copy URL" id="P8QaSQ" />
            </CopyID>
            {moreActions}
          </React.Fragment>
        }
      />
      <div className="mt-4 flex flex-grow flex-col gap-4">
        {query.error ? (
          <MessageBoxGraphqlError error={query.error} />
        ) : (
          <React.Fragment>
            <Tabs tabs={tabs} selectedId={selectedTab as string} onChange={handleTabChange} />
            {tabPanel}
          </React.Fragment>
        )}
      </div>
      {openExpenseId && (
        <ExpenseDrawer openExpenseLegacyId={openExpenseId} handleClose={() => setOpenExpenseId(null)} />
      )}
      {openContributionId && account?.slug && (
        <ContributionDrawer
          open
          onClose={() => setOpenContributionId(null)}
          orderId={openContributionId}
          getActions={getContributionActions}
        />
      )}
      {editVendor && host && (
        <StyledModal onClose={() => setEditVendor(null)}>
          <VendorForm
            host={host}
            supportsTaxForm={host.requiredLegalDocuments?.includes?.(LegalDocumentType.US_TAX_FORM)}
            vendor={editVendor}
            onSuccess={() => {
              setEditVendor(null);
              query.refetch();
            }}
            onCancel={() => setEditVendor(null)}
            isModal
          />
        </StyledModal>
      )}
      {displayConvertToVendor && (
        <ConfirmationModal
          width="100%"
          maxWidth="570px"
          onClose={() => setDisplayConvertToVendor(false)}
          header={
            <FormattedMessage
              defaultMessage="Convert {orgname} into a managed vendor?"
              values={{ orgname: account!.name }}
              id="convertVendorHeader"
            />
          }
          continueHandler={handleConvertOrganizationToVendor}
        >
          <p>
            <FormattedMessage
              defaultMessage="By doing so, this organization will be: {br}- Transformed into a vendor; {br}- No longer be accessible to its admins as an organization on the platform; and, {br}- Will no longer have a public profile."
              id="Ai2X+o"
              values={{ br: <br /> }}
            />
          </p>
        </ConfirmationModal>
      )}
      {displayArchiveConfirmation && (
        <ConfirmationModal
          width="100%"
          maxWidth="570px"
          onClose={() => setDisplayArchiveConfirmation(false)}
          header={<FormattedMessage defaultMessage="Are you sure?" id="AreYouSure" />}
          continueHandler={async () => {
            await handleSetArchive(account as unknown as VendorFieldsFragment);
            setDisplayArchiveConfirmation(false);
          }}
        >
          <p>
            <FormattedMessage defaultMessage="This action can be reverted at any time." id="YgQ5Yy" />
          </p>
        </ConfirmationModal>
      )}
      {/* Only rendered for hosted accounts, so `account` is narrowed here. */}
      {isHostedAccountData(account) && (
        <EditCollectiveSettingsModal
          open={isEditSettingsOpen}
          onOpenChange={setEditSettingsOpen}
          account={account}
          host={host}
        />
      )}
      {host && taxForms?.nodes?.[0] && (
        <LegalDocumentDrawer
          open={openLegalDocument}
          onClose={() => setOpenLegalDocument(false)}
          host={host}
          document={taxForms.nodes[0]}
          getActions={getLegalDocumentActions}
        />
      )}
    </div>
  );
}
