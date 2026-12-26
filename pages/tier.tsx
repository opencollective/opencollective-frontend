import React from 'react';
import { get } from 'lodash-es';
import type { InferGetServerSidePropsType } from 'next';
import { useRouter } from 'next/router';

import { getSSRQueryHelpers } from '../lib/apollo-client';
import { getCollectivePageMetadata, isHiddenAccount } from '../lib/collective';
import { CollectiveType } from '../lib/constants/collectives';
import type { TierPageQuery, TierPageQueryVariables } from '../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../lib/hooks/useLoggedInUser';
import { addParentToURLIfMissing, getCollectivePageRoute, getWrongParentRedirect } from '../lib/url-helpers';
import { getWebsiteUrl } from '../lib/utils';

import CollectiveThemeProvider from '../components/CollectiveThemeProvider';
import ErrorPage from '../components/ErrorPage';
import Loading from '../components/Loading';
import Page from '../components/Page';
import TierPageContent from '../components/tier-page';
import { tierPageQuery } from '../components/tier-page/graphql/queries';

type TierPageProps = {
  collectiveSlug: string;
  tierId: number;
  tierSlug: string;
  parentCollectiveSlug: string | null;
  collectiveType: string | null;
  redirect: string | string[] | null;
};

type Contributor = NonNullable<NonNullable<NonNullable<TierPageQuery['tier']>['contributors']['nodes']>[number]>;

/** Adapts a contributor to the props of the contributor cards, which still use the field names of the API v1 */
const getCardContributor = ({ account, totalAmountContributed, ...contributor }: Contributor) => ({
  ...contributor,
  description: contributor.description ?? undefined,
  publicMessage: contributor.publicMessage ?? undefined,
  roles: contributor.roles?.filter(role => role !== null) ?? [],
  name: account?.name ?? '',
  type: account?.type ?? '',
  isIncognito: account?.isIncognito ?? false,
  // Incognito contributors are never linked to their profile
  collectiveSlug: account?.isIncognito ? '' : (account?.slug ?? ''),
  collectiveId: account?.isIncognito ? undefined : account?.legacyId,
  totalAmountDonated: totalAmountContributed.valueInCents ?? 0,
});

const getPageMetaData = (pageProps: TierPageProps, data: TierPageQuery | undefined) => {
  let canonicalURL;
  const tier = data?.tier;
  const collective = tier?.account;
  const baseMetadata = getCollectivePageMetadata();
  const { collectiveType, collectiveSlug, parentCollectiveSlug, tierId, tierSlug } = pageProps;

  if (collective) {
    canonicalURL = `${getWebsiteUrl()}${getCollectivePageRoute(collective)}/contribute/${tier.slug}-${tier.legacyId}`;
    return {
      ...baseMetadata,
      title: `${collective.name} - ${tier.name}`,
      description: tier.description || collective.description,
      twitterHandle: collective.twitterHandle || get(collective, 'parent.twitterHandle'),
      canonicalURL,
    };
  } else if (([CollectiveType.EVENT, CollectiveType.PROJECT] as (string | null)[]).includes(collectiveType)) {
    canonicalURL = `${getWebsiteUrl()}/${parentCollectiveSlug}/${collectiveType}/${collectiveSlug}/contribute/${tierSlug}-${tierId}`;
  } else {
    canonicalURL = `${getWebsiteUrl()}/${collectiveSlug}/contribute/${tierSlug}-${tierId}`;
  }

  return { ...baseMetadata, title: 'Tier', canonicalURL };
};

const tierPageQueryHelpers = getSSRQueryHelpers<TierPageQueryVariables, TierPageProps, TierPageQuery>({
  query: tierPageQuery,
  getVariablesFromContext: ({ query: { tierId } }) => ({ tierId: Number(tierId) }),
  getPropsFromContext: ({
    query: { parentCollectiveSlug, collectiveSlug, tierId, tierSlug, redirect, collectiveType },
  }) => ({
    // Required
    collectiveSlug: collectiveSlug as string,
    tierId: Number(tierId),
    tierSlug: tierSlug as string,
    // Optional must default to `null` (rather than undefined) for serialization
    parentCollectiveSlug: (parentCollectiveSlug as string) || null,
    collectiveType: (collectiveType as string) || null,
    redirect: redirect || null,
  }),
  getRedirectFromContext: ({ query }, data) =>
    getWrongParentRedirect(
      query,
      get(data, 'tier.account'),
      `/contribute/${query.tierSlug || 'tier'}-${query.tierId}`,
      ['verb', 'tierSlug', 'tierId'],
    ),
});

// next.js export
// ts-unused-exports:disable-next-line
export const getServerSideProps = tierPageQueryHelpers.getServerSideProps;

/**
 * The main page to display collectives. Wrap route parameters and GraphQL query
 * to render `components/collective-page` with everything needed.
 */
const TierPage = (pageProps: InferGetServerSidePropsType<typeof getServerSideProps>) => {
  const router = useRouter();
  const { LoggedInUser } = useLoggedInUser();
  const { collectiveSlug, tierId, tierSlug, redirect } = pageProps;
  const { data, error, loading } = tierPageQueryHelpers.useQuery(pageProps);
  const tier = data?.tier;
  const collective = tier?.account;
  const contributors = React.useMemo(
    () => tier?.contributors.nodes?.filter(contributor => contributor !== null).map(getCardContributor),
    [tier],
  );

  React.useEffect(() => {
    if (collective) {
      addParentToURLIfMissing(router, collective, `/contribute/${tierSlug}-${tierId}`);
    }
  }, [collective]);

  if (!loading) {
    if (error) {
      return <ErrorPage data={data} error={error} />;
    } else if (!tier || !collective || collectiveSlug !== collective.slug || isHiddenAccount(collective)) {
      return <ErrorPage data={data} error={{ type: 'NOT_FOUND' }} />;
    }
  }

  return (
    <Page collective={collective} {...getPageMetaData(pageProps, data)}>
      {loading ? (
        <div className="py-16 sm:py-32">
          <Loading />
        </div>
      ) : (
        <CollectiveThemeProvider collective={collective}>
          <TierPageContent
            LoggedInUser={LoggedInUser}
            collective={collective!}
            tier={tier!}
            contributors={contributors}
            contributorsStats={{
              all: tier!.contributors.totalCount || 0,
              users: tier!.individualContributors.totalCount || 0,
              organizations: tier!.organizationContributors.totalCount || 0,
            }}
            redirect={Array.isArray(redirect) ? redirect[0] : redirect}
          />
        </CollectiveThemeProvider>
      )}
    </Page>
  );
};

// next.js export
// ts-unused-exports:disable-next-line
export default TierPage;
