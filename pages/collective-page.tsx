import React, { useEffect } from 'react';
import type { InferGetServerSidePropsType } from 'next';
import { useRouter } from 'next/router';
import { useIntl } from 'react-intl';
import { createGlobalStyle } from 'styled-components';

import type { Context } from '../lib/apollo-client';
import {
  APOLLO_ERROR_PROP_NAME,
  APOLLO_QUERY_DATA_PROP_NAME,
  getSSRQueryHelpers,
  hasBlockingError,
} from '../lib/apollo-client';
import { getCollectivePageMetadata, isHiddenAccount } from '../lib/collective';
import type { GraphQLV1Collective } from '../lib/custom_typings/GraphQLV1';
import { generateNotFoundError } from '../lib/errors';
import type { AccountType, CollectivePageQuery, CollectivePageQueryVariables } from '../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';
import { addParentToURLIfMissing, getCollectivePageCanonicalURL, getWrongParentRedirect } from '../lib/url-helpers';
import { FEATURES, getFeatureStatus } from '@/lib/allowed-features';
import { getRequestIntl } from '@/lib/i18n/request';
import { getWhitelabelRedirection } from '@/lib/whitelabel';

import CollectivePageContent from '../components/collective-page';
import CollectiveNotificationBar from '../components/collective-page/CollectiveNotificationBar';
import CollectiveThemeProvider from '../components/CollectiveThemeProvider';
import ErrorPage from '../components/ErrorPage';
import Loading from '../components/Loading';
import Page from '../components/Page';
import { getCollectivePageCollective } from '@/components/collective-page/graphql/adapters';
import { preloadCollectivePageGraphqlQueries } from '@/components/collective-page/graphql/preload';
import { collectivePageQuery, getCollectivePageQueryVariables } from '@/components/collective-page/graphql/queries';
import GuestUserProfile from '@/components/GuestUserProfile';
import IncognitoUserCollective from '@/components/IncognitoUserCollective';
import OnboardingModal from '@/components/onboarding-modal/OnboardingModal';

import Custom404 from './404';

const GlobalStyles = createGlobalStyle`
  section {
    margin: 0;
  }
`;

const getVariablesFromContext = ({ query }: Context): CollectivePageQueryVariables =>
  getCollectivePageQueryVariables(query.slug as string);

const getPropsFromContext = (context: Context) => {
  // Route and query parameters given only once, so they are strings
  const { slug, status, step, mode, action } = context.query as {
    slug?: string;
    status?: string;
    step?: string;
    mode?: string;
    action?: string;
  };

  return { slug, status, step, mode, action };
};

type ContentProps = React.ComponentProps<typeof CollectivePageContent>;

// The adapted account has the shape of the GraphQL v1 collective that the components of the page read
type PageCollective = ContentProps['collective'] &
  React.ComponentProps<typeof CollectiveThemeProvider>['collective'] &
  Pick<
    ContentProps,
    | 'coreContributors'
    | 'financialContributors'
    | 'contributorsWithoutTier'
    | 'tiers'
    | 'events'
    | 'projects'
    | 'connectedCollectives'
    | 'stats'
  > & {
    slug: string;
    id: number;
    name: string;
    type: AccountType;
    isHost: boolean;
    isIncognito?: boolean;
    isGuest?: boolean;
    host?: ContentProps['host'] & { slug: string };
    parentCollective?: GraphQLV1Collective;
    settings?: { whitelabelDomain?: string };
  };

// The payer of an order of an event is null when it is a private account the user cannot see: the page leaves it out
const isIgnorableError = (error: { path?: ReadonlyArray<string | number>; extensions?: Record<string, unknown> }) =>
  Boolean(error.path?.includes('fromAccount')) && error.extensions?.code === 'Forbidden';

const collectivePageQueryHelper = getSSRQueryHelpers<
  CollectivePageQueryVariables,
  ReturnType<typeof getPropsFromContext>,
  CollectivePageQuery
>({
  query: collectivePageQuery,
  errorPolicy: 'all',
  isIgnorableError,
  getVariablesFromContext,
  getPropsFromContext,
  preload: (client, result) =>
    preloadCollectivePageGraphqlQueries(
      client,
      result?.account ? getCollectivePageCollective(result.account) : undefined,
    ),
});

// next.js export
// ts-unused-exports:disable-next-line
export const getServerSideProps = async (context: Context) => {
  const result = await collectivePageQueryHelper.getServerSideProps(context);
  // Without `getRedirectFromContext`, the helper always returns props
  const { props } = result as { props: Awaited<Extract<typeof result, { props: unknown }>['props']> };
  const error = props[APOLLO_ERROR_PROP_NAME];
  const data = props[APOLLO_QUERY_DATA_PROP_NAME];
  const account = data?.account;
  const notFound = !error && !account;

  if (notFound) {
    return {
      notFound: true,
    };
  }

  // Force 404 for accounts with a hidden or disabled public profile
  if (isHiddenAccount(account)) {
    return {
      notFound: true,
    };
  }

  // Redirect when the URL nests the account under the wrong parent (e.g. /opensource/projects/stf)
  // `action`, `mode` and `step` are route params on `/:slug/:action/:mode/:step`, but come from the query string on nested routes
  const routeParams = context.query.collectiveType ? ['slug'] : ['slug', 'action', 'mode', 'step'];
  const wrongParentRedirect = getWrongParentRedirect(context.query, account, '', routeParams);
  if (wrongParentRedirect) {
    return { redirect: wrongParentRedirect };
  }

  // Deals with whitelabel redirection from and to the platform
  const redirect = getWhitelabelRedirection(context, account ?? undefined);
  if (redirect) {
    context.res?.setHeader('Cache-Control', 'no-cache');
    return {
      redirect: {
        destination: redirect,
        permanent: false,
      },
    };
  }

  if (context.res && context.req) {
    const { locale } = getRequestIntl(context.req);
    if (locale === 'en') {
      context.res.setHeader('Cache-Control', 'public, s-maxage=300');
    }
  }

  return { props };
};

// next.js export
// ts-unused-exports:disable-next-line
export default function CollectivePage(props: InferGetServerSidePropsType<typeof getServerSideProps>) {
  const { status, step, mode, action, [APOLLO_ERROR_PROP_NAME]: ssrError } = props;
  const [showOnboardingModal, setShowOnboardingModal] = React.useState(mode === 'onboarding');
  const router = useRouter();
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const queryResult = collectivePageQueryHelper.useQuery(props);

  const data = queryResult.data;
  const loading = queryResult.loading && !data?.account;
  // `previousData` is on the query result, not on its data: this fallback never applies
  const account = data?.account || (data as typeof data & { previousData?: typeof data })?.previousData?.account;
  const collective = React.useMemo(
    () => (account ? (getCollectivePageCollective(account) as unknown as PageCollective) : undefined),
    [account],
  );

  useEffect(() => {
    addParentToURLIfMissing(router, collective);
  }, [router, collective]);

  if (ssrError) {
    return <ErrorPage data={ssrError} />;
  } else if (!loading) {
    if (!data || hasBlockingError(queryResult.error, isIgnorableError)) {
      return <ErrorPage data={data} />;
    } else if (!collective || isHiddenAccount(collective)) {
      return <ErrorPage error={generateNotFoundError()} log={false} />;
    } else if (collective.isIncognito) {
      return <IncognitoUserCollective collective={collective} />;
    } else if (collective.isGuest) {
      return <GuestUserProfile account={collective} />;
    }
  }

  // Don't allow /collective/apply
  if (action === 'apply' && collective && !collective.isHost) {
    return <Custom404 />;
  }

  return (
    <Page
      collective={collective}
      canonicalURL={getCollectivePageCanonicalURL(collective)}
      {...getCollectivePageMetadata(collective)}
      loading={loading}
      updatesRss={getFeatureStatus(collective, FEATURES.UPDATES) === 'ACTIVE'}
    >
      <GlobalStyles />
      {loading ? (
        <div className="py-16 sm:py-32">
          <Loading />
        </div>
      ) : (
        <React.Fragment>
          <CollectiveNotificationBar
            collective={collective}
            host={collective!.host}
            status={status}
            LoggedInUser={LoggedInUser}
            refetch={queryResult.refetch}
          />
          <CollectiveThemeProvider collective={collective}>
            {({ onPrimaryColorChange }) => (
              <CollectivePageContent
                collective={collective!}
                host={collective!.host}
                coreContributors={collective!.coreContributors}
                financialContributors={collective!.financialContributors}
                contributorsWithoutTier={collective!.contributorsWithoutTier}
                tiers={collective!.tiers}
                events={collective!.events}
                projects={collective!.projects}
                connectedCollectives={collective!.connectedCollectives}
                stats={collective!.stats}
                LoggedInUser={LoggedInUser}
                isAdmin={Boolean(LoggedInUser && LoggedInUser.isAdminOfCollective(collective))}
                isHostAdmin={Boolean(LoggedInUser && LoggedInUser.isHostAdmin(collective))}
                isRoot={Boolean(LoggedInUser && LoggedInUser.isRoot)}
                onPrimaryColorChange={onPrimaryColorChange}
                step={step}
                mode={mode}
                refetch={queryResult.refetch}
              />
            )}
          </CollectiveThemeProvider>
          {mode === 'onboarding' && LoggedInUser?.isAdminOfCollective(collective) && (
            <OnboardingModal
              showOnboardingModal={showOnboardingModal}
              setShowOnboardingModal={setShowOnboardingModal}
              step={step}
              mode={mode}
              collective={collective}
              LoggedInUser={LoggedInUser}
              intl={intl}
            />
          )}
        </React.Fragment>
      )}
    </Page>
  );
}
