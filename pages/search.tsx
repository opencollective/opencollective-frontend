import React from 'react';
import type { DataValue } from '@apollo/client/react/hoc';
import { graphql } from '@apollo/client/react/hoc';
import { ShareAlt } from '@styled-icons/boxicons-regular/ShareAlt';
import copy from 'copy-to-clipboard';
import { differenceWith, isNil, pickBy, toLower, truncate, uniqBy } from 'lodash-es';
import { withRouter } from 'next/router';
import type { MessageDescriptor } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import styled, { css } from 'styled-components';
import { padding } from 'styled-system';

import { IGNORED_TAGS } from '../lib/constants/collectives';
import { gql } from '../lib/graphql/helpers';
import type {
  AccountType,
  CountryIso,
  SearchPageQuery,
  SearchPageQueryVariables,
} from '../lib/graphql/types/v2/graphql';
import { OrderByFieldType, OrderDirection } from '../lib/graphql/types/v2/graphql';
import i18nSearchSortingOptions from '../lib/i18n/search-sorting-options';
import { FILTERS, normalizeSearchTypes } from '../lib/search-page-type-query';
import { parseToBoolean } from '../lib/utils';
import injectIntl from '@/lib/injectIntl';
import { textTransform } from '@/lib/styled-system-custom-properties';

import Container from '../components/Container';
import ErrorPage from '../components/ErrorPage';
import { Box, Flex, Grid } from '../components/Grid';
import Hide from '../components/Hide';
import { getI18nLink, I18nSupportLink } from '../components/I18nFormatters';
import { SearchingEye } from '../components/illustrations/SearchingEye';
import InputTypeCountry from '../components/InputTypeCountry';
import LoadingPlaceholder from '../components/LoadingPlaceholder';
import Page from '../components/Page';
import Pagination from '../components/Pagination';
import SearchCollectiveCard from '../components/search-page/SearchCollectiveCard';
import SearchForm from '../components/SearchForm';
import StyledButton from '../components/StyledButton';
import StyledFilters from '../components/StyledFilters';
import StyledHr from '../components/StyledHr';
import { fadeIn } from '../components/StyledKeyframes';
import StyledLink from '../components/StyledLink';
import { StyledSelectFilter } from '../components/StyledSelectFilter';
import StyledTag from '../components/StyledTag';
import { H1, P, Span } from '../components/Text';
import { Switch } from '../components/ui/Switch';
import { toast } from '../components/ui/useToast';

const CollectiveCardContainer = styled.div`
  animation: ${fadeIn} 0.2s;
`;

const AllCardsContainer = styled(Grid).attrs({
  width: '100%',
  maxWidth: 1200,
  gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 2fr))',
})``;

const I18nFilters = defineMessages({
  [FILTERS.ALL]: {
    id: 'Amount.AllShort',
    defaultMessage: 'All',
  },
  [FILTERS.COLLECTIVE]: {
    id: 'Collectives',
    defaultMessage: 'Collectives',
  },
  [FILTERS.EVENT]: {
    id: 'Events',
    defaultMessage: 'Events',
  },
  [FILTERS.ORGANIZATION]: {
    id: 'TopContributors.Organizations',
    defaultMessage: 'Organizations',
  },
  [FILTERS.HOST]: {
    id: 'searchFilter.host',
    defaultMessage: 'Fiscal hosts',
  },
  [FILTERS.PROJECT]: {
    id: 'Projects',
    defaultMessage: 'Projects',
  },
  [FILTERS.FUND]: {
    defaultMessage: 'Funds',
    id: '59l1l8',
  },
});

const SearchFormContainer = styled(Box)`
  height: 58px;
  width: 608px;
  min-width: 6.25rem;
`;

const FilterLabel = styled.label<{ pb?: number; textTransform?: 'capitalize' | 'lowercase' | 'uppercase' | 'none' }>`
  font-weight: 500;
  font-size: 12px;
  line-height: 16px;
  text-transform: uppercase;
  padding-bottom: 8px;
  color: #4d4f51;
  ${padding}
  ${textTransform}
`;

const constructSortByQuery = (sortByValue: string | undefined) => {
  // Stays empty for an unknown `sortBy` URL parameter, which the API rejects
  let query = {} as SearchPageQueryVariables['sortBy'];
  if (sortByValue === 'ACTIVITY') {
    query = { field: OrderByFieldType.ACTIVITY, direction: OrderDirection.DESC };
  } else if (sortByValue === 'RANK') {
    query = { field: OrderByFieldType.RANK, direction: OrderDirection.DESC };
  } else if (sortByValue === 'HOST_RANK') {
    query = { field: OrderByFieldType.HOST_RANK, direction: OrderDirection.DESC };
  } else if (sortByValue === 'CREATED_AT.DESC') {
    query = { field: OrderByFieldType.CREATED_AT, direction: OrderDirection.DESC };
  } else if (sortByValue === 'CREATED_AT.ASC') {
    query = { field: OrderByFieldType.CREATED_AT, direction: OrderDirection.ASC };
  }
  return query;
};

const FilterButton = styled(StyledButton).attrs<{ $isSelected?: boolean }>({
  buttonSize: 'tiny',
  buttonStyle: 'standard',
})`
  height: 22px;
  background-color: #f1f2f3;
  margin-right: 8px;
  margin-bottom: 8px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;

  ${props =>
    props.$isSelected &&
    css`
      &,
      &:active,
      &:focus {
        background-color: ${props => props.theme.colors.primary[100]};
        color: ${props => props.theme.colors.primary[800]};
      }
    `}
`;

/**
 * Explicit `sortBy` from the URL wins (except `HOST_RANK`, which only applies to hosts). Otherwise: relevancy
 * when there's a search term, host rank (first-party > trusted > verified > active hosted collectives) when
 * browsing hosts, and activity for everything else.
 */
const getDefaultSortBy = ({ sortBy, term, isHost }: { sortBy?: string; term?: string; isHost?: boolean }) => {
  if (sortBy && (sortBy !== 'HOST_RANK' || isHost)) {
    return sortBy;
  } else if (term) {
    return 'RANK';
  } else if (isHost) {
    return 'HOST_RANK';
  } else {
    return 'ACTIVITY';
  }
};

type SearchPageProps = {
  term: string;
  country?: string[] | null;
  sortBy?: string;
  tag?: string[];
  limit?: number;
  offset?: number;
  router: import('next/router').NextRouter;
  data?: DataValue<SearchPageQuery, SearchPageQueryVariables>;
  intl: import('react-intl').IntlShape;
  isHost?: boolean;
  type: string[];
  onlyOpenToApplications?: boolean;
};

type SearchPageState = { filter: string; term: string };

class SearchPage extends React.Component<SearchPageProps, SearchPageState> {
  // Query parameters given only once are strings
  static getInitialProps({ query }: { query: Record<string, string> }) {
    const isHost = isNil(query.isHost) ? undefined : parseToBoolean(query.isHost);
    return {
      term: query.q || '',
      type: normalizeSearchTypes(query.type),
      isHost,
      onlyOpenToApplications: isNil(query.onlyOpenToApplications) ? true : parseToBoolean(query.onlyOpenToApplications),
      country: query.country || null,
      sortBy: getDefaultSortBy({ sortBy: query.sortBy, term: query.q, isHost }),
      tag: query.tag?.length > 0 ? query.tag.split(',') : [],
      limit: Number(query.limit) || 20,
      offset: Number(query.offset) || 0,
    };
  }

  constructor(props: SearchPageProps) {
    super(props);

    const term = props.term;
    if (this.props.isHost) {
      this.state = { filter: 'HOST', term };
    } else if (this.props.type.length === 1) {
      this.state = { filter: this.props.type[0], term };
    } else {
      this.state = { filter: 'ALL', term };
    }
  }

  componentDidUpdate(prevProps: SearchPageProps) {
    if (prevProps.term !== this.props.term) {
      this.setState({ term: this.props.term });
    }
  }

  changeCountry = (country: string) => {
    const { router, term } = this.props;
    const query: Record<string, unknown> = {
      q: term,
      type: router.query.type,
      sortBy: router.query.sortBy,
      tag: router.query.tag,
    };
    if (country !== 'ALL') {
      query.country = [country];
    }
    router.push({
      pathname: router.pathname,
      query: pickBy(query, value => !isNil(value)) as Record<string, string | string[] | number | boolean>,
    });
  };

  changeSort = (sortBy: { value: string }) => {
    const { router, term } = this.props;
    const query: Record<string, unknown> = {
      q: term,
      type: router.query.type,
      isHost: router.query.isHost,
      country: router.query.country,
      tag: router.query.tag,
      sortBy: sortBy.value,
    };
    router.push({
      pathname: router.pathname,
      query: pickBy(query, value => !isNil(value)) as Record<string, string | string[] | number | boolean>,
    });
  };

  changeTags = (tag: string) => {
    const { router, term } = this.props;
    let tags = (router.query.tag as string)?.split(',');
    if (!tags || router.query.tag?.length === 0) {
      tags = [tag];
    } else if (tags.includes(tag)) {
      tags = tags.filter(value => value !== tag);
    } else {
      tags.push(tag);
    }

    const query: Record<string, unknown> = {
      q: term,
      type: router.query.type,
      country: router.query.country,
      sortBy: router.query.sortBy,
    };
    if (tags.length > 0) {
      query.tag = tags.join();
    }
    router.push({
      pathname: router.pathname,
      query: pickBy(query, value => !isNil(value)) as Record<string, string | string[] | number | boolean>,
    });
  };

  refetch = (event: React.FormEvent) => {
    event.preventDefault();

    // The submitted `SearchForm`, whose input is named `q`
    const form = event.target as EventTarget & { q: HTMLInputElement };
    const { router } = this.props;
    const { q } = form;

    const query = {
      q: q.value,
      type: router.query.type,
      country: router.query.country,
      sortBy: q.value === '' && router.query.sortBy === 'RANK' ? 'ACTIVITY' : router.query.sortBy,
    };
    router.push({
      pathname: router.pathname,
      query: pickBy(query, value => !isNil(value)) as Record<string, string | string[] | number | boolean>,
    });
  };

  handleClearFilter = () => {
    const { router } = this.props;
    this.setState({ term: '' });

    router.push({ pathname: router.pathname });
  };

  onClick = (filter: string) => {
    const { term, router } = this.props;
    let query: Record<string, unknown>;

    if (filter === 'HOST') {
      query = { q: term, isHost: true };
    } else if (filter !== 'ALL') {
      query = { q: term, type: filter };
    } else {
      query = { q: term };
    }

    if (router.query.country) {
      query.country = router.query.country;
    }

    if (router.query.tag) {
      query.tag = router.query.tag;
    }

    query.sortBy = router.query.sortBy;

    router.push({
      pathname: '/search',
      query: pickBy(query, value => !isNil(value)) as Record<string, string | string[] | number | boolean>,
    });
  };

  handleCopy = async () => {
    const success = await copy(window.location.href);
    if (!success) {
      return;
    }

    toast({
      variant: 'success',
      message: <FormattedMessage defaultMessage="Search Result Copied!" id="3x3DF3" />,
    });
  };

  render() {
    const { data, intl } = this.props;
    const { error, loading, accounts, tagStats } = data || {};
    const tags = this.props.tag || [];
    const hiddenSelectedTags = differenceWith(
      tags,
      tagStats?.nodes ?? [],
      (selectedTag, stat) => selectedTag === stat!.tag,
    );

    if (error) {
      return <ErrorPage data={this.props.data} />;
    }

    const { limit = 20, offset, totalCount = 0 } = accounts || {};
    const showTagFilterSection =
      ((accounts?.nodes?.length ?? 0) > 0 || tags.length > 0) && (tagStats?.nodes?.length ?? 0) > 0;
    const getSortOption = (value: string) => ({
      label: i18nSearchSortingOptions(intl, value as 'user' | 'community'),
      value,
    });
    const sortOptions = [
      this.props.isHost ? getSortOption('HOST_RANK') : undefined,
      getSortOption('ACTIVITY'),
      this.props.term ? getSortOption('RANK') : undefined,
      getSortOption('CREATED_AT.DESC'),
      getSortOption('CREATED_AT.ASC'),
    ];
    const rawSelectedTypeFilter = this.props.isHost
      ? 'HOST'
      : this.props.type.length === 1
        ? this.props.type[0]
        : 'ALL';
    const selectedTypeFilter = I18nFilters[rawSelectedTypeFilter] ? rawSelectedTypeFilter : 'ALL';
    const showonlyOpenToApplicationsFilter = selectedTypeFilter === 'HOST';

    return (
      <Page showSearch={false}>
        <Container
          backgroundImage="url(/static/images/home/fiscalhost-blue-bg-lg.png)"
          style={{ transform: 'rotate(180deg)' }}
          backgroundPosition="center top"
          backgroundSize="cover"
          backgroundRepeat="no-repeat"
          height={['136px', '230px'] as never}
          data-cy="search-banner"
          alignItems="center"
          display="flex"
          flexDirection="column"
          justifyContent="center"
          textAlign="center"
        >
          <Flex justifyContent="center" flex="1 1 1" width={['288px', 1]} style={{ transform: 'rotate(180deg)' }}>
            <SearchFormContainer mb={['20px', '48px']}>
              <SearchForm
                borderRadius="100px"
                fontSize="16px"
                height="58px"
                placeholder={intl.formatMessage({
                  defaultMessage: 'Search by name, handle, tag, description...',
                  id: 'HEJLVH',
                })}
                value={this.state.term}
                onChange={(value: string) => this.setState({ term: value })}
                onSubmit={this.refetch}
                showSearchButton
                searchButtonStyles={{ minWidth: '40px', height: '40px' }}
                onClearFilter={this.handleClearFilter}
              />
            </SearchFormContainer>
          </Flex>
        </Container>
        <Container mx="auto" px={3} width={1} maxWidth={1200}>
          <Flex mb={4} mx="auto" flexDirection={['column', 'row']} justifyContent="center">
            <Hide xs sm>
              <StyledFilters
                filters={Object.keys(FILTERS)}
                getLabel={key => intl.formatMessage(I18nFilters[key] as MessageDescriptor, { count: 10 })}
                selected={selectedTypeFilter}
                minButtonWidth="95px"
                onChange={filter => {
                  this.setState({ filter: filter });
                  this.onClick(filter);
                }}
              />
            </Hide>
            <Hide md lg>
              <FilterLabel htmlFor="collective-filter-type">
                <FormattedMessage defaultMessage="Profile Type" id="somORZ" />
              </FilterLabel>
              <StyledSelectFilter
                inputId="collective-type-filter"
                value={{ label: intl.formatMessage(I18nFilters[selectedTypeFilter]), value: selectedTypeFilter }}
                options={Object.keys(FILTERS).map(key => ({ label: intl.formatMessage(I18nFilters[key]), value: key }))}
                onChange={option => {
                  // The select is not clearable, an option is always selected
                  const { value } = option!;
                  this.setState({ filter: value });
                  this.onClick(value);
                }}
              />
            </Hide>
          </Flex>
          {showonlyOpenToApplicationsFilter && (
            <div className="mb-4 flex items-center justify-center gap-2">
              <FilterLabel htmlFor="open-to-applications-filter" pb={0} textTransform="none">
                <FormattedMessage defaultMessage="Only show hosts open to applications" id="FoQ3K3" />
              </FilterLabel>
              <Switch
                id="open-to-applications-filter"
                checked={this.props.onlyOpenToApplications}
                onCheckedChange={checked => {
                  const { router } = this.props;
                  const query = {
                    ...router.query,
                    onlyOpenToApplications: checked,
                  };
                  router.push({
                    pathname: router.pathname,
                    query: pickBy(query, value => !isNil(value)),
                  });
                }}
              />
            </div>
          )}
          <StyledHr mt="30px" mb="24px" flex="1" borderStyle="solid" borderColor="rgba(50, 51, 52, 0.2)" />
          <Flex flexDirection={['column', 'row']} mb={3}>
            <Container pr={[0, '19px']}>
              <FilterLabel htmlFor="sort-filter-type">
                <FormattedMessage defaultMessage="Sort" id="25oM9Q" />
              </FilterLabel>
              <StyledSelectFilter
                inputId="sort-filter"
                value={this.props.sortBy ? getSortOption(this.props.sortBy) : sortOptions[0]}
                options={sortOptions.filter(sortOption => sortOption)}
                // The select is not clearable, an option is always selected
                onChange={sortBy => this.changeSort(sortBy!)}
                minWidth={[0, '200px']}
              />
            </Container>
            <Container pt={['20px', 0]}>
              <FilterLabel htmlFor="country-filter-type">
                <FormattedMessage id="collective.country.label" defaultMessage="Country" />
              </FilterLabel>
              <InputTypeCountry
                inputId="search-country-filter"
                as={StyledSelectFilter}
                value={this.props.country || 'ALL'}
                customOptions={[
                  { label: <FormattedMessage defaultMessage="All countries" id="n6WiTf" />, value: 'ALL' },
                ]}
                onChange={(country: string) => this.changeCountry(country)}
                minWidth={[0, '200px']}
                fontSize="12px"
              />
            </Container>
            {showTagFilterSection && (
              <Container pl={[0, '23px']} pt={['20px', 0]}>
                <FilterLabel htmlFor="tag-filter-type">
                  <FormattedMessage id="Tags" defaultMessage="Tags" />
                </FilterLabel>
                <Flex flexWrap="wrap">
                  {uniqBy(
                    // `showTagFilterSection` implies that there are tags
                    tagStats!.nodes!.map(node => node!.tag),
                    toLower,
                  )
                    ?.filter(tag => !IGNORED_TAGS.includes(tag as 'user' | 'community'))
                    .map(tag => (
                      <FilterButton
                        as={StyledTag}
                        key={tag}
                        title={tag}
                        variant="rounded-right"
                        $isSelected={tags.includes(tag)}
                        onClick={() => this.changeTags(tag)}
                      >
                        {truncate(tag, { length: 20 })}
                      </FilterButton>
                    ))}
                  {hiddenSelectedTags?.map(tag => (
                    <FilterButton
                      as={StyledTag}
                      key={tag}
                      title={tag}
                      variant="rounded-right"
                      $isSelected={tags.includes(tag)}
                      onClick={() => this.changeTags(tag)}
                    >
                      {truncate(tag, { length: 20 })}
                    </FilterButton>
                  ))}
                </Flex>
              </Container>
            )}
          </Flex>
          <Flex mb="64px" justifyContent="center" flexWrap="wrap">
            <AllCardsContainer>
              {loading
                ? Array.from(new Array(12)).map((_, index) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <Box key={index} my={3} mx={2}>
                      <CollectiveCardContainer>
                        <LoadingPlaceholder height={336} borderRadius="16px" />
                      </CollectiveCardContainer>
                    </Box>
                  ))
                : accounts?.nodes?.map(collective => (
                    <Box key={collective!.slug} my={3} mx={2}>
                      <CollectiveCardContainer key={collective!.id}>
                        <SearchCollectiveCard collective={collective} />
                      </CollectiveCardContainer>
                    </Box>
                  ))}
            </AllCardsContainer>

            {accounts?.nodes?.length === 0 && (
              <Flex py={3} mt={4} width={1} justifyContent="center" flexDirection="column" alignItems="center">
                <H1 fontSize="32px" lineHeight="40px" color="black.700" fontWeight={500}>
                  <FormattedMessage defaultMessage="No results match your search" id="qqqV4d" />
                </H1>
                <Container py={32}>
                  <SearchingEye isCropped alt="No Search Results" className="w-[101.98px]" />
                </Container>
                <Container color="black.800" fontWeight={400}>
                  <Container fontSize="18px" lineHeight="26px" textAlign="center">
                    <FormattedMessage defaultMessage="Try refining your search, here are some tips:" id="8SQT+a" />
                  </Container>
                  <Container fontSize="15px" lineHeight="22px">
                    <ul className="list-inside list-disc">
                      <li>
                        <FormattedMessage defaultMessage="Make sure your spelling is correct" id="7HOBG3" />
                      </li>
                      <li>
                        <Span pt="8px">
                          <FormattedMessage
                            defaultMessage="Broaden your search (e.g. search 'garden' instead of 'community garden')"
                            id="RdCCty"
                          />
                        </Span>
                      </li>
                      <li>
                        <Span pt="8px">
                          <FormattedMessage
                            defaultMessage="Search our <Link>Docs</Link> for more info about using the Open Collective platform"
                            id="mzfp0+"
                            values={{
                              Link: getI18nLink({
                                openInNewTab: true,
                                href: 'https://opencollective.com/help',
                              }),
                            }}
                          />
                        </Span>
                      </li>
                    </ul>
                  </Container>
                  <Container fontSize="18px" lineHeight="26px" pt={16} mt={4} textAlign="center">
                    <FormattedMessage
                      defaultMessage="Still no luck? Contact <SupportLink>support</SupportLink> or find us on {chatLink}."
                      id="+lM4fw"
                      values={{
                        SupportLink: I18nSupportLink,
                        chatLink: (
                          <StyledLink href="https://discord.opencollective.com/" openInNewTab>
                            Discord
                          </StyledLink>
                        ),
                      }}
                    />
                  </Container>
                </Container>
              </Flex>
            )}
          </Flex>
          {accounts?.nodes?.length !== 0 && totalCount! > limit! && (
            <Container display="flex" justifyContent="center" fontSize="14px" my={3}>
              <Pagination offset={offset!} total={totalCount!} limit={limit!} />
            </Container>
          )}

          {accounts?.nodes?.length !== 0 && (
            <Flex flexDirection="column" alignItems="center">
              <StyledButton onClick={this.handleCopy}>
                <Span pr={1} fontSize="14px" fontWeight={500}>
                  <FormattedMessage defaultMessage="Share results" id="Pkx+Wj" />
                </Span>
                <ShareAlt size="14px" />
              </StyledButton>
            </Flex>
          )}
          {accounts?.nodes?.length !== 0 && (
            <Flex py={3} width={1} justifyContent="center" flexDirection="column" alignItems="center">
              <P pt={3} pb={3}>
                <em>
                  <FormattedMessage
                    defaultMessage="Can't find what you're looking for? Check our <Link>Docs & Help!</Link>"
                    id="7ZWOtM"
                    values={{
                      Link: getI18nLink({
                        href: 'https://opencollective.com/help',
                        openInNewTab: true,
                      }),
                    }}
                  />
                </em>
              </P>
            </Flex>
          )}
        </Container>
      </Page>
    );
  }
}

const searchPageQuery = gql`
  query SearchPage(
    $term: String!
    $type: [AccountType]
    $country: [CountryISO]
    $tag: [String]
    $sortBy: OrderByInput
    $isHost: Boolean
    $limit: Int
    $offset: Int
    $onlyOpenToApplications: Boolean
  ) {
    accounts(
      searchTerm: $term
      type: $type
      isHost: $isHost
      limit: $limit
      offset: $offset
      skipRecentAccounts: true
      country: $country
      orderBy: $sortBy
      tag: $tag
      onlyOpenToApplications: $onlyOpenToApplications
    ) {
      nodes {
        id
        isActive
        type
        slug
        name
        location {
          id
          country
        }
        tags
        isHost
        isVerified
        imageUrl(height: 96)
        backgroundImageUrl(height: 208)
        description
        website
        settings
        currency
        stats {
          id
          contributorsCount
          totalAmountReceived(useCache: true) {
            currency
            valueInCents
          }
          totalAmountSpent {
            currency
            valueInCents
          }
        }
        ... on Organization {
          host {
            id
            hostFeePercent
            platformContributionAvailable
            totalHostedCollectives
            isTrustedHost
            isFirstPartyHost
          }
        }

        ... on AccountWithHost {
          host {
            id
            hostFeePercent
            platformContributionAvailable
            totalHostedCollectives
            isTrustedHost
            isFirstPartyHost
          }
        }

        ... on AccountWithParent {
          parent {
            id
            slug
            backgroundImageUrl
            location {
              id
              country
            }
          }
        }
      }
      limit
      offset
      totalCount
    }

    tagStats(searchTerm: $term) {
      nodes {
        id
        tag
      }
    }
  }
`;

const addSearchPageData = graphql<
  SearchPageProps,
  SearchPageQuery,
  SearchPageQueryVariables,
  { data?: SearchPageProps['data'] }
>(searchPageQuery, {
  options: (props: SearchPageProps) => ({
    variables: {
      term: props.term,
      // `normalizeSearchTypes` only returns account types
      type: props.type as AccountType[],
      isHost: props.isHost,
      limit: props.limit,
      offset: props.offset,
      // From the URL, validated by the API
      country: props.country as CountryIso[],
      tag: props.tag,
      onlyOpenToApplications: !props.isHost ? undefined : props.onlyOpenToApplications,
      sortBy: constructSortByQuery(props.sortBy),
    },
  }),
});

// next.js export
// ts-unused-exports:disable-next-line
export default injectIntl(withRouter(addSearchPageData(SearchPage)));
