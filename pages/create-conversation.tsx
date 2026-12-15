import React from 'react';
import type { DataValue } from '@apollo/client/react/hoc';
import { graphql } from '@apollo/client/react/hoc';
import type { NextPageContext } from 'next';
import { withRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import hasFeature, { FEATURES } from '../lib/allowed-features';
import { getCollectivePageMetadata, isHiddenAccount } from '../lib/collective';
import { generateNotFoundError } from '../lib/errors';
import { gql } from '../lib/graphql/helpers';
import type {
  CreateConversationPageQuery,
  CreateConversationPageQueryVariables,
} from '../lib/graphql/types/v2/graphql';
import type LoggedInUser from '../lib/LoggedInUser';

import CollectiveNavbar from '../components/collective-navbar';
import { NAVBAR_CATEGORIES } from '../components/collective-navbar/constants';
import { collectiveNavbarFieldsFragment } from '../components/collective-page/graphql/fragments';
import CollectiveThemeProvider from '../components/CollectiveThemeProvider';
import Container from '../components/Container';
import ContainerOverlay from '../components/ContainerOverlay';
import CreateConversationForm from '../components/conversations/CreateConversationForm';
import ErrorPage from '../components/ErrorPage';
import { Box } from '../components/Grid';
import Link from '../components/Link';
import Loading from '../components/Loading';
import Page from '../components/Page';
import PageFeatureNotSupported from '../components/PageFeatureNotSupported';
import SignInOrJoinFree, { SignInOverlayBackground } from '../components/SignInOrJoinFree';
import StyledLink from '../components/StyledLink';
import { withUser } from '../components/UserProvider';

/**
 * The main page to display collectives. Wrap route parameters and GraphQL query
 * to render `components/collective-page` with everything needed.
 */
type CreateConversationPageProps = {
  collectiveSlug: string;
  LoggedInUser?: LoggedInUser | null;
  loadingLoggedInUser?: boolean;
  router: import('next/router').NextRouter;
  data: DataValue<CreateConversationPageQuery, CreateConversationPageQueryVariables>;
};

class CreateConversationPage extends React.Component<CreateConversationPageProps> {
  static getInitialProps({ query: { collectiveSlug, tag } }: NextPageContext) {
    return { collectiveSlug, tag };
  }

  getPageMetaData(collective: CreateConversationPageProps['data']['account']) {
    const baseMetadata = getCollectivePageMetadata(collective);
    if (collective) {
      return { ...baseMetadata, title: `${collective.name} - New conversation` };
    } else {
      return { ...baseMetadata, title: `New conversation` };
    }
  }

  onCreateSuccess = async (conversation: { id: string; slug: string }) => {
    const { collectiveSlug } = this.props;
    await this.props.router.push(`/${collectiveSlug}/conversations/${conversation.slug}-${conversation.id}`);
  };

  getSuggestedTags(collective: CreateConversationPageProps['data']['account']) {
    const tagsStats = (collective && collective.conversationsTags) || null;
    return tagsStats && tagsStats.map(stat => stat!.tag);
  }

  render() {
    const { collectiveSlug, data, LoggedInUser, loadingLoggedInUser, router } = this.props;

    if (!data.loading) {
      if (data.error) {
        return <ErrorPage data={data} />;
      } else if (!data.account || isHiddenAccount(data.account)) {
        return <ErrorPage error={generateNotFoundError(collectiveSlug)} log={false} />;
      } else if (!hasFeature(data.account, FEATURES.CONVERSATIONS)) {
        return <PageFeatureNotSupported />;
      }
    }

    const collective = data.account;
    return (
      <Page collective={collective} {...this.getPageMetaData(collective)}>
        {data.loading ? (
          <Container borderTop="1px solid #E8E9EB">
            <Loading />
          </Container>
        ) : (
          <CollectiveThemeProvider collective={collective}>
            <Container borderTop="1px solid #E8E9EB">
              <CollectiveNavbar collective={collective} selectedCategory={NAVBAR_CATEGORIES.CONNECT} />
              <Container position="relative">
                {!loadingLoggedInUser && !LoggedInUser && (
                  <ContainerOverlay>
                    <SignInOverlayBackground>
                      <SignInOrJoinFree
                        showOCLogo={false}
                        showSubHeading={false}
                        hideFooter
                        routes={{ join: `/create-account?next=${encodeURIComponent(router.asPath)}` }}
                      />
                    </SignInOverlayBackground>
                  </ContainerOverlay>
                )}
                <Box maxWidth={1160} m="0 auto" px={[2, 3, 4]} py={[4, 5]}>
                  <StyledLink as={Link} color="black.600" href={`/${collectiveSlug}/conversations`}>
                    &larr; <FormattedMessage id="Conversations.GoBack" defaultMessage="Back to conversations" />
                  </StyledLink>
                  <Box mt={4}>
                    <CreateConversationForm
                      // Not loading here, so the page returned an error earlier unless the account exists
                      collective={collective!}
                      LoggedInUser={LoggedInUser}
                      loading={loadingLoggedInUser}
                      onSuccess={this.onCreateSuccess}
                      suggestedTags={this.getSuggestedTags(collective)}
                    />
                  </Box>
                </Box>
              </Container>
            </Container>
          </CollectiveThemeProvider>
        )}
      </Page>
    );
  }
}

const createConversationPageQuery = gql`
  query CreateConversationPage($collectiveSlug: String!) {
    account(slug: $collectiveSlug, throwIfMissing: false) {
      id
      legacyId
      slug
      name
      type
      description
      settings
      imageUrl
      twitterHandle
      backgroundImageUrl
      isSuspended
      ... on AccountWithParent {
        parent {
          id
          imageUrl
          backgroundImageUrl
          twitterHandle
        }
      }
      conversationsTags {
        id
        tag
      }
      features {
        id
        ...NavbarFieldsV1
      }

      ... on AccountWithHost {
        isApproved
      }
    }
  }
  ${collectiveNavbarFieldsFragment}
`;

const addCreateConversationPageData = graphql<
  CreateConversationPageProps,
  CreateConversationPageQuery,
  CreateConversationPageQueryVariables,
  { data?: CreateConversationPageProps['data'] }
>(createConversationPageQuery);

// next.js export
// ts-unused-exports:disable-next-line
export default withUser(withRouter(addCreateConversationPageData(CreateConversationPage)));
