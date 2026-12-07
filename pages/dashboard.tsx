import React from 'react';
import { useQuery } from '@apollo/client';
import dayjs from 'dayjs';
import { ArrowRight } from 'lucide-react';
import { useRouter } from 'next/router';
import type { ParsedUrlQuery } from 'querystring';
import type { IntlShape, MessageValue } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import roles from '../lib/constants/roles';
import { useApplyDashboardTheme } from '../lib/hooks/useDashboardTheme';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';
import { require2FAForAdmins } from '../lib/policies';
import type { Context } from '@/lib/apollo-client';
import { CollectiveType } from '@/lib/constants/collectives';
import { canUseAsyncExports } from '@/lib/export-requests';
import type { DashboardQuery, DashboardQueryVariables } from '@/lib/graphql/types/v2/graphql';
import type LoggedInUser from '@/lib/LoggedInUser';
import { getDashboardMeRedirect, getDashboardRoute, getProfileCompletionRoute } from '@/lib/url-helpers';
import { getWhitelabelProps } from '@/lib/whitelabel';

import {
  ALL_SECTIONS,
  ROOT_PROFILE_ACCOUNT,
  ROOT_PROFILE_KEY,
  ROOT_SECTIONS,
  SECTIONS_ACCESSIBLE_TO_ACCOUNTANTS,
  SECTIONS_ACCESSIBLE_TO_COMMUNITY_MANAGERS,
} from '../components/dashboard/constants';
import { DashboardContext } from '../components/dashboard/DashboardContext';
import DashboardSection from '../components/dashboard/DashboardSection';
import { adminPanelQuery } from '../components/dashboard/queries';
import Link from '../components/Link';
import MessageBox from '../components/MessageBox';
import Footer from '../components/navigation/Footer';
import NotificationBar from '../components/NotificationBar';
import SignInOrJoinFree from '../components/SignInOrJoinFree';
import { TwoFactorAuthRequiredMessage } from '../components/TwoFactorAuthRequiredMessage';
import { useWorkspace } from '../components/WorkspaceProvider';
import { DashboardSidebar } from '@/components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '@/components/dashboard/DashboardTopbar';
import ErrorPage from '@/components/ErrorPage';
import Header from '@/components/Header';
import I18nFormatters, { getI18nLink } from '@/components/I18nFormatters';
import { SidebarInset, SidebarProvider } from '@/components/ui/Sidebar';

const messages = defineMessages<{
  readonly collectiveIsArchived: { readonly name: MessageValue };
  readonly collectiveIsArchivedDescription: { readonly type: MessageValue };
  readonly userIsArchived: Record<never, never>;
  readonly userIsArchivedDescription: Record<never, never>;
}>({
  collectiveIsArchived: {
    id: 'collective.isArchived',
    defaultMessage: '{name} has been archived.',
  },
  collectiveIsArchivedDescription: {
    id: 'collective.isArchived.edit.description',
    defaultMessage: 'This {type} has been archived and is no longer active.',
  },
  userIsArchived: {
    id: 'user.isArchived',
    defaultMessage: 'Account has been archived.',
  },
  userIsArchivedDescription: {
    id: 'user.isArchived.edit.description',
    defaultMessage: 'This account has been archived and is no longer active.',
  },
});

type DashboardPageAccount = NonNullable<DashboardQuery['account']> | typeof ROOT_PROFILE_ACCOUNT;

const getDefaultSectionForAccount = (
  account: DashboardPageAccount | null | undefined,
  loggedInUser: LoggedInUser | null,
) => {
  if (!account) {
    return null;
  } else if (account.type === 'ROOT') {
    return ROOT_SECTIONS.ALL_COLLECTIVES;
  } else if (loggedInUser?.isAccountantOnly(account) && 'hasHosting' in account && account.hasHosting) {
    return ALL_SECTIONS.PAY_DISBURSEMENTS;
  } else {
    return ALL_SECTIONS.OVERVIEW;
  }
};

const getNotification = (
  intl: IntlShape,
  account: DashboardPageAccount | null | undefined,
): React.ComponentProps<typeof NotificationBar> | undefined => {
  if (!account || account.type === 'ROOT') {
    return;
  }

  if ('platformSubscription' in account && account.platformSubscription?.isAccountOnHold) {
    return {
      type: 'error',
      title: <FormattedMessage defaultMessage="Some features are currently unavailable" id="QDq3UK" />,
      description: (
        <FormattedMessage
          defaultMessage="Your account has outstanding platform bills. Some features have been restricted until your balance is settled. Please review and pay from the <BillingLink>Platform Billing</BillingLink> section to restore full functionality, or <ContactLink>contact us</ContactLink> if you have any questions."
          id="VNMs7D"
          values={{
            BillingLink: getI18nLink({ as: Link, href: getDashboardRoute(account, 'platform-subscription') }),
            ContactLink: getI18nLink({ as: Link, href: '/contact' }),
          }}
        />
      ),
    };
  } else if (account?.isArchived) {
    // Never true for a v2 account (`INDIVIDUAL`): https://github.com/opencollective/opencollective/issues/9224
    if ((account.type as string) === 'USER') {
      return {
        type: 'warning',
        title: intl.formatMessage(messages.userIsArchived),
        description: intl.formatMessage(messages.userIsArchivedDescription),
      };
    } else {
      return {
        type: 'warning',
        title: intl.formatMessage(messages.collectiveIsArchived, { name: account.name }),
        description: intl.formatMessage(messages.collectiveIsArchivedDescription, {
          type: account.type.toLowerCase(),
        }),
      };
    }
  } else if (account?.type === CollectiveType.COLLECTIVE) {
    if (!('host' in account) || !account.host) {
      return {
        type: 'error',
        inline: true,
        title: (
          <React.Fragment>
            <FormattedMessage
              defaultMessage="You have not applied to any fiscal host. You can not raise funds without a fiscal host."
              id="Dashboard.NoHostNotification"
            />
            <Link
              href={`/${account.slug}/accept-financial-contributions/host`}
              className="ml-1 inline-flex items-center underline hover:no-underline"
            >
              <FormattedMessage defaultMessage="Find a Fiscal Host" id="join.findAFiscalHost" />
              <ArrowRight className="ml-1 inline h-4 w-4" />
            </Link>
          </React.Fragment>
        ),
      };
    }
    if ('hostApplication' in account && account.hostApplication?.status === 'PENDING') {
      return {
        type: 'info',
        inline: true,
        title: (
          <React.Fragment>
            <span className="font-normal">
              <FormattedMessage
                defaultMessage="You applied to be hosted by <strong>{hostName}</strong> on <strong>{applicationData, date, medium}</strong>. Your application is being reviewed."
                id="Dashboard.PendingHostApplicationNotification"
                values={{
                  ...I18nFormatters,
                  hostName: account?.host.name,
                  applicationData: new Date(account?.hostApplication.createdAt),
                }}
              />
            </span>
            <Link
              href={getDashboardRoute(account, `/host?hostApplicationId=${account.hostApplication.id}`)}
              className="ml-1 inline-flex items-center underline hover:no-underline"
            >
              <FormattedMessage
                defaultMessage="See Application"
                id="Dashboard.PendingHostApplicationNotificationLink"
              />
              <ArrowRight className="ml-1 inline h-4 w-4" />
            </Link>
          </React.Fragment>
        ),
      };
    }
  } else if (
    account?.isHost &&
    account?.settings?.automaticBillingMigration &&
    dayjs().diff(dayjs(account?.settings?.automaticBillingMigration), 'week') < 8
  ) {
    return {
      type: 'info',
      title: <FormattedMessage defaultMessage="New platform pricing" id="rLJm+c" />,
      description: (
        <FormattedMessage
          defaultMessage="Your account has been migrated to the <PricingLink>new pricing</PricingLink>. The <BillinkLink>Platform Billing</BillinkLink> section of your dashboard will let you review your current usage and update your plan. Contact our <ContactLink>support team</ContactLink> if you have any questions."
          id="automaticBillingMigrationDescription"
          values={{
            PricingLink: getI18nLink({ as: Link, href: '/pricing' }),
            BillinkLink: getI18nLink({ as: Link, href: getDashboardRoute(account, 'platform-subscription') }),
            ContactLink: getI18nLink({ as: Link, href: '/contact' }),
          }}
        />
      ),
    };
  }
};

/**
 * Get the People dashboard detail URL for an individual account within the context of a dashboard account
 * If the user is not an admin of the host account, return the public profile URL instead
 */
const getProfileUrl = (
  loggedInUser: LoggedInUser | null,
  contextAccount: DashboardPageAccount | null | undefined,
  account: { id?: string | number; slug?: string | null; type?: string | null; publicId?: string } | null | undefined,
) => {
  if (!contextAccount || contextAccount.type === 'ROOT') {
    return null;
  }
  const context =
    'host' in contextAccount && loggedInUser?.isAdminOfCollective(contextAccount.host)
      ? contextAccount.host
      : contextAccount.isHost
        ? contextAccount
        : null;

  if (context && (typeof account?.id === 'string' || (account?.publicId && typeof account.publicId === 'string'))) {
    if (account?.type === CollectiveType.INDIVIDUAL) {
      return getDashboardRoute({ slug: context.slug }, `people/${account?.publicId || account?.id}`);
    } else if ([CollectiveType.VENDOR, CollectiveType.ORGANIZATION].includes(account?.type as any)) {
      return getDashboardRoute({ slug: context.slug }, `vendors/${account?.publicId || account?.id}`);
    } else if (
      [CollectiveType.COLLECTIVE, CollectiveType.PROJECT, CollectiveType.EVENT].includes(account?.type as any)
    ) {
      return getDashboardRoute({ slug: context.slug }, `hosted-collectives/${account?.publicId || account?.id}`);
    } else if ([CollectiveType.FUND].includes(account?.type as any)) {
      return getDashboardRoute({ slug: context.slug }, `hosted-funds/${account?.publicId || account?.id}`);
    }
  }
  return null;
};

function getBlocker(
  LoggedInUser: LoggedInUser | null,
  account: DashboardPageAccount | null | undefined,
  section: string | null,
) {
  if (!LoggedInUser) {
    return <FormattedMessage id="mustBeLoggedIn" defaultMessage="You must be logged in to see this page" />;
  } else if (!account) {
    return <FormattedMessage defaultMessage="This account doesn't exist" id="3ABdi3" />;
  } else if ('isIncognito' in account && account.isIncognito) {
    return <FormattedMessage defaultMessage="You cannot edit this collective" id="ZonfjV" />;
  } else if (account.type === 'ROOT') {
    // Only root users are given the `ROOT` profile
    return;
  }

  // Check permissions
  const isAdmin = LoggedInUser.isAdminOfCollective(account);
  if (SECTIONS_ACCESSIBLE_TO_ACCOUNTANTS.includes(section!)) {
    // The Exports section follows the export-request permissions (host admins and host accountants
    // included): those users generate exports that deep-link to this page.
    const canAccessExports = section === ALL_SECTIONS.EXPORTS && canUseAsyncExports(LoggedInUser, account);
    if (!isAdmin && !LoggedInUser.isAccountantOnly(account) && !canAccessExports) {
      return (
        <FormattedMessage
          defaultMessage="You need to be logged in as an admin or accountant to view this page"
          id="9FWGOh"
        />
      );
    }
  } else if (SECTIONS_ACCESSIBLE_TO_COMMUNITY_MANAGERS.includes(section!)) {
    if (!isAdmin && !LoggedInUser.hasRole(roles.COMMUNITY_MANAGER, account)) {
      return (
        <FormattedMessage
          defaultMessage="You need to be logged in as an admin or a community manager to view this page"
          id="BduqMQ"
        />
      );
    }
  } else if (!isAdmin) {
    return <FormattedMessage defaultMessage="You need to be logged in as an admin" id="AQNF/n" />;
  }
}

function getSingleParam(queryParam: string | string[] | undefined): string | undefined {
  return Array.isArray(queryParam) ? queryParam[0] : queryParam;
}

function getAsArray(queryParam: string | string[] | undefined): (string | undefined)[] {
  return Array.isArray(queryParam) ? queryParam : [queryParam];
}

const parseQuery = (query: ParsedUrlQuery) => {
  return {
    slug: getSingleParam(query.slug),
    section: getSingleParam(query.section),
    subpath: getAsArray(query.subpath)?.filter((param): param is string => Boolean(param)),
  };
};

// ts-unused-exports:disable-next-line
export const getServerSideProps = async (context: Context) => {
  const whitelabel = getWhitelabelProps(context);
  // Dashboard should always be opened on the platform domain
  if (whitelabel.isWhitelabelDomain) {
    return {
      redirect: {
        destination: process.env.WEBSITE_URL + (whitelabel.path || '/dashboard'),
        permanent: false,
      },
    };
  }

  return { props: {} };
};

const DashboardPage = () => {
  const intl = useIntl();
  const router = useRouter();
  const { slug, section, subpath } = parseQuery(router.query);
  const { LoggedInUser, loadingLoggedInUser } = useLoggedInUser();
  const { workspace, setWorkspace } = useWorkspace();
  useApplyDashboardTheme();
  const isRootUser = LoggedInUser?.isRoot;
  const hasWorkspaceAccess =
    workspace.slug &&
    (workspace.slug === LoggedInUser?.collective.slug || LoggedInUser?.canSeeDashboard({ slug: workspace.slug }));
  const defaultSlug = hasWorkspaceAccess ? workspace.slug : LoggedInUser?.collective.slug;
  const activeSlug = slug || defaultSlug;
  const isRootProfile = activeSlug === ROOT_PROFILE_KEY;

  const { data, loading, error } = useQuery<DashboardQuery, DashboardQueryVariables>(adminPanelQuery, {
    // The query is skipped without a slug
    variables: { slug: activeSlug as string },
    skip: !activeSlug || !LoggedInUser || isRootProfile || activeSlug === 'me',
  });
  const account = isRootProfile && isRootUser ? ROOT_PROFILE_ACCOUNT : data?.account;
  const selectedSection = section || getDefaultSectionForAccount(account, LoggedInUser);

  // Keep track of last visited workspace account and sections
  React.useEffect(() => {
    if (activeSlug && activeSlug !== 'me') {
      if (LoggedInUser) {
        const membership = LoggedInUser.memberOf.find(val => val.collective.slug === activeSlug);
        setWorkspace({ slug: activeSlug, isHost: membership?.collective.isHost });
      }
    }
    // Redirect users that require profile completion
    if (router.route !== '/signup' && LoggedInUser?.requiresProfileCompletion) {
      router.replace(getProfileCompletionRoute(router.asPath));
    }
    // Redirect to activeSlug if no slug is provided
    else if (!slug && activeSlug && LoggedInUser && activeSlug !== LoggedInUser.collective.slug) {
      router.replace(`/dashboard/${activeSlug}`);
    }
    // If slug is `me` and there is a LoggedInUser, redirect to the user's dashboard, keeping the section, subpath
    // and query (emails link to `/dashboard/me/...` because a user's slug can change after they are sent)
    else if (slug === 'me' && LoggedInUser) {
      router.replace(getDashboardMeRedirect(router.asPath, LoggedInUser.collective.slug));
    }
  }, [activeSlug, LoggedInUser]);

  // Clear last visited workspace account if not admin
  React.useEffect(() => {
    if (account && !LoggedInUser.canSeeDashboard(account) && !(isRootProfile && isRootUser)) {
      setWorkspace({ slug: undefined });
    }
  }, [account]);

  const notification = getNotification(intl, account);
  const [expandedSection, setExpandedSection] = React.useState<string | null>(null);
  // `me` is not an account: wait for the redirect to the user's slug instead of reporting a missing account
  const isRedirectingFromMe = activeSlug === 'me' && Boolean(LoggedInUser);
  const isLoading = loading || loadingLoggedInUser || isRedirectingFromMe;
  const blocker = !isLoading && getBlocker(LoggedInUser, account, selectedSection);
  const titleBase = intl.formatMessage({ id: 'Dashboard', defaultMessage: 'Dashboard' });
  const accountIdentifier = account && (account.name || `@${account.slug}`);

  if (!loading && !account && error) {
    return <ErrorPage error={error} />;
  }

  return (
    <DashboardContext.Provider
      value={{
        selectedSection,
        subpath: subpath || [],
        expandedSection,
        setExpandedSection,
        account,
        activeSlug,
        defaultSlug,
        setDefaultSlug: slug => setWorkspace({ slug }),
        getProfileUrl: targetAccount => getProfileUrl(LoggedInUser, account, targetAccount),
      }}
    >
      <Header
        title={[accountIdentifier, titleBase].filter(Boolean).join(' - ')}
        noRobots
        collective={account}
        withTopBar={Boolean(blocker)}
        showMenuItems={false}
      />
      {blocker ? (
        <div className="my-32 flex flex-col items-center">
          <MessageBox type="warning" mb={4} maxWidth={400} withIcon>
            <p>{blocker}</p>
            {LoggedInUser && (
              <Link className="mt-2 block" href={`/dashboard/${LoggedInUser.collective.slug}`}>
                <FormattedMessage defaultMessage="Go to your Dashboard" id="cLaG6g" />
              </Link>
            )}
          </MessageBox>
          {!LoggedInUser && <SignInOrJoinFree defaultForm="signin" disableSignup />}
        </div>
      ) : (
        <SidebarProvider>
          <DashboardSidebar isLoading={isLoading} />
          <SidebarInset className="min-w-0">
            <DashboardTopbar />
            {Boolean(notification) && <NotificationBar {...notification!} />}
            <div className="flex-1 px-3 md:px-6">
              <div
                className="flex min-h-[600px] flex-1 flex-col justify-center gap-6 pt-6 pb-12 md:flex-row lg:gap-12 lg:pt-8"
                data-cy="admin-panel-container"
              >
                {LoggedInUser &&
                account?.type !== 'ROOT' &&
                // The helper asks for more policy fields than the one it reads
                require2FAForAdmins(account as Parameters<typeof require2FAForAdmins>[0]) &&
                !LoggedInUser.hasTwoFactorAuth &&
                selectedSection !== 'user-security' ? (
                  <TwoFactorAuthRequiredMessage className="lg:mt-16" />
                ) : (
                  <div className="max-w-(--breakpoint-xl) min-w-0 flex-1">
                    <DashboardSection
                      section={selectedSection}
                      isLoading={isLoading}
                      // The `ROOT` profile is passed here too, sections only read its slug
                      account={account as DashboardQuery['account']}
                      subpath={subpath}
                    />
                  </div>
                )}
              </div>
            </div>
            <Footer isDashboard />
          </SidebarInset>
        </SidebarProvider>
      )}
    </DashboardContext.Provider>
  );
};

// next.js export
// ts-unused-exports:disable-next-line
export default DashboardPage;
