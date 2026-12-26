import React from 'react';
import { useQuery } from '@apollo/client';

import type {
  RecurringContributionsQuery,
  RecurringContributionsQueryVariables,
} from '../../lib/graphql/types/v2/graphql';

import CollectivePickerAsync from '../CollectivePickerAsync';
import DashboardHeader from '../dashboard/DashboardHeader';
import { Box } from '../Grid';
import LoadingPlaceholder from '../LoadingPlaceholder';
import { manageContributionsQuery } from '../recurring-contributions/graphql/queries';
import RecurringContributionsContainer from '../recurring-contributions/RecurringContributionsContainer';
import StyledInputField from '../StyledInputField';

import type { PickerAccount, PickerOption } from './types';

const RecurringContributions = () => {
  const [account, setAccount] = React.useState<PickerAccount | null | undefined>(null);
  const { data, loading } = useQuery<RecurringContributionsQuery, RecurringContributionsQueryVariables>(
    manageContributionsQuery,
    {
      skip: !account,
      variables: { slug: account?.slug as string }, // The query is skipped until an account is selected
    },
  );
  return (
    <Box>
      <DashboardHeader title="Recurring Contributions" className="mb-10" />
      <StyledInputField htmlFor="recurring-contributions-account" label="Account" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            onChange={({ value }: PickerOption) => setAccount(value)}
            collective={account}
            skipGuests={false}
          />
        )}
      </StyledInputField>
      {loading ? (
        <LoadingPlaceholder height={400} />
      ) : (
        <Box my={4}>
          <RecurringContributionsContainer
            // The query selects the order fields of `ListedRecurringContribution`, the generated type just has them optional
            recurringContributions={
              data?.account?.orders as React.ComponentProps<
                typeof RecurringContributionsContainer
              >['recurringContributions']
            }
            // The picker account has the numeric legacy id and no account selected yet is `null` (see guard list)
            account={account as React.ComponentProps<typeof RecurringContributionsContainer>['account']}
            displayFilters
          />
        </Box>
      )}
    </Box>
  );
};

export default RecurringContributions;
