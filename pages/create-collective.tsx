import React from 'react';
import { useQuery } from '@apollo/client';
import { useRouter } from 'next/router';

import { generateNotFoundError } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type { CreateCollectiveHostQuery, CreateCollectiveHostQueryVariables } from '../lib/graphql/types/v2/graphql';
import type { UserContextProps } from '../lib/hooks/useLoggedInUser';
import { isHiddenAccount } from '@/lib/collective';

import CreateCollective from '../components/create-collective';
import ErrorPage from '../components/ErrorPage';
import Page from '../components/Page';
import { withUser } from '../components/UserProvider';

const createCollectiveHostQuery = gql`
  query CreateCollectiveHost($slug: String!) {
    host(slug: $slug) {
      id
      legacyId
      type
      slug
      name
      createdAt
      currency
      hostFeePercent
      platformContributionAvailable
      isOpenToApplications
      isSuspended
      termsUrl
      features {
        id
        PUBLIC_PROFILE
      }
      policies {
        id
        COLLECTIVE_MINIMUM_ADMINS {
          numberOfAdmins
        }
      }
    }
  }
`;

const CreateCollectivePage = ({ loadingLoggedInUser, LoggedInUser }: UserContextProps) => {
  const router = useRouter();
  const slug = router.query.hostCollectiveSlug || (router.query.category === 'opensource' ? 'opensource' : undefined);
  const skipQuery = !LoggedInUser || !slug;
  const { loading, error, data } = useQuery<CreateCollectiveHostQuery, CreateCollectiveHostQueryVariables>(
    createCollectiveHostQuery,
    {
      skip: skipQuery,
      // A single string; the query is skipped without it
      variables: { slug: slug as string },
    },
  );

  if (loading || loadingLoggedInUser) {
    return <ErrorPage loading={true} />;
  } else if (!skipQuery && (!data || !data.host || isHiddenAccount(data.host))) {
    return <ErrorPage error={generateNotFoundError()} data={{ error }} log={false} />;
  }

  return (
    <Page showFooter={Boolean(LoggedInUser)} showMenuItems={false}>
      <CreateCollective host={data && data.host} />
    </Page>
  );
};

CreateCollectivePage.getInitialProps = () => {
  return {
    scripts: { googleMaps: true }, // To enable location autocomplete
  };
};

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(CreateCollectivePage);
