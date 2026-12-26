import React, { useContext } from 'react';
import { values } from 'lodash-es';
import dynamic from 'next/dynamic';
import { useIntl } from 'react-intl';

import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import type { DashboardQuery } from '@/lib/graphql/types/v2/graphql';

import Container from '../Container';
import LoadingPlaceholder from '../LoadingPlaceholder';
import NotFound from '../NotFound';

import {
  ALL_SECTIONS,
  LEGACY_SECTIONS,
  LEGACY_SETTINGS_SECTIONS,
  ROOT_PROFILE_KEY,
  ROOT_SECTIONS,
  SECTION_LABELS,
  SECTIONS,
  SETTINGS_SECTIONS,
} from './constants';
import { DashboardContext } from './DashboardContext';
import DashboardErrorBoundary from './DashboardErrorBoundary';
import DashboardHeader from './DashboardHeader';

/**
 * Placeholder shown while a section's code loads. Same as the `isLoading` state below.
 * next/dynamic also renders it when the chunk fails to load: rethrow so `DashboardErrorBoundary` shows the error.
 */
const SectionLoading = ({ error }: { error?: Error | null }) => {
  if (error) {
    throw error;
  }

  return (
    <div className="w-full pb-6">
      <LoadingPlaceholder height={26} mb={4} maxWidth={500} />
      <LoadingPlaceholder height={300} />
    </div>
  );
};

// Sections are loaded on demand so that each dashboard visit only downloads the code of the open section.
// `import()` must stay inline in each `dynamic()` call for Next.js to preload the chunks of server-rendered sections.
const KYCRequests = dynamic(() => import('../kyc/dashboard/KYCRequests').then(m => m.KYCRequests), {
  loading: SectionLoading,
});
const AccountSettingsForm = dynamic(() => import('../root-actions/AccountSettings'), { loading: SectionLoading });
const AccountType = dynamic(() => import('../root-actions/AccountType'), { loading: SectionLoading });
const AnonymizeAccount = dynamic(() => import('../root-actions/AnonymizeAccount').then(m => m.AnonymizeAccount), {
  loading: SectionLoading,
});
const BanAccount = dynamic(() => import('../root-actions/BanAccounts'), { loading: SectionLoading });
const BanAccountsWithSearch = dynamic(() => import('../root-actions/BanAccountsWithSearch'), {
  loading: SectionLoading,
});
const ClearCacheForAccountForm = dynamic(() => import('../root-actions/ClearCacheForAccountForm'), {
  loading: SectionLoading,
});
const ConnectAccountsForm = dynamic(() => import('../root-actions/ConnectAccountsForm'), { loading: SectionLoading });
const MergeAccountsForm = dynamic(() => import('../root-actions/MergeAccountsForm'), { loading: SectionLoading });
const MoveAuthoredContributions = dynamic(() => import('../root-actions/MoveAuthoredContributions'), {
  loading: SectionLoading,
});
const MoveExpenses = dynamic(() => import('../root-actions/MoveExpenses'), { loading: SectionLoading });
const MoveReceivedContributions = dynamic(() => import('../root-actions/MoveReceivedContributions'), {
  loading: SectionLoading,
});
const RecurringContributions = dynamic(() => import('../root-actions/RecurringContributions'), {
  loading: SectionLoading,
});
const RootActivityLog = dynamic(() => import('../root-actions/RootActivityLog'), { loading: SectionLoading });
const UnhostAccountForm = dynamic(() => import('../root-actions/UnhostAccountForm'), { loading: SectionLoading });
const HostAdminAccountingSection = dynamic(
  () => import('./sections/accounting').then(m => m.HostAdminAccountingSection),
  { loading: SectionLoading },
);
const Accounts = dynamic(() => import('./sections/accounts'), { loading: SectionLoading });
const AccountSettings = dynamic(() => import('./sections/AccountSettings'), { loading: SectionLoading });
const AllCollectives = dynamic(() => import('./sections/collectives/AllCollectives'), { loading: SectionLoading });
const HostApplications = dynamic(() => import('./sections/collectives/HostApplications'), { loading: SectionLoading });
const HostedCollectives = dynamic(() => import('./sections/collectives/HostedCollectives'), {
  loading: SectionLoading,
});
const HostExpectedFunds = dynamic(() => import('./sections/contributions/HostExpectedFunds'), {
  loading: SectionLoading,
});
const IncomingContributions = dynamic(() => import('./sections/contributions/IncomingContributions'), {
  loading: SectionLoading,
});
const IncompleteContributions = dynamic(() => import('./sections/contributions/IncompleteContributions'), {
  loading: SectionLoading,
});
const InternalTransfers = dynamic(() => import('./sections/contributions/InternalTransfers'), {
  loading: SectionLoading,
});
const OutgoingContributions = dynamic(() => import('./sections/contributions/OutgoingContributions'), {
  loading: SectionLoading,
});
const Contributors = dynamic(() => import('./sections/Contributors'), { loading: SectionLoading });
const ApprovePaymentRequests = dynamic(() => import('./sections/expenses/ApprovePaymentRequests'), {
  loading: SectionLoading,
});
const HostPaymentRequests = dynamic(() => import('./sections/expenses/HostPaymentRequests'), {
  loading: SectionLoading,
});
const IssuedPaymentRequests = dynamic(() => import('./sections/expenses/IssuedPaymentRequests'), {
  loading: SectionLoading,
});
const PaidDisbursements = dynamic(
  () => import('./sections/expenses/PaidDisbursements').then(m => m.PaidDisbursements),
  { loading: SectionLoading },
);
const PayDisbursements = dynamic(() => import('./sections/expenses/PayDisbursements'), { loading: SectionLoading });
const PaymentRequests = dynamic(() => import('./sections/expenses/PaymentRequests'), { loading: SectionLoading });
const ReceivedExpenses = dynamic(() => import('./sections/expenses/ReceivedExpenses'), { loading: SectionLoading });
const SubmittedExpenses = dynamic(() => import('./sections/expenses/SubmittedExpenses'), { loading: SectionLoading });
const Exports = dynamic(() => import('./sections/exports'), { loading: SectionLoading });
const ApproveGrantRequests = dynamic(
  () => import('./sections/funds-and-grants/ApproveGrantRequests').then(m => m.ApproveGrantRequests),
  { loading: SectionLoading },
);
const Grants = dynamic(() => import('./sections/funds-and-grants/Grants').then(m => m.Grants), {
  loading: SectionLoading,
});
const HostedFunds = dynamic(() => import('./sections/funds-and-grants/HostedFunds').then(m => m.HostedFunds), {
  loading: SectionLoading,
});
const HostedGrants = dynamic(() => import('./sections/funds-and-grants/HostedGrants').then(m => m.HostedGrants), {
  loading: SectionLoading,
});
const SubmittedGrants = dynamic(
  () => import('./sections/funds-and-grants/SubmittedGrants').then(m => m.SubmittedGrants),
  { loading: SectionLoading },
);
const HostDashboardAgreements = dynamic(() => import('./sections/HostDashboardAgreements'), {
  loading: SectionLoading,
});
const HostVirtualCardRequests = dynamic(() => import('./sections/HostVirtualCardRequests'), {
  loading: SectionLoading,
});
const HostVirtualCards = dynamic(() => import('./sections/HostVirtualCards'), { loading: SectionLoading });
const InvoicesReceipts = dynamic(() => import('./sections/invoices-receipts/InvoicesReceipts'), {
  loading: SectionLoading,
});
const HostDashboardTaxForms = dynamic(() => import('./sections/legal-documents/HostDashboardTaxForms'), {
  loading: SectionLoading,
});
const NotificationsSettings = dynamic(() => import('./sections/NotificationsSettings'), { loading: SectionLoading });
const Overview = dynamic(() => import('./sections/overview/Overview'), { loading: SectionLoading });
const PeopleRouter = dynamic(() => import('./sections/People'), { loading: SectionLoading });
const DashboardPlatformSubscription = dynamic(
  () =>
    import('./sections/platform-subscription/DashboardPlatformSubscription').then(m => m.DashboardPlatformSubscription),
  { loading: SectionLoading },
);
const Reports = dynamic(() => import('./sections/reports/Reports'), { loading: SectionLoading });
// Takes no props, so `dynamic` can't infer them
const Search = dynamic<DashboardComponentProps>(() => import('./sections/search/Search'), { loading: SectionLoading });
const LegacyPlatformSubscribers = dynamic(() => import('./sections/subscriptions/LegacyPlatformSubscribers'), {
  loading: SectionLoading,
});
const PlatformSubscribers = dynamic(() => import('./sections/subscriptions/PlatformSubscribers'), {
  loading: SectionLoading,
});
const TaxInformationSettingsSection = dynamic(
  () => import('./sections/tax-information').then(m => m.TaxInformationSettingsSection),
  { loading: SectionLoading },
);
const Team = dynamic(() => import('./sections/Team'), { loading: SectionLoading });
const AccountTransactions = dynamic(() => import('./sections/transactions/AccountTransactions'), {
  loading: SectionLoading,
});
const AllTransactions = dynamic(() => import('./sections/transactions/AllTransactions'), { loading: SectionLoading });
const HostTransactions = dynamic(() => import('./sections/transactions/HostTransactions'), { loading: SectionLoading });
const CSVTransactionsImports = dynamic(
  () => import('./sections/transactions-imports/CSVTransactionsImports').then(m => m.CSVTransactionsImports),
  { loading: SectionLoading },
);
const OffPlatformConnections = dynamic(
  () => import('./sections/transactions-imports/OffPlatformConnections').then(m => m.OffPlatformConnections),
  { loading: SectionLoading },
);
const OffPlatformTransactions = dynamic(
  () => import('./sections/transactions-imports/OffPlatformTransactions').then(m => m.OffPlatformTransactions),
  { loading: SectionLoading },
);
const Updates = dynamic(() => import('./sections/updates'), { loading: SectionLoading });
const Vendors = dynamic(() => import('./sections/Vendors'), { loading: SectionLoading });
const VirtualCards = dynamic(() => import('./sections/virtual-cards/VirtualCards'), { loading: SectionLoading });

/**
 * Props passed to dashboard section components. Kept explicit so JSX checking
 * does not depend on inferring a union of dozens of component types (where an
 * extra prop like `subpath` fails against the inferred intersection).
 * `account` is optional like in `DashboardSectionProps`: `dynamic()` types its result as
 * `ComponentType`, which includes class components whose props must match.
 */
type DashboardComponentProps = {
  accountSlug: string;
  account?: any;
  subpath?: string[];
  isDashboard?: boolean;
};

const DASHBOARD_COMPONENTS: Record<string, React.ComponentType<DashboardComponentProps>> = {
  [SECTIONS.HOSTED_COLLECTIVES]: HostedCollectives,
  [SECTIONS.CHART_OF_ACCOUNTS]: HostAdminAccountingSection,
  [SECTIONS.OFF_PLATFORM_CONNECTIONS]: OffPlatformConnections,
  [SECTIONS.OFF_PLATFORM_TRANSACTIONS]: OffPlatformTransactions,
  [SECTIONS.LEDGER_CSV_IMPORTS]: CSVTransactionsImports,
  [SECTIONS.HOST_EXPENSES]: PayDisbursements,
  [SECTIONS.PAY_DISBURSEMENTS]: PayDisbursements,
  [SECTIONS.PAID_DISBURSEMENTS]: PaidDisbursements,
  [SECTIONS.APPROVE_PAYMENT_REQUESTS]: ApprovePaymentRequests,
  [SECTIONS.HOST_PAYMENT_REQUESTS]: HostPaymentRequests,
  [SECTIONS.HOST_AGREEMENTS]: HostDashboardAgreements,
  [SECTIONS.HOST_TAX_FORMS]: HostDashboardTaxForms,
  [SECTIONS.HOST_APPLICATIONS]: HostApplications,
  [SECTIONS.REPORTS]: Reports,
  [SECTIONS.HOST_VIRTUAL_CARDS]: HostVirtualCards,
  [SECTIONS.HOST_VIRTUAL_CARD_REQUESTS]: HostVirtualCardRequests,
  [SECTIONS.OVERVIEW]: Overview,
  [SECTIONS.EXPENSES]: ReceivedExpenses,
  [SECTIONS.PAYMENT_REQUESTS]: PaymentRequests,
  [SECTIONS.SUBMITTED_EXPENSES]: SubmittedExpenses,
  [SECTIONS.ISSUED_PAYMENT_REQUESTS]: IssuedPaymentRequests,
  [SECTIONS.HOSTED_FUNDS]: HostedFunds,
  [SECTIONS.HOSTED_GRANTS]: HostedGrants,
  [SECTIONS.GRANTS]: Grants,
  [SECTIONS.APPROVE_GRANT_REQUESTS]: ApproveGrantRequests,
  [SECTIONS.SUBMITTED_GRANTS]: SubmittedGrants,
  [SECTIONS.CONTRIBUTORS]: Contributors,
  [SECTIONS.PEOPLE]: PeopleRouter,
  [SECTIONS.KYC]: KYCRequests,
  [SECTIONS.INCOMING_CONTRIBUTIONS]: IncomingContributions,
  [SECTIONS.OUTGOING_CONTRIBUTIONS]: OutgoingContributions,
  [SECTIONS.INTERNAL_TRANSFERS]: InternalTransfers,
  [SECTIONS.HOST_EXPECTED_FUNDS]: HostExpectedFunds,
  [SECTIONS.INCOMPLETE_CONTRIBUTIONS]: IncompleteContributions,
  [SECTIONS.TRANSACTIONS]: AccountTransactions,
  [SECTIONS.HOST_TRANSACTIONS]: HostTransactions,
  [SECTIONS.UPDATES]: Updates,
  [SECTIONS.VIRTUAL_CARDS]: VirtualCards,
  [SECTIONS.TEAM]: Team,
  [SECTIONS.VENDORS]: Vendors,
  [SECTIONS.ACCOUNTS]: Accounts,
  [SECTIONS.SEARCH]: Search,
};

const LEGACY_SETTINGS_COMPONENTS = {
  [LEGACY_SETTINGS_SECTIONS.EXPORTS]: Exports,
};

const SETTINGS_COMPONENTS = {
  [SETTINGS_SECTIONS.INVOICES_RECEIPTS]: InvoicesReceipts,
  [SETTINGS_SECTIONS.NOTIFICATIONS]: NotificationsSettings,
  [SETTINGS_SECTIONS.TAX_INFORMATION]: TaxInformationSettingsSection,
  [SECTIONS.PLATFORM_SUBSCRIPTION]: DashboardPlatformSubscription,
};

const ROOT_COMPONENTS = {
  [SECTIONS.HOST_TRANSACTIONS]: AllTransactions,
  [ALL_SECTIONS.ACTIVITY_LOG]: RootActivityLog,
  [ROOT_SECTIONS.ALL_COLLECTIVES]: AllCollectives,
  [ROOT_SECTIONS.BAN_ACCOUNTS]: BanAccount,
  [ROOT_SECTIONS.ANONYMIZE_ACCOUNT]: AnonymizeAccount,
  [ROOT_SECTIONS.SEARCH_AND_BAN]: BanAccountsWithSearch,
  [ROOT_SECTIONS.MOVE_AUTHORED_CONTRIBUTIONS]: MoveAuthoredContributions,
  [ROOT_SECTIONS.MOVE_RECEIVED_CONTRIBUTIONS]: MoveReceivedContributions,
  [ROOT_SECTIONS.MOVE_EXPENSES]: MoveExpenses,
  [ROOT_SECTIONS.CLEAR_CACHE]: ClearCacheForAccountForm,
  [ROOT_SECTIONS.CONNECT_ACCOUNTS]: ConnectAccountsForm,
  [ROOT_SECTIONS.MERGE_ACCOUNTS]: MergeAccountsForm,
  [ROOT_SECTIONS.UNHOST_ACCOUNTS]: UnhostAccountForm,
  [ROOT_SECTIONS.ACCOUNT_SETTINGS]: AccountSettingsForm,
  [ROOT_SECTIONS.ACCOUNT_TYPE]: AccountType,
  [ROOT_SECTIONS.RECURRING_CONTRIBUTIONS]: RecurringContributions,
  [ROOT_SECTIONS.LEGACY_SUBSCRIBERS]: LegacyPlatformSubscribers,
  [ROOT_SECTIONS.SUBSCRIBERS]: PlatformSubscribers,
};

interface DashboardSectionProps {
  isLoading?: boolean;
  section?: string | null;
  subpath?: string[];
  /** The account. Can be null if isLoading is true */
  account?: DashboardQuery['account'];
}

const DashboardSection = ({ account, isLoading, section, subpath }: DashboardSectionProps) => {
  const { LoggedInUser } = useLoggedInUser();
  const { activeSlug } = useContext(DashboardContext);

  const { formatMessage } = useIntl();

  if (isLoading) {
    return <SectionLoading />;
  }

  // An undefined section matches none of the maps below and ends on NotFound.
  // Error boundaries are keyed by section so that an error (e.g. a section chunk that failed to load)
  // doesn't stick when navigating to another section.
  const sectionKey = section as string;

  const RootComponent = ROOT_COMPONENTS[sectionKey];
  if (RootComponent && LoggedInUser!.isRoot && activeSlug === ROOT_PROFILE_KEY) {
    return (
      <div className="w-full">
        <DashboardErrorBoundary key={sectionKey}>
          <RootComponent subpath={subpath} isDashboard />
        </DashboardErrorBoundary>
      </div>
    );
  }

  const DashboardComponent = DASHBOARD_COMPONENTS[sectionKey];
  if (DashboardComponent) {
    return (
      <div className="h-full w-full">
        <DashboardErrorBoundary key={sectionKey}>
          <DashboardComponent accountSlug={account!.slug} account={account} subpath={subpath} isDashboard />
        </DashboardErrorBoundary>
      </div>
    );
  }

  // Legacy settings component (new sections without AccountSettings)
  const LegacySettingsComponent = LEGACY_SETTINGS_COMPONENTS[sectionKey];
  if (LegacySettingsComponent) {
    return (
      <div className="w-full">
        <DashboardErrorBoundary key={sectionKey}>
          <LegacySettingsComponent accountSlug={account!.slug} account={account} subpath={subpath} />
        </DashboardErrorBoundary>
      </div>
    );
  }

  // Settings component
  const SettingsComponent = SETTINGS_COMPONENTS[sectionKey];
  if (SettingsComponent) {
    return (
      <div className="mx-auto w-full max-w-(--breakpoint-md)">
        <DashboardErrorBoundary key={sectionKey}>
          <SettingsComponent account={account!} accountSlug={account!.slug} subpath={subpath} />
        </DashboardErrorBoundary>
      </div>
    );
  }

  if (values(LEGACY_SECTIONS).includes(sectionKey)) {
    return (
      <div className="w-full">
        {SECTION_LABELS[sectionKey as keyof typeof SECTION_LABELS] && (
          <DashboardHeader
            className="mb-2"
            title={formatMessage(SECTION_LABELS[sectionKey as keyof typeof SECTION_LABELS])}
          />
        )}

        <DashboardErrorBoundary key={sectionKey}>
          <AccountSettings account={account} section={section} />
        </DashboardErrorBoundary>
      </div>
    );
  }

  if (values(LEGACY_SETTINGS_SECTIONS).includes(sectionKey)) {
    return (
      <div className="mx-auto w-full max-w-(--breakpoint-md)">
        {SECTION_LABELS[sectionKey as keyof typeof SECTION_LABELS] && (
          <DashboardHeader
            className="mb-2"
            title={formatMessage(SECTION_LABELS[sectionKey as keyof typeof SECTION_LABELS])}
          />
        )}
        <DashboardErrorBoundary key={sectionKey}>
          <AccountSettings account={account} section={section} />
        </DashboardErrorBoundary>
      </div>
    );
  }

  return (
    <Container display="flex" justifyContent="center" alignItems="center">
      <NotFound />
    </Container>
  );
};

export default DashboardSection;
