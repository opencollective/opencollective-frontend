import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { useIntl } from 'react-intl';

import { formatCurrency } from '../../lib/currency-utils';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  MoveContributionsTiersQuery,
  MoveContributionsTiersQueryVariables,
  MoveReceivedContributionsMutation,
  MoveReceivedContributionsMutationVariables,
  OrdersPickerSearchQuery,
} from '../../lib/graphql/types/v2/graphql';

import Avatar from '../Avatar';
import CollectivePickerAsync from '../CollectivePickerAsync';
import ConfirmationModal from '../ConfirmationModal';
import Container from '../Container';
import DashboardHeader from '../dashboard/DashboardHeader';
import { Flex } from '../Grid';
import Link from '../Link';
import OrdersPickerAsync from '../OrdersPickerAsync';
import StyledButton from '../StyledButton';
import StyledInputField from '../StyledInputField';
import StyledLink from '../StyledLink';
import StyledSelect from '../StyledSelect';
import StyledTag from '../StyledTag';
import { P, Span } from '../Text';
import { useToast } from '../ui/useToast';

import type { PickerAccount, PickerOption } from './types';

const moveReceivedContributionsMutation = gql`
  mutation MoveReceivedContributions($orders: [OrderReferenceInput!]!, $tier: TierReferenceInput) {
    moveOrders(orders: $orders, tier: $tier) {
      id
      legacyId
      description
      createdAt
      amount {
        valueInCents
        currency
      }
      tier {
        id
        legacyId
      }
      fromAccount {
        id
        name
        slug
        isIncognito
        imageUrl(height: 48)
        ... on Individual {
          isGuest
        }
      }
      toAccount {
        id
        slug
        name
      }
    }
  }
`;

const accountTiersQuery = gql`
  query MoveContributionsTiers($accountSlug: String!) {
    account(slug: $accountSlug) {
      id
      settings
      ... on AccountWithContributions {
        tiers {
          nodes {
            id
            legacyId
            slug
            name
          }
        }
      }
    }
  }
`;

type MoveAccount = PickerAccount;

type MoveTier = NonNullable<
  NonNullable<
    Extract<NonNullable<MoveContributionsTiersQuery['account']>, { tiers: unknown }>['tiers']['nodes']
  >[number]
>;

type TierOption = { value: MoveTier | 'custom'; label: string };

type OrderOption = {
  value: NonNullable<NonNullable<OrdersPickerSearchQuery['orders']['nodes']>[number]> & {
    // Not selected by the query, so the avatar below always gets undefined
    receiverAccount?: Record<string, unknown>;
  };
};

const getCallToAction = (selectedOrdersOptions: ReadonlyArray<OrderOption>, newTier: MoveTier | 'custom' | null) => {
  const base = `Move ${selectedOrdersOptions.length} contributions`;
  if (newTier === 'custom') {
    return `${base} to the "custom contribution" tier`;
  } else {
    return !newTier ? base : `${base} to "${newTier.name}" (#${newTier.legacyId})`;
  }
};

const getTierOption = (tier: MoveTier): TierOption => {
  return { value: tier, label: `#${tier.legacyId} - ${tier.name}` };
};

const getTiersOptions = (
  tiers: Array<MoveTier | null> | null | undefined,
  accountSettings: { disableCustomContributions?: boolean } | null | undefined,
): TierOption[] => {
  if (!tiers) {
    return [];
  }

  // The API doesn't return null tiers in this list
  const tiersOptions = (tiers as MoveTier[]).map(getTierOption);
  if (!accountSettings?.disableCustomContributions) {
    tiersOptions.unshift({ value: 'custom', label: 'Custom contribution' });
  }

  return tiersOptions;
};

const MoveReceivedContributions = () => {
  // Local state and hooks
  const intl = useIntl();
  const { toast } = useToast();
  const [receiverAccount, setReceiverAccount] = React.useState<MoveAccount | null>(null);
  const [hasConfirmationModal, setHasConfirmationModal] = React.useState(false);
  const [selectedOrdersOptions, setSelectedOrderOptions] = React.useState<ReadonlyArray<OrderOption>>([]);
  const [newTier, setNewTier] = React.useState<MoveTier | 'custom' | null>(null);
  const isValid = Boolean(receiverAccount && selectedOrdersOptions.length && newTier);
  const callToAction = getCallToAction(selectedOrdersOptions, newTier);

  // Fetch tiers
  // The query is skipped until an account is selected
  const tiersQueryVariables = { accountSlug: receiverAccount?.slug as string };
  const tiersQueryOptions = { skip: !receiverAccount, variables: tiersQueryVariables };
  const { data: tiersData, loading: tiersLoading } = useQuery<
    MoveContributionsTiersQuery,
    MoveContributionsTiersQueryVariables
  >(accountTiersQuery, tiersQueryOptions);
  const tiersAccount = tiersData?.account;
  const tiersNodes = tiersAccount && 'tiers' in tiersAccount ? tiersAccount.tiers?.nodes : undefined;
  const accountSettings = tiersAccount?.settings;
  const tiersOptions = React.useMemo(() => getTiersOptions(tiersNodes, accountSettings), [tiersNodes, accountSettings]);

  // Move contributions mutation
  const [submitMoveContributions] = useMutation<
    MoveReceivedContributionsMutation,
    MoveReceivedContributionsMutationVariables
  >(moveReceivedContributionsMutation);
  const moveContributions = async () => {
    try {
      // Prepare variables
      const ordersInputs = selectedOrdersOptions.map(({ value }) => ({ id: value.id }));
      // The button is disabled until a tier is selected
      const mutationVariables: MoveReceivedContributionsMutationVariables = {
        orders: ordersInputs,
        tier: newTier === 'custom' ? { isCustom: true } : { id: newTier!.id },
      };

      // Submit
      await submitMoveContributions({ variables: mutationVariables });
      toast({ variant: 'success', title: 'Contributions moved successfully', message: callToAction });
      // Reset form and purge cache
      setHasConfirmationModal(false);
      setReceiverAccount(null);
      setNewTier(null);
      setSelectedOrderOptions([]);
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
    }
  };

  return (
    <div>
      <DashboardHeader title="Move Received Contributions" className="mb-10" />
      <StyledInputField htmlFor="receiverAccount" label="Account that received the contributions" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            collective={receiverAccount}
            skipGuests={false}
            includeArchived
            isClearable
            onChange={(option: PickerOption | null) => {
              setReceiverAccount(option?.value || null);
              setSelectedOrderOptions([]);
              setNewTier(null);
            }}
          />
        )}
      </StyledInputField>

      <StyledInputField htmlFor="contributions" label="Select contributions" flex="1 1" mt={3}>
        {({ id }) => (
          <OrdersPickerAsync
            value={selectedOrdersOptions}
            inputId={id}
            // The picker is multi-select: it passes the list of selected options
            onChange={options => setSelectedOrderOptions(options as ReadonlyArray<OrderOption>)}
            disabled={!receiverAccount}
            closeMenuOnSelect={false}
            account={receiverAccount}
            filter="INCOMING"
            includeIncognito
            isMulti
            isClearable
          />
        )}
      </StyledInputField>

      <StyledInputField htmlFor="tier" label="Select destination tier" flex="1 1" mt={3}>
        {({ id }) => (
          <StyledSelect
            inputId={id}
            disabled={!tiersData}
            isLoading={tiersLoading}
            onChange={(option: TierOption | null) => setNewTier(option!.value)}
            options={tiersOptions}
            value={!newTier || newTier === 'custom' ? null : getTierOption(newTier)}
          />
        )}
      </StyledInputField>

      <StyledButton
        mt={4}
        width="100%"
        buttonStyle="primary"
        disabled={!isValid}
        onClick={() => setHasConfirmationModal(true)}
      >
        {callToAction}
      </StyledButton>

      {hasConfirmationModal && (
        <ConfirmationModal
          header={callToAction}
          continueHandler={moveContributions}
          onClose={() => setHasConfirmationModal(false)}
        >
          <P>
            You&apos;re about to move {selectedOrdersOptions.length} orders to{' '}
            {newTier === 'custom' ? (
              'the custom contribution tier'
            ) : (
              <StyledLink
                as={Link}
                href={`/${receiverAccount!.slug}/contribute/${newTier!.slug}-${newTier!.legacyId}`}
                openInNewTab
              >
                {newTier!.name} (#{newTier!.legacyId})
              </StyledLink>
            )}
            .
          </P>
          <Container maxHeight={300} overflowY="auto" border="1px solid lightgrey" borderRadius="8px" mt={3}>
            {selectedOrdersOptions.map(({ value: order }, index) => (
              <Container
                key={order.id}
                title={order.description ?? undefined}
                borderTop={!index ? undefined : '1px solid lightgrey'}
                p={2}
              >
                <Flex alignItems="center" title={order.description ?? undefined}>
                  <Avatar collective={order.receiverAccount} size={24} />
                  <StyledTag fontSize="10px" mx={2} minWidth={75}>
                    #{order.legacyId}
                  </StyledTag>
                  <Flex flexDirection="column">
                    <Span fontSize="13px">
                      {intl.formatDate(order.createdAt)}
                      {' - '}
                      {formatCurrency(order.amount.valueInCents, order.amount.currency!, {
                        locale: intl.locale,
                      })}{' '}
                      contribution to @{order.toAccount!.slug}
                    </Span>
                    <Span fontSize="13px">
                      Current tier:{' '}
                      {order.tier ? (
                        <StyledLink
                          as={Link}
                          href={`/${order.toAccount!.slug}/contribute/${order.tier.slug}-${order.tier.legacyId}`}
                          openInNewTab
                        >
                          {order.tier.name}
                        </StyledLink>
                      ) : (
                        'Custom contribution'
                      )}
                    </Span>
                  </Flex>
                </Flex>
              </Container>
            ))}
          </Container>
        </ConfirmationModal>
      )}
    </div>
  );
};

export default MoveReceivedContributions;
