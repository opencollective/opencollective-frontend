import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import type { IntlShape } from 'react-intl';
import { useIntl } from 'react-intl';

import { isIndividualAccount } from '../../lib/collective';
import { formatCurrency } from '../../lib/currency-utils';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  AuthoredOrdersRootQuery,
  AuthoredOrdersRootQueryVariables,
  MoveAuthoredContributionsMutation,
  MoveAuthoredContributionsMutationVariables,
} from '../../lib/graphql/types/v2/graphql';

import Avatar from '../Avatar';
import { FLAG_COLLECTIVE_PICKER_COLLECTIVE } from '../CollectivePicker';
import CollectivePickerAsync from '../CollectivePickerAsync';
import ConfirmationModal from '../ConfirmationModal';
import Container from '../Container';
import DashboardHeader from '../dashboard/DashboardHeader';
import { Box, Flex } from '../Grid';
import LinkCollective from '../LinkCollective';
import MessageBox from '../MessageBox';
import MessageBoxGraphqlError from '../MessageBoxGraphqlError';
import StyledButton from '../StyledButton';
import StyledCheckbox from '../StyledCheckbox';
import StyledInputField from '../StyledInputField';
import StyledLink from '../StyledLink';
import StyledSelect from '../StyledSelect';
import StyledTag from '../StyledTag';
import { Label, P, Span } from '../Text';
import { useToast } from '../ui/useToast';

import type { PickerAccount, PickerOption } from './types';

const moveOrdersFieldsFragment = gql`
  fragment MoveOrdersFields on Order {
    id
    legacyId
    description
    createdAt
    amount {
      valueInCents
      currency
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
`;

const ordersQuery = gql`
  query AuthoredOrdersRoot($account: AccountReferenceInput!) {
    orders(account: $account, filter: OUTGOING, limit: 100, includeIncognito: true) {
      nodes {
        id
        ...MoveOrdersFields
      }
    }
  }
  ${moveOrdersFieldsFragment}
`;

const moveAuthoredContributionsMutation = gql`
  mutation MoveAuthoredContributions(
    $orders: [OrderReferenceInput!]!
    $fromAccount: AccountReferenceInput!
    $makeIncognito: Boolean
  ) {
    moveOrders(orders: $orders, fromAccount: $fromAccount, makeIncognito: $makeIncognito) {
      id
      ...MoveOrdersFields
    }
  }
  ${moveOrdersFieldsFragment}
`;

type OrderNode = NonNullable<NonNullable<AuthoredOrdersRootQuery['orders']['nodes']>[number]>;

type OrderOption = {
  value: OrderNode;
  label?: string;
};

/** The profile the contributions are moved to: either an account, or the incognito profile of the current account */
type NewFromAccount = PickerAccount & { useIncognitoProfile?: boolean };

const getOrdersOptionsFromData = (intl: IntlShape, data: AuthoredOrdersRootQuery | undefined): OrderOption[] => {
  if (!data?.orders) {
    return [];
  }

  // The API doesn't return null orders in this list
  return (data.orders.nodes as OrderNode[]).map(order => {
    const date = intl.formatDate(order.createdAt);
    const amount = formatCurrency(order.amount.valueInCents, order.amount.currency!, { locale: intl.locale });
    return {
      value: order,
      label: `${date} - ${amount} contribution to @${order.toAccount!.slug} (#${order.legacyId})`,
    };
  });
};

const getCallToAction = (selectedOrdersOptions: ReadonlyArray<OrderOption>, newFromAccount: NewFromAccount | null) => {
  if (newFromAccount?.isIncognito) {
    return `Mark ${selectedOrdersOptions.length} contributions as incognito`;
  } else {
    const base = `Move ${selectedOrdersOptions.length} contributions`;
    return !newFromAccount ? base : `${base} to @${newFromAccount.slug}`;
  }
};

const getToAccountCustomOptions = (fromAccount: PickerAccount | null) => {
  if (!fromAccount) {
    return [];
  }

  // The select is always prefilled with the current account
  const fromAccountOption = { [FLAG_COLLECTIVE_PICKER_COLLECTIVE]: true, value: fromAccount };
  if (!isIndividualAccount(fromAccount)) {
    return [fromAccountOption];
  }

  // Add the incognito profile option for individuals
  const incognitoLabel = `@${fromAccount.slug}'s incognito profile`;
  return [
    fromAccountOption,
    {
      [FLAG_COLLECTIVE_PICKER_COLLECTIVE]: true,
      label: incognitoLabel,
      value: { name: incognitoLabel, useIncognitoProfile: true, isIncognito: true },
    },
  ];
};

const formatOrderOption = (option: OrderOption, intl: IntlShape) => {
  const order = option.value;
  return (
    <Flex alignItems="center" title={order.description ?? undefined}>
      <Avatar collective={order.fromAccount} size={24} />
      <StyledTag fontSize="10px" mx={2} minWidth={75}>
        {intl.formatDate(order.createdAt)}
      </StyledTag>
      <Span fontSize="13px">
        {formatCurrency(order.amount.valueInCents, order.amount.currency!, { locale: intl.locale })} contribution to @
        {order.toAccount!.slug} (#{order.legacyId})
      </Span>
    </Flex>
  );
};

const getOrdersQueryOptions = (selectedProfile: PickerAccount | null) => {
  return {
    skip: !selectedProfile,

    // Picker ids are numeric legacy ids. The query is skipped (with null variables) until a profile is selected
    variables: (selectedProfile
      ? { account: { legacyId: selectedProfile.id as number } }
      : null) as AuthoredOrdersRootQueryVariables,
    fetchPolicy: 'network-only' as const,
  };
};

const MoveAuthoredContributions = () => {
  // Local state and hooks
  const intl = useIntl();
  const { toast } = useToast();
  const [fromAccount, setFromAccount] = React.useState<PickerAccount | null>(null);
  const [newFromAccount, setNewFromAccount] = React.useState<NewFromAccount | null>(null);
  const [hasConfirmationModal, setHasConfirmationModal] = React.useState(false);
  const [hasConfirmed, setHasConfirmed] = React.useState(false);
  const [selectedOrdersOptions, setSelectedOrderOptions] = React.useState<ReadonlyArray<OrderOption>>([]);
  const isValid = Boolean(fromAccount && newFromAccount && selectedOrdersOptions.length);
  const callToAction = getCallToAction(selectedOrdersOptions, newFromAccount);
  const toAccountCustomOptions = React.useMemo(() => getToAccountCustomOptions(fromAccount), [fromAccount]);
  const hasConfirmCheckbox = !newFromAccount?.useIncognitoProfile;

  // GraphQL
  const {
    data,
    loading,
    error: ordersQueryError,
  } = useQuery<AuthoredOrdersRootQuery, AuthoredOrdersRootQueryVariables>(
    ordersQuery,
    getOrdersQueryOptions(fromAccount),
  );
  const allOptions = React.useMemo(() => getOrdersOptionsFromData(intl, data), [intl, data]);
  const [submitMoveContributions] = useMutation<
    MoveAuthoredContributionsMutation,
    MoveAuthoredContributionsMutationVariables
  >(moveAuthoredContributionsMutation);
  const moveContributions = async () => {
    try {
      // Prepare variables
      const ordersInputs = selectedOrdersOptions.map(({ value }) => ({ id: value.id }));
      // The button is disabled until both accounts are selected. Picker ids are numeric legacy ids
      const mutationVariables: MoveAuthoredContributionsMutationVariables = newFromAccount!.useIncognitoProfile
        ? { orders: ordersInputs, fromAccount: { legacyId: fromAccount!.id as number }, makeIncognito: true }
        : { orders: ordersInputs, fromAccount: { legacyId: newFromAccount!.id as number } };

      // Submit
      await submitMoveContributions({ variables: mutationVariables });
      toast({ variant: 'success', title: 'Contributions moved successfully', message: callToAction });

      // Reset form and purge cache
      setHasConfirmationModal(false);
      setFromAccount(null);
      setNewFromAccount(null);
      setSelectedOrderOptions([]);
    } catch (e) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
    }
  };

  if (ordersQueryError) {
    return <MessageBoxGraphqlError error={ordersQueryError} />;
  }

  return (
    <div>
      <DashboardHeader title="Move Authored Contributions" className="mb-10" />
      <StyledInputField htmlFor="fromAccount" label="Account that authored the contribution" flex="1 1">
        {({ id }) => (
          <CollectivePickerAsync
            skipGuests={false}
            inputId={id}
            includeAllVendors
            collective={fromAccount}
            isClearable
            onChange={(option: PickerOption | null) => {
              setFromAccount(option?.value || null);
              setSelectedOrderOptions([]);
              setNewFromAccount(null);
            }}
          />
        )}
      </StyledInputField>

      <Box mt={3}>
        <Flex justifyContent="space-between" alignItems="center" mb={1}>
          <Label fontWeight="normal" htmlFor="contributions">
            Select contributions
          </Label>
          <StyledButton
            buttonSize="tiny"
            buttonStyle="secondary"
            isBorderless
            onClick={() => setSelectedOrderOptions(allOptions)}
            disabled={!fromAccount}
          >
            Select all
          </StyledButton>
        </Flex>
        <StyledSelect
          isLoading={loading}
          options={allOptions}
          value={selectedOrdersOptions}
          inputId="contributions"
          onChange={options => setSelectedOrderOptions(options)}
          isClearable
          isMulti
          closeMenuOnSelect={false}
          isDisabled={!fromAccount}
          truncationThreshold={5}
          formatOptionLabel={option => formatOrderOption(option, intl)}
        />
      </Box>

      <StyledInputField htmlFor="toAccount" label="Move to" flex="1 1" mt={3}>
        {({ id }) => (
          <CollectivePickerAsync
            inputId={id}
            collective={newFromAccount}
            includeAllVendors
            isClearable
            onChange={(option: PickerOption | null) => setNewFromAccount(option?.value || null)}
            disabled={!fromAccount}
            customOptions={toAccountCustomOptions}
            skipGuests={false}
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
          disableSubmit={hasConfirmCheckbox && !hasConfirmed}
          onClose={() => {
            setHasConfirmationModal(false);
            setHasConfirmed(false);
          }}
        >
          <P fontSize="14px" lineHeight="18px">
            You&apos;re about to move the following contributions from{' '}
            <StyledLink as={LinkCollective} collective={fromAccount} openInNewTab /> to{' '}
            <StyledLink as={LinkCollective} collective={newFromAccount} openInNewTab />. Are you sure you want to
            proceed?
          </P>
          <Container maxHeight={300} overflowY="auto" border="1px solid lightgrey" borderRadius="8px" mt={3}>
            {selectedOrdersOptions.map((option, index) => (
              <Container
                key={option.value.id}
                title={option.value.description ?? undefined}
                borderTop={!index ? undefined : '1px solid lightgrey'}
                p={2}
              >
                {formatOrderOption(option, intl)}
              </Container>
            ))}
          </Container>
          {/** We don't need to display this warning when moving to the incognito profile, as it stays under the same account */}
          {hasConfirmCheckbox && (
            <MessageBox type="warning" mt={3}>
              <StyledCheckbox
                name="has-confirmed-move-contributions"
                checked={hasConfirmed}
                onChange={({ checked }) => setHasConfirmed(checked)}
                label={
                  <Span>
                    <strong>Warning</strong>: I understand that the payment methods used for the contributions will be
                    re-affected to the new profile, which must have the permission to use them.
                  </Span>
                }
              />
            </MessageBox>
          )}
        </ConfirmationModal>
      )}
    </div>
  );
};

export default MoveAuthoredContributions;
