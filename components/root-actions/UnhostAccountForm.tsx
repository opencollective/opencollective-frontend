import React from 'react';
import { useMutation } from '@apollo/client';
import { useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type { RootUnhostAccountMutation, RootUnhostAccountMutationVariables } from '../../lib/graphql/types/v2/graphql';

import CollectivePickerAsync from '../CollectivePickerAsync';
import DashboardHeader from '../dashboard/DashboardHeader';
import StyledButton from '../StyledButton';
import StyledInputField from '../StyledInputField';
import { useToast } from '../ui/useToast';

import type { PickerAccount, PickerOption } from './types';

// The search of the picker, with the host of the accounts
const unhostAccountCollectivePickerSearchQuery = gql`
  query UnhostAccountCollectivePickerSearch($searchTerm: String, $type: [AccountType], $limit: Int!) {
    accounts(searchTerm: $searchTerm, type: $type, limit: $limit) {
      nodes {
        id
        legacyId
        type
        slug
        name
        imageUrl(height: 64)
        ... on AccountWithHost {
          host {
            id
            slug
            name
          }
        }
      }
    }
  }
`;

const rootUnhostAccountMutation = gql`
  mutation RootUnhostAccount($account: AccountReferenceInput!) {
    removeHost(account: $account) {
      id
      slug
      name
      ... on AccountWithHost {
        host {
          id
        }
      }
    }
  }
`;

/** Accounts returned by the v1 search used by the picker, which includes the host */
type UnhostPickerAccount = PickerAccount & { host?: { name?: string; slug?: string } | null };

const UnhostAccountForm = () => {
  const [account, setAccount] = React.useState<UnhostPickerAccount | null | undefined>(null);
  const [unhostAccount, { loading }] = useMutation<RootUnhostAccountMutation, RootUnhostAccountMutationVariables>(
    rootUnhostAccountMutation,
  );
  const { toast } = useToast();
  const intl = useIntl();
  return (
    <div>
      <DashboardHeader title="Unhost Account" className="mb-10" />
      <StyledInputField htmlFor="clear-cache-account" label="Account to unhost" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            onChange={({ value }: PickerOption & { value?: UnhostPickerAccount | null }) => setAccount(value)}
            types={['COLLECTIVE', 'FUND']}
            searchQuery={unhostAccountCollectivePickerSearchQuery}
            filterResults={(collectives: UnhostPickerAccount[]) => collectives.filter(c => Boolean(c.host))}
            collective={account}
            noCache
          />
        )}
      </StyledInputField>
      <StyledButton
        mt={4}
        width="100%"
        buttonStyle="primary"
        disabled={!account}
        loading={loading}
        onClick={async () => {
          const selectedAccount = account!; // The button is disabled until an account is selected
          if (!selectedAccount.host) {
            toast({ variant: 'error', message: 'This account has no host' });
            return;
          } else if (
            !confirm(
              `You're about to unhost ${selectedAccount.name} (@${selectedAccount.slug}) from ${selectedAccount.host.name} (@${selectedAccount.host.slug}). Are you sure?`,
            )
          ) {
            return;
          }

          try {
            // Picker ids are numeric legacy ids
            const result = await unhostAccount({ variables: { account: { legacyId: selectedAccount.id as number } } });
            const resultAccount = result.data!.removeHost;
            toast({
              variant: 'success',
              message: `${resultAccount.name} (@${resultAccount.slug}) has been unhosted`,
            });
            setAccount(null);
          } catch (e) {
            toast({
              variant: 'error',
              message: i18nGraphqlException(intl, e),
            });
          }
        }}
      >
        Unhost {account ? `${account.name} (@${account.slug})` : ''}
      </StyledButton>
    </div>
  );
};

export default UnhostAccountForm;
