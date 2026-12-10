import React from 'react';
import { useMutation } from '@apollo/client';
import { startCase, uniq } from 'lodash-es';
import { useIntl } from 'react-intl';

import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type { ClearCacheMutation, ClearCacheMutationVariables } from '../../lib/graphql/types/v2/graphql';
import { AccountCacheType } from '../../lib/graphql/types/v2/graphql';

import CollectivePickerAsync from '../CollectivePickerAsync';
import DashboardHeader from '../dashboard/DashboardHeader';
import { Box, Flex } from '../Grid';
import StyledButton from '../StyledButton';
import StyledCheckbox from '../StyledCheckbox';
import StyledInputField from '../StyledInputField';
import { P } from '../Text';
import { useToast } from '../ui/useToast';

import type { PickerAccount, PickerOption } from './types';

const CACHE_TYPES = Object.values(AccountCacheType);

const clearCacheMutation = gql`
  mutation ClearCache($account: AccountReferenceInput!, $cacheTypes: [AccountCacheType!]) {
    clearCacheForAccount(account: $account, type: $cacheTypes) {
      id
      slug
      name
    }
  }
`;

const ClearCacheForAccountForm = () => {
  const [account, setAccount] = React.useState<PickerAccount | null | undefined>(null);
  const [cacheTypes, setCacheTypes] = React.useState<AccountCacheType[]>(() => [...CACHE_TYPES]);
  const [clearCache, { loading }] = useMutation<ClearCacheMutation, ClearCacheMutationVariables>(clearCacheMutation);
  const { toast } = useToast();
  const isValid = account && cacheTypes.length > 0;
  const intl = useIntl();
  return (
    <div>
      <DashboardHeader title="Clear Cache" description="Clear cache for account" className="mb-10" />
      <StyledInputField htmlFor="clear-cache-account" label="Account" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            onChange={({ value }: PickerOption) => setAccount(value)}
            skipGuests={false}
          />
        )}
      </StyledInputField>

      <P fontWeight="normal" fontSize="14px" color="black.800" mt={3} mb={2}>
        Cache types
      </P>

      <Flex flexWrap="wrap" px={1}>
        <StyledCheckbox
          label="All"
          checked={cacheTypes.length === CACHE_TYPES.length}
          onChange={({ checked }) => {
            if (checked) {
              setCacheTypes(CACHE_TYPES);
            } else {
              setCacheTypes([]);
            }
          }}
        />
        {CACHE_TYPES.map(cacheType => (
          <Box ml={2} key={cacheType}>
            <StyledCheckbox
              label={startCase(cacheType.toLowerCase())}
              checked={cacheTypes.includes(cacheType)}
              onChange={({ checked }) => {
                if (checked) {
                  setCacheTypes(uniq([...cacheTypes, cacheType]));
                } else {
                  setCacheTypes(cacheTypes.filter(t => t !== cacheType));
                }
              }}
            />
          </Box>
        ))}
      </Flex>

      <StyledButton
        mt={4}
        width="100%"
        buttonStyle="primary"
        disabled={!isValid}
        loading={loading}
        onClick={async () => {
          try {
            // The button is disabled until an account is selected. Picker accounts come from the v1 search, where id is the numeric legacy id
            const result = await clearCache({
              variables: { account: { legacyId: account!.id as number }, cacheTypes },
            });
            const resultAccount = result.data!.clearCacheForAccount;
            toast({
              variant: 'success',
              message: `Cache cleared for ${resultAccount.name} (@${resultAccount.slug})`,
            });
          } catch (e) {
            toast({
              variant: 'error',
              message: i18nGraphqlException(intl, e),
            });
          }
        }}
      >
        Clear cache{account ? ` for ${account.name}` : ''}
      </StyledButton>
    </div>
  );
};

export default ClearCacheForAccountForm;
