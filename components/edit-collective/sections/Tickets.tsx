import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import type { UniqueIdentifier } from '@dnd-kit/core';
import { get } from 'lodash-es';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import { getErrorFromGraphqlException } from '../../../lib/errors';
import { sortTickets, TICKETS_ORDER_KEY } from '../../../lib/tier-utils';
import { TierTypes } from '@/lib/constants/tiers-types';
import { EMPTY_ARRAY } from '@/lib/constants/utils';
import type {
  AccountTiersQuery,
  AccountTiersQueryVariables,
  EditAccountSettingMutation,
  EditAccountSettingMutationVariables,
  EditTiersFieldsFragment,
} from '@/lib/graphql/types/v2/graphql';

import AdminContributeCardsContainer from '../../contribute-cards/AdminContributeCardsContainer';
import ContributeTier from '../../contribute-cards/ContributeTier';
import { Box, Flex } from '../../Grid';
import LoadingPlaceholder from '../../LoadingPlaceholder';
import MessageBox from '../../MessageBox';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';
import { editAccountSettingsMutation } from '../mutations';
import { listTierQuery } from '../tiers/EditTierModal';

type TicketsCollective = {
  id: number;
  slug: string;
  settings?: Record<string, unknown>;
  supportedTierTypes?: string[];
};

const getSortedContributeCards = (collective: TicketsCollective, sortedTiers: EditTiersFieldsFragment[]) => {
  return sortedTiers.map(tier => {
    return {
      key: tier.legacyId,
      Component: ContributeTier,
      componentProps: {
        collective,
        tier,
        hideContributors: true,
        hideCTA: true,
      },
    };
  });
};

const CardsContainer = styled(Flex).attrs({
  flexWrap: 'wrap',
  gap: '40px',
  justifyContent: 'flex-start',
})`
  & > * {
    padding: 0;
    min-width: 280px;
    flex: 0 1 auto;
  }
`;

/**
 * A revamp of `components/edit-collective/sections/Tiers.js`. Meant to be renamed once we'll be ready
 * to replace the old tiers form.
 */
const Tickets = ({ collective }: { collective: TicketsCollective }) => {
  const [draggingId, setDraggingId] = React.useState<UniqueIdentifier | null>(null);
  const [error, setError] = React.useState<ReturnType<typeof getErrorFromGraphqlException> | null>(null);

  const variables = { accountSlug: collective.slug, tiersOnlyValid: false };
  const {
    data,
    loading,
    error: queryError,
    refetch,
  } = useQuery<AccountTiersQuery, AccountTiersQueryVariables>(listTierQuery, { variables });
  const [editAccountSettings, { loading: isSubmitting }] = useMutation<
    EditAccountSettingMutation,
    EditAccountSettingMutationVariables
  >(editAccountSettingsMutation);

  // Sort tickets based on saved order
  // The API returns no null tiers, and `EMPTY_ARRAY` is never mutated
  const tiers = get(data, 'account.tiers.nodes', EMPTY_ARRAY) as EditTiersFieldsFragment[];
  // `settings` is an untyped JSON column, the reordering below saves the tier ids there
  const orderKeys = get(collective.settings, TICKETS_ORDER_KEY, EMPTY_ARRAY) as (string | number)[];
  const tickets = React.useMemo(() => tiers.filter(tier => tier.type === TierTypes.TICKET), [tiers]);
  const sortedTickets = React.useMemo(() => sortTickets(tickets, orderKeys), [tickets, orderKeys]);
  const supportedTierTypes: string[] =
    (data?.account && 'supportedTierTypes' in data.account ? data.account.supportedTierTypes : undefined) ??
    collective?.supportedTierTypes ??
    [];
  const canCreateTickets = supportedTierTypes.includes(TierTypes.TICKET);

  const onTicketsReorder = async (cards: { key: React.Key }[]) => {
    const cardKeys = cards.map(c => c.key);

    setError(null);
    try {
      await editAccountSettings({
        variables: {
          account: { legacyId: collective.id },
          key: TICKETS_ORDER_KEY,
          value: cardKeys,
        },
      });
    } catch (e) {
      setError(getErrorFromGraphqlException(e));
    }
  };

  return (
    <Box my={4}>
      {loading ? (
        <LoadingPlaceholder height={500} width="100%" />
      ) : queryError ? (
        <MessageBoxGraphqlError error={queryError} />
      ) : (
        <div>
          {error && <MessageBoxGraphqlError mb={5} error={error} />}
          {!canCreateTickets && (
            <MessageBox type="info" withIcon mb={4}>
              <FormattedMessage
                defaultMessage="Event tickets are disabled by your fiscal host. Reach out to them for more information."
                id="CRnx3s"
              />
            </MessageBox>
          )}
          <div>
            <AdminContributeCardsContainer
              collective={collective}
              cards={getSortedContributeCards(collective, sortedTickets)}
              CardsContainer={CardsContainer as any}
              enableReordering={true}
              createNewType="TICKET"
              hideCreateNew={!canCreateTickets}
              onTierUpdate={() => refetch()}
              onReorder={onTicketsReorder}
              draggingId={draggingId}
              setDraggingId={setDraggingId}
              isSaving={isSubmitting}
              canEdit
            />
          </div>
        </div>
      )}
    </Box>
  );
};

export default Tickets;
