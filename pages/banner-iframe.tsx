import React from 'react';
import { Query } from '@apollo/client/react/components';
import type { DataValue } from '@apollo/client/react/hoc';
import { graphql } from '@apollo/client/react/hoc';
import { partition } from 'lodash-es';
import type { NextPageContext } from 'next';
import Head from 'next/head';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { CollectiveType } from '../lib/constants/collectives';
import { gql } from '../lib/graphql/helpers';
import type {
  BannerIframeQuery,
  BannerIframeQueryVariables,
  BannerTopContributorsQuery,
  BannerTopContributorsQueryVariables,
} from '../lib/graphql/types/v2/graphql';
import { getRequestIntl } from '../lib/i18n/request';
import { parseToBoolean } from '../lib/utils';

import TopContributors from '../components/collective-page/TopContributors';
import { Box, Flex } from '../components/Grid';
import Loading from '../components/Loading';
import MembersWithData from '../components/MembersWithData';
import MessageBoxGraphqlError from '../components/MessageBoxGraphqlError';
import StyledLink from '../components/StyledLink';
import { H3 } from '../components/Text';

const topContributorsQuery = gql`
  query BannerTopContributors($collectiveSlug: String!) {
    account(slug: $collectiveSlug, throwIfMissing: false) {
      id
      currency
      slug
      ... on AccountWithContributions {
        contributors(limit: 150) {
          totalCount
          nodes {
            id
            name
            roles
            isAdmin
            isCore
            isBacker
            since
            image
            description
            collectiveSlug
            totalAmountDonated
            type
            publicMessage
            isIncognito
          }
        }
      }
    }
  }
`;

const bannerIframeQuery = gql`
  query BannerIframe($collectiveSlug: String!) {
    account(slug: $collectiveSlug, throwIfMissing: false) {
      id
      name
      slug
      currency
      individualBackers: members(role: [BACKER], accountType: [INDIVIDUAL], limit: 0) {
        totalCount
      }
      organizationBackers: members(role: [BACKER], accountType: [ORGANIZATION, COLLECTIVE], limit: 0) {
        totalCount
      }
    }
  }
`;

const ContributeButton = styled.div`
  width: 338px;
  height: 50px;
  overflow: hidden;
  margin: 0;
  padding: 0;
  background-repeat: no-repeat;
  float: left;
  border: none;
  background-color: transparent;
  cursor: pointer;
  background-image: url(/static/images/buttons/contribute-button-blue.svg);

  &:hover {
    background-position: 0 -50px;
  }
  &:active {
    background-position: 0 -100px;
  }
  &:focus {
    outline: 0;
  }
`;

const IFrameContainer = styled.div<{ linkColor?: unknown; a?: { color?: string } }>`
  display: block;
  height: 100%;
  overflow: hidden;

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 400;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-Regular.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-Regular.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 400;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-Italic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-Italic.woff') format('woff');
  }

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 500;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-Medium.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-Medium.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 500;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-MediumItalic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-MediumItalic.woff') format('woff');
  }

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 600;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-SemiBold.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-SemiBold.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 600;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-SemiBoldItalic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-SemiBoldItalic.woff') format('woff');
  }

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 700;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-Bold.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-Bold.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 700;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-BoldItalic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-BoldItalic.woff') format('woff');
  }

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 800;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-ExtraBold.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-ExtraBold.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 800;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-ExtraBoldItalic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-ExtraBoldItalic.woff') format('woff');
  }

  @font-face {
    font-family: 'Inter';
    font-style: normal;
    font-weight: 900;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-Black.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-Black.woff') format('woff');
  }
  @font-face {
    font-family: 'Inter';
    font-style: italic;
    font-weight: 900;
    font-display: swap;
    src: url('/static/fonts/inter/Inter-BlackItalic.woff2') format('woff2'),
      url('/static/fonts/inter/Inter-BlackItalic.woff') format('woff');
  }

  a {
    text-decoration: none;
    color: ${props => (props.a && props.a.color) || '#46b0ed'}
    cursor: pointer;
    font-size: 14px;
  }

  .actions {
    text-align: center;
  }

  h2 {
    font-size: 16px;
    margin-bottom: 0;
    font-weight: 300;
    text-align: center;
  }

  ul {
    list-style: none;
    padding: 0;
  }
`;

type BannerIframeProps = {
  collectiveSlug?: string;
  id?: string;
  style?: string;
  data?: DataValue<BannerIframeQuery, BannerIframeQueryVariables>;
  useNewFormat?: boolean;
};

class BannerIframe extends React.Component<BannerIframeProps> {
  static getInitialProps({ query: { collectiveSlug, id, style, useNewFormat }, req, res }: NextPageContext) {
    // Allow to be embedded as Iframe everywhere
    if (res) {
      const { locale } = getRequestIntl(req);
      res.removeHeader('X-Frame-Options');
      if (locale === 'en') {
        res.setHeader('Cache-Control', 'public, s-maxage=7200');
      }
    }

    return { collectiveSlug, id, style, useNewFormat: parseToBoolean(useNewFormat as string) };
  }

  componentDidMount() {
    this.onSizeUpdate();
    window.addEventListener('resize', this.onSizeUpdate);
    this.updateSizeInterval = setInterval(this.onSizeUpdate, 1000);
  }

  componentDidUpdate() {
    this.onSizeUpdate();
  }

  componentWillUnmount() {
    window.removeEventListener('resize', this.onSizeUpdate);
    clearInterval(this.updateSizeInterval);
  }

  node!: HTMLDivElement | null;
  updateSizeInterval!: ReturnType<typeof setInterval>;

  onSizeUpdate = () => {
    // Wait for the render to be completed by the browser
    if (typeof window !== 'undefined') {
      window.requestAnimationFrame(() => {
        const { height, width } = this.node?.getBoundingClientRect() || {};
        if (height && width) {
          this.sendMessageToParentWindow(height, width);
        }
      });
    }
  };

  sendMessageToParentWindow = (height: number, width: number) => {
    if (!window.parent) {
      return;
    }

    const message = `oc-${JSON.stringify({ id: this.props.id, height, width })}`;
    window.parent.postMessage(message, '*');
  };

  renderTopContributors = (collective: NonNullable<BannerTopContributorsQuery['account']>) => {
    const [orgs, individuals] = partition(
      ('contributors' in collective && collective.contributors?.nodes) || [],
      c => c!.type !== CollectiveType.USER,
    );
    return <TopContributors organizations={orgs} individuals={individuals} currency={collective.currency} />;
  };

  renderNewFormat = () => {
    return (
      <div
        ref={node => {
          this.node = node;
        }}
      >
        <Query<BannerTopContributorsQuery, BannerTopContributorsQueryVariables>
          query={topContributorsQuery}
          // The route always has a collective slug
          variables={{ collectiveSlug: this.props.collectiveSlug! }}
          onCompleted={this.onSizeUpdate}
        >
          {({ data, error, loading }) =>
            loading ? (
              <Loading />
            ) : error ? (
              <MessageBoxGraphqlError error={error} />
            ) : !data?.account ? (
              <div
                ref={node => {
                  this.node = node;
                }}
              >
                <FormattedMessage id="notFound" defaultMessage="Not found" />
              </div>
            ) : (
              <Box>
                <Flex flexDirection="column" alignItems="center" mb={3}>
                  <H3 fontSize="18px" lineHeight="28px">
                    <FormattedMessage
                      id="NewContributionFlow.Join"
                      defaultMessage="Join {numberOfContributors} other fellow contributors"
                      values={{
                        numberOfContributors:
                          ('contributors' in data.account && data.account.contributors?.totalCount) || 0,
                      }}
                    />
                  </H3>
                  <StyledLink openInNewTab href={`https://opencollective.com/${this.props.collectiveSlug}`}>
                    <FormattedMessage
                      id="widget.contributeOnOpenCollective"
                      defaultMessage="Contribute on Open Collective"
                    />
                  </StyledLink>
                </Flex>
                {this.renderTopContributors(data.account)}
              </Box>
            )
          }
        </Query>
      </div>
    );
  };

  render() {
    const { collectiveSlug, data, useNewFormat } = this.props;

    if (useNewFormat) {
      return this.renderNewFormat();
    }

    let style;
    try {
      style = JSON.parse(this.props.style || '{}');
    } catch {
      style = {};
    }

    // The query is only skipped without a slug or with `useNewFormat`, which is handled above
    if (data!.loading) {
      return (
        <div
          ref={node => {
            this.node = node;
          }}
        >
          <FormattedMessage id="loading" defaultMessage="loading" />
        </div>
      );
    }

    if (data!.error) {
      return (
        <div
          ref={node => {
            this.node = node;
          }}
        >
          <MessageBoxGraphqlError error={data!.error} />
        </div>
      );
    }

    const collective = data!.account;
    if (!collective) {
      return (
        <div
          ref={node => {
            this.node = node;
          }}
        >
          <FormattedMessage id="notFound" defaultMessage="Not found" />
        </div>
      );
    }

    const individuals = collective.individualBackers?.totalCount ?? 0;
    const organizations = collective.organizationBackers?.totalCount ?? 0;

    return (
      <IFrameContainer
        linkColor={style}
        ref={node => {
          this.node = node;
        }}
      >
        <Head>
          <meta name="viewport" content="width=device-width, initial-scale=1" />
          <title>{`${collectiveSlug} collectives`}</title>
        </Head>
        {organizations + individuals === 0 && (
          <a target="_blank" rel="noopener noreferrer" href={`https://opencollective.com/${collectiveSlug}`}>
            <ContributeButton />
          </a>
        )}

        {organizations > 0 && (
          <section id="organizations" className="tier">
            <h2 style={style.h2}>
              <FormattedMessage
                id="collective.section.backers.organizations.title"
                values={{
                  n: organizations,
                  collective: collective.name,
                }}
                defaultMessage="{n} {n, plural, one {organization is} other {organizations are}} supporting {collective}"
              />
            </h2>
            <div className="actions">
              <a
                href={`https://opencollective.com/${collectiveSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                style={style.a}
              >
                <FormattedMessage
                  id="widget.contributeOnOpenCollective"
                  defaultMessage="Contribute on Open Collective"
                />
              </a>
            </div>
            <MembersWithData
              collective={collective}
              onChange={this.onSizeUpdate}
              type="ORGANIZATION,COLLECTIVE"
              memberRole="BACKER"
              limit={100}
              orderBy="totalDonations"
            />
          </section>
        )}

        {individuals > 0 && (
          <section id="backers" className="tier">
            <h2 style={style.h2}>
              <FormattedMessage
                id="collective.section.backers.users.title"
                values={{ n: individuals, collective: collective.name }}
                defaultMessage="{n} {n, plural, one {individual is} other {individuals are}} supporting {collective}"
              />
            </h2>

            <div className="actions">
              <a
                href={`https://opencollective.com/${collectiveSlug}`}
                target="_blank"
                rel="noopener noreferrer"
                style={style.a}
              >
                <FormattedMessage
                  id="widget.contributeOnOpenCollective"
                  defaultMessage="Contribute on Open Collective"
                />
              </a>
            </div>
            <MembersWithData
              collective={collective}
              onChange={this.onSizeUpdate}
              type="USER"
              memberRole="BACKER"
              limit={100}
              orderBy="totalDonations"
            />
          </section>
        )}
      </IFrameContainer>
    );
  }
}

const addCollectiveBannerIframeData = graphql<
  BannerIframeProps,
  BannerIframeQuery,
  BannerIframeQueryVariables,
  { data?: BannerIframeProps['data'] }
>(bannerIframeQuery, {
  options: (props: BannerIframeProps) => {
    return {
      variables: { collectiveSlug: props.collectiveSlug! }, // Skipped without a slug
      skip: !props.collectiveSlug || props.useNewFormat,
    };
  },
});

// next.js export
// ts-unused-exports:disable-next-line
export default addCollectiveBannerIframeData(BannerIframe);
