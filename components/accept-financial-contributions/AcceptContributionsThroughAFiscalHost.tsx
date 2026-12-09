import React from 'react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import { Currency } from '../../lib/constants/currency';
import type { Collective } from '../../lib/graphql/types/v2/graphql';
import useDebounced from '../../lib/hooks/useDebounced';
import { getDashboardRoute } from '@/lib/url-helpers';

import Link from '@/components/Link';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';

import Container from '../Container';
import HowToUseOpenCollective from '../fiscal-hosting/HowCanAFiscalHostHelpSection';
import { Box, Flex } from '../Grid';
import InputTypeCountry from '../InputTypeCountry';
import SearchIcon from '../SearchIcon';
import StyledCard from '../StyledCard';
import StyledFilters from '../StyledFilters';
import StyledInput from '../StyledInput';
import StyledLink from '../StyledLink';
import StyledSelect from '../StyledSelect';
import { P } from '../Text';

import FindAHostSearch from './FindAHostSearch';

type StartAcceptingFinancialContributionsPageProps = {
  collective: Collective;
};

const Illustration = styled.img`
  width: 150px;
  height: 150px;
  object-fit: cover;
`;

const CommunityTypesToTags: Record<string, string[]> = {
  'Open Source': ['open source', 'opensource', 'open-source'],
  'Mutual Aid': ['mutual aid', 'covid', 'covid-19'],
  Education: ['education', 'meetup', 'tech meetup'],
  'Civic Tech': ['civic tech', 'decentralization', 'governance', 'govtech'],
  'Arts & Culture': ['arts and culture', 'art', 'arts', 'visual art', 'visual arts', 'music'],
  Climate: ['climate', 'climate change', 'climate crisis', 'climate action', 'climate emergency'],
};

const CommunityTypes = Object.keys(CommunityTypesToTags);

const I18nMessages = defineMessages({
  ALL_COUNTRIES: {
    defaultMessage: 'All countries',
    id: 'n6WiTf',
  },
  ANY_CURRENCY: {
    defaultMessage: 'Any currency',
    id: 'mwe0tx',
  },
  SEARCH_PLACEHOLDER: {
    id: 'findAFiscalHost.searchPlaceholder',
    defaultMessage: 'Search by name',
  },
});

const SearchInput = styled(StyledInput)`
  width: 100%;
  border-radius: 20px;
  padding-left: 30px;
`;

export default function AcceptContributionsThroughAFiscalHost(props: StartAcceptingFinancialContributionsPageProps) {
  const intl = useIntl();
  const allCountriesSelectOption = { value: 'ALL', label: intl.formatMessage(I18nMessages.ALL_COUNTRIES) };
  const allCurrenciesSelectOption = { value: 'ANY', label: intl.formatMessage(I18nMessages.ANY_CURRENCY) };
  const [selectedCommunityType, setSelectedCommunityType] = React.useState<string[]>([]);
  const [selectedCountry, setSelectedCountry] = React.useState('ALL');
  const currencyOptions = [allCurrenciesSelectOption, ...Currency.map(c => ({ value: c, label: c }))];
  const [selectedCurrency, setSelectedCurrency] = React.useState(currencyOptions[0]);
  const [searchTerm, setSearchTerm] = React.useState('');

  const debouncedSearchTerm = useDebounced(searchTerm, 500);

  // reset filters when doing textual search
  React.useEffect(() => {
    setSelectedCommunityType([]);
    setSelectedCountry('ALL');
    setSelectedCurrency(currencyOptions[0]);
  }, [debouncedSearchTerm]);

  const communityTags = selectedCommunityType.reduce<string[]>((tags, community) => {
    return [...tags, ...CommunityTypesToTags[community]];
  }, []);

  // An account can only have one active host: it must leave its current host before applying to a new one
  if (props.collective.host && props.collective.isApproved) {
    return <AlreadyHostedMessage collective={props.collective} />;
  }

  return (
    <Flex px={2} my={5} alignItems="center" flexDirection="column">
      <div className="mt-8 mb-10 flex flex-col items-center gap-8 sm:max-w-[90%] sm:flex-row sm:items-start lg:max-w-5xl">
        <Illustration
          alt="A place to grow and thrive illustration"
          src="/static/images/fiscal-hosting/what-is-a-fiscalhost-illustration.png"
        />
        <div className="flex flex-col gap-4 text-center sm:text-left sm:text-3xl">
          <h1 className="text-xl font-bold">
            <FormattedMessage defaultMessage="Accept contributions through a Fiscal Host" id="FEpInY" />
          </h1>
          <p className="text-lg">
            <FormattedMessage
              defaultMessage="A fiscal host is an organization that welcomes others to operate through their structure, so projects can use the host’s legal entity and bank account instead of setting up their own. The host provides administrative services, oversight, and support."
              id="1/t8Wm"
            />
          </p>
          <StyledLink
            buttonSize="tiny"
            buttonStyle="secondary"
            href="https://opencollective.com/fiscal-hosting"
            openInNewTab
            className="self-center text-sm! tracking-normal! sm:self-start"
          >
            <FormattedMessage defaultMessage="Learn more" id="TdTXXf" />
          </StyledLink>
        </div>
      </div>
      <StyledCard
        borderStyle={[null, null, 'solid', 'solid']}
        width={['100%', '100%', '90%', '927px']}
        padding="32px 24px"
      >
        <P mb={2} fontSize="16px" lineHeight="24px" fontWeight="700" color="black.800">
          <FormattedMessage defaultMessage="Search for a Fiscal Host" id="hoj0zn" />
        </P>

        <Container position="relative">
          <Container ml="12px" mt="12px" position="absolute">
            <SearchIcon size={16} fill="#aaaaaa" />
          </Container>

          <SearchInput
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            padding="20px"
            placeholder={intl.formatMessage(I18nMessages.SEARCH_PLACEHOLDER)}
          />
        </Container>

        <P mb={2} mt={4} fontSize="16px" lineHeight="24px" fontWeight="700" color="black.800">
          <FormattedMessage defaultMessage="What categories describe your work?" id="qtkFFq" />
        </P>
        <StyledFilters
          multiSelect
          filters={CommunityTypes}
          onChange={setSelectedCommunityType}
          selected={selectedCommunityType}
          flexWrap="wrap"
        />

        <Flex gap={'40px'} flexWrap="wrap" mt={4}>
          <Box flexGrow={1}>
            <P fontSize="16px" lineHeight="24px" fontWeight="700" color="black.800" mb={2}>
              <FormattedMessage defaultMessage="Where are your financial contributors based?" id="UAwtXh" />
            </P>
            <InputTypeCountry
              value={selectedCountry}
              onChange={setSelectedCountry}
              customOptions={[allCountriesSelectOption]}
            />
            <P color="black.600" fontWeight="400" fontSize="11px" lineHeight="16px" mt={2}>
              <FormattedMessage
                defaultMessage="If multiple areas, please select most prominent of them all."
                id="mKcWbZ"
              />
            </P>
          </Box>
          <Box flexGrow={1}>
            <P fontSize="16px" lineHeight="24px" fontWeight="700" color="black.800" mb={2}>
              <FormattedMessage defaultMessage="What currency will your Collective use?" id="1zPqtA" />
            </P>
            <StyledSelect
              value={selectedCurrency}
              inputId="currency-input"
              options={currencyOptions}
              // The select is not clearable, so the selected option is never null
              onChange={option => setSelectedCurrency(option!)}
            />
          </Box>
        </Flex>
      </StyledCard>

      <Box width={['100%', '100%', '90%', '927px']}>
        <FindAHostSearch
          collective={props.collective}
          communityTags={communityTags}
          searchTerm={debouncedSearchTerm}
          selectedCountry={selectedCountry}
          selectedCurrency={selectedCurrency.value}
        />
      </Box>

      <Box mt={4} width={['100%', '100%', '90%', '927px']}>
        <HowToUseOpenCollective />
      </Box>

      <Box textAlign={['center', 'center', 'left']}>
        <StyledLink
          buttonSize="medium"
          buttonStyle="primary"
          href="https://opencollective.com/fiscal-hosting"
          openInNewTab
        >
          <FormattedMessage id="ContributeCard.ReadMore" defaultMessage="Read more" />
        </StyledLink>
      </Box>
    </Flex>
  );
}

const AlreadyHostedMessage = ({ collective }: { collective: Collective }) => (
  <div className="mx-auto my-16 flex max-w-2xl flex-col gap-4 px-4" data-cy="afc-already-hosted">
    <Alert>
      <AlertTitle>
        <FormattedMessage
          defaultMessage="This collective is already hosted by {hostName}."
          id="error.existingHost.description"
          values={{ hostName: collective.host!.name }}
        />
      </AlertTitle>
      <AlertDescription>
        <FormattedMessage
          defaultMessage="To apply to a new Fiscal Host, you first need to leave your current one."
          id="Rd3E0C"
        />
      </AlertDescription>
    </Alert>
    <Link href={getDashboardRoute(collective, 'host')} className="self-start">
      <Button variant="outline">
        <FormattedMessage defaultMessage="Fiscal Host settings" id="CYimbz" />
      </Button>
    </Link>
  </div>
);
