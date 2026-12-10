import React from 'react';
import { useQuery } from '@apollo/client';
import { useRouter } from 'next/router';

import { generateNotFoundError } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type {
  CreateProjectPageParentAccountQuery,
  CreateProjectPageParentAccountQueryVariables,
} from '../lib/graphql/types/v2/graphql';
import type { UserContextProps } from '../lib/hooks/useLoggedInUser';

import CreateProject from '../components/create-project';
import ErrorPage from '../components/ErrorPage';
import Page from '../components/Page';
import { withUser } from '../components/UserProvider';

const createProjectPageParentAccountQuery = gql`
  query CreateProjectPageParentAccount($slug: String!) {
    account(slug: $slug) {
      id
      type
      slug
      name
      currency
      isFrozen
      ... on AccountWithHost {
        host {
          id
          slug
          name
          features {
            id
            CONTACT_FORM
          }
        }
      }
    }
  }
`;

const CreateProjectPage = ({ loadingLoggedInUser, LoggedInUser }: UserContextProps) => {
  const router = useRouter();
  const slug = [router.query.parentCollectiveSlug].flat()[0];
  const skipQuery = !LoggedInUser;
  const { loading, error, data } = useQuery<
    CreateProjectPageParentAccountQuery,
    CreateProjectPageParentAccountQueryVariables
  >(createProjectPageParentAccountQuery, {
    skip: skipQuery,
    variables: { slug: slug! }, // The route always has a parent slug
  });

  if (loading || loadingLoggedInUser) {
    return <ErrorPage loading={true} />;
  }

  if (!skipQuery && (!data || !data.account)) {
    return <ErrorPage error={generateNotFoundError(slug)} data={{ error }} log={false} />;
  }

  return (
    <Page showMenuItems={false}>
      <CreateProject parent={data && data.account} />
    </Page>
  );
};

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(CreateProjectPage);
