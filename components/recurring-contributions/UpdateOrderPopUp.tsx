import React, { Fragment, useEffect, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { themeGet } from '@styled-system/theme-get';
import { first, get, last, startCase } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import INTERVALS from '../../lib/constants/intervals';
import { PAYMENT_METHOD_SERVICE } from '../../lib/constants/payment-methods';
import { AmountTypes } from '../../lib/constants/tiers-types';
import { formatCurrency, roundCentsAmount } from '../../lib/currency-utils';
import { getIntervalFromContributionFrequency } from '../../lib/date-utils';
import { getErrorFromGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import type {
  Currency,
  UpdateOrderMutation,
  UpdateOrderMutationVariables,
  UpdateOrderPopUpTiersQuery,
  UpdateOrderPopUpTiersQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import { DEFAULT_MINIMUM_AMOUNT, DEFAULT_PRESETS } from '../../lib/tier-utils';

import { NewPlatformTipSelector } from '../contribution-flow/NewPlatformTipContainer';
import { PlatformTipOption } from '../contribution-flow/PlatformTipContainer';
import { getTargetTier, PendingTierChangeNotice } from '../contributions/PendingTierChangeNotice';
import FormattedMoneyAmount from '../FormattedMoneyAmount';
import { Box, Flex } from '../Grid';
import I18nFormatters from '../I18nFormatters';
import InputAmount from '../InputAmount';
import LoadingPlaceholder from '../LoadingPlaceholder';
import PayWithPaypalButton from '../PayWithPaypalButton';
import StyledButton from '../StyledButton';
import StyledHr from '../StyledHr';
import StyledRadioList from '../StyledRadioList';
import StyledSelect from '../StyledSelect';
import { P } from '../Text';
import { useToast } from '../ui/useToast';

import { getSubscriptionStartDate } from './AddPaymentMethod';
import type { RecurringContributionOrder } from './types';

const TierBox = styled(Flex)`
  border-top: 1px solid ${themeGet('colors.black.300')};
`;

const messages = defineMessages({
  customTier: {
    id: 'ContributionType.Custom',
    defaultMessage: 'Custom contribution',
  },
});

const updateOrderMutation = gql`
  mutation UpdateOrder(
    $order: OrderReferenceInput!
    $amount: AmountInput
    $platformTipAmount: AmountInput
    $tier: TierReferenceInput
    $paypalSubscriptionId: String
  ) {
    updateOrder(
      order: $order
      amount: $amount
      platformTipAmount: $platformTipAmount
      tier: $tier
      paypalSubscriptionId: $paypalSubscriptionId
    ) {
      id
      status
      frequency
      amount {
        value
        currency
      }
      totalAmount {
        value
        valueInCents
        currency
      }
      platformTipAmount {
        value
        valueInCents
        currency
      }
      tier {
        id
        name
      }
      nextChargeDate
      pendingTierChange {
        requestedAt
        tier {
          id
          name
        }
      }
    }
  }
`;

export const tiersQuery = gql`
  query UpdateOrderPopUpTiers($slug: String!) {
    account(slug: $slug) {
      id
      slug
      name
      type
      currency
      settings
      ... on AccountWithContributions {
        tiers {
          nodes {
            id
            name
            interval
            amount {
              value
              valueInCents
              currency
            }
            minimumAmount {
              value
              valueInCents
              currency
            }
            amountType
            presets
          }
        }
      }
    }
  }
`;

// TODO: internationalize me
const OTHER_LABEL = 'Other';

type AmountOption = { label: string; value: number | null };

type ContributeOption = {
  key: string;
  title: string;
  flexible: boolean;
  amount: number;
  id: string | null;
  currency: Currency;
  interval?: string | null;
  presets: number[] | null;
  minimumAmount: number;
  isCustom?: boolean;
};

type TiersAccount = Extract<NonNullable<UpdateOrderPopUpTiersQuery['account']>, { __typename?: 'Collective' }>;
type QueriedTier = NonNullable<NonNullable<TiersAccount['tiers']['nodes']>[number]>;
/** The schema allows amounts without value or currency, but the API sets them for the tier amount types using them */
type UpdateOrderTier = QueriedTier & {
  amount: { valueInCents: number; currency: Currency };
  minimumAmount: { valueInCents: number };
};

type OrderToUpdate = Pick<RecurringContributionOrder, 'id' | 'amount' | 'platformTipAmount'>;

type OrderToSelectOptionsFor = Pick<
  RecurringContributionOrder,
  'id' | 'amount' | 'frequency' | 'tier' | 'pendingTierChange'
>;

export const useUpdateOrder = ({ contribution, onSuccess }: { contribution: OrderToUpdate; onSuccess: () => void }) => {
  const { toast } = useToast();
  const [submitUpdateOrder, { loading }] = useMutation<UpdateOrderMutation, UpdateOrderMutationVariables>(
    updateOrderMutation,
  );
  return {
    isSubmittingOrder: loading,
    updateOrder: async (
      selectedTier: { id?: string | null } | null | undefined,
      selectedAmountOption: AmountOption,
      inputAmountValue: number | null,
      paypalSubscriptionId: string | null | undefined = null,
      platformTipAmount: number | null = null,
    ) => {
      try {
        const result = await submitUpdateOrder({
          variables: {
            order: { id: contribution.id },
            paypalSubscriptionId,
            amount: {
              valueInCents: selectedAmountOption.label === OTHER_LABEL ? inputAmountValue : selectedAmountOption.value,
            },
            tier: {
              id: selectedTier?.id || null,
              isCustom: !selectedTier,
            },
            platformTipAmount:
              platformTipAmount === null
                ? undefined
                : {
                    valueInCents: platformTipAmount,
                    currency: contribution.platformTipAmount?.currency || contribution.amount.currency,
                  },
          },
        });
        const updatedOrder = result.data?.updateOrder;
        const pendingTier = updatedOrder?.pendingTierChange?.tier;
        toast({
          variant: 'success',
          message: pendingTier ? (
            <FormattedMessage
              defaultMessage="Your recurring contribution has been <strong>updated</strong>. You will move to {tierName} after your next payment at the new amount."
              id="subscription.updatedWithPendingTier"
              values={{ ...I18nFormatters, tierName: pendingTier.name }}
            />
          ) : (
            <FormattedMessage
              id="subscription.createSuccessUpdated"
              defaultMessage="Your recurring contribution has been <strong>updated</strong>."
              values={I18nFormatters}
            />
          ),
        });
        onSuccess();
      } catch (error) {
        const errorMsg = getErrorFromGraphqlException(error).message;
        toast({ variant: 'error', message: errorMsg });
        return false;
      }
    },
  };
};

export const useUpdatePlatformTip = ({
  contribution,
  onSuccess,
}: {
  contribution: OrderToUpdate;
  onSuccess: () => void;
}) => {
  const { toast } = useToast();
  const [submitUpdateOrder, { loading }] = useMutation<UpdateOrderMutation, UpdateOrderMutationVariables>(
    updateOrderMutation,
  );
  return {
    isSubmittingPlatformTip: loading,
    updatePlatformTip: async (platformTipAmount: number, paypalSubscriptionId: string | null | undefined = null) => {
      try {
        await submitUpdateOrder({
          variables: {
            order: { id: contribution.id },
            paypalSubscriptionId,
            platformTipAmount: {
              valueInCents: platformTipAmount,
              currency: contribution.platformTipAmount?.currency || contribution.amount.currency,
            },
          },
        });
        toast({
          variant: 'success',
          message: (
            <FormattedMessage
              defaultMessage="Your recurring contribution platform tip has been <strong>updated</strong>."
              id="34nbee"
              values={I18nFormatters}
            />
          ),
        });
        onSuccess();
      } catch (error) {
        const errorMsg = getErrorFromGraphqlException(error).message;
        toast({ variant: 'error', message: errorMsg });
        return false;
      }
    },
  };
};

export const getPlatformTipOptionFromAmount = (value: number, amount: number, currency: Currency) => {
  if (!value) {
    return PlatformTipOption.OTHER;
  }

  const matchingPreset = [
    { option: PlatformTipOption.TEN_PERCENT, percent: 0.1 },
    { option: PlatformTipOption.FIFTEEN_PERCENT, percent: 0.15 },
    { option: PlatformTipOption.TWENTY_PERCENT, percent: 0.2 },
  ].find(({ percent }) => value === roundCentsAmount(percent * amount, currency));

  return matchingPreset?.option || PlatformTipOption.OTHER;
};

const getTierAmountOptions = (
  selectedTier: ContributeOption | null | undefined,
  contribution: OrderToSelectOptionsFor,
  locale: string,
): AmountOption[] => {
  const currency = contribution.amount.currency;
  const buildOptionFromAmount = (amount: number) => ({
    label: formatCurrency(amount, currency, { locale }),
    value: amount,
  });
  if (selectedTier && !selectedTier?.flexible) {
    return [buildOptionFromAmount(selectedTier.amount)];
  } else {
    // TODO: use getTierPresets from tier-utils
    const presets = selectedTier?.presets || DEFAULT_PRESETS;
    const otherValue = null; // The way it's currently implemented, it doesn't need a value
    return [...presets.map(buildOptionFromAmount), { label: OTHER_LABEL, value: otherValue }];
  }
};

const getContributeOptions = (
  intl: IntlShape,
  contribution: OrderToSelectOptionsFor,
  tiers: UpdateOrderTier[] | null | undefined,
  disableCustomContributions: boolean,
) => {
  const tierOptions: ContributeOption[] = (tiers || [])
    .filter(tier => tier.interval !== null)
    .map(tier => ({
      key: `${contribution.id}-tier-${tier.id}`,
      title: tier.name!, // Tiers have a name
      flexible: tier.amountType === AmountTypes.FLEXIBLE,
      amount: tier.amountType === AmountTypes.FLEXIBLE ? tier.minimumAmount.valueInCents : tier.amount.valueInCents,
      id: tier.id,
      currency: tier.amount.currency,
      interval: tier.interval,
      presets: tier.presets as number[] | null, // The list has no null entries
      minimumAmount:
        tier.amountType === AmountTypes.FLEXIBLE ? tier.minimumAmount.valueInCents : DEFAULT_MINIMUM_AMOUNT,
    }));
  if (!disableCustomContributions) {
    tierOptions.unshift({
      key: `${contribution.id}-custom-tier`,
      title: intl.formatMessage(messages.customTier),
      flexible: true,
      amount: DEFAULT_MINIMUM_AMOUNT,
      id: null,
      currency: contribution.amount.currency,
      interval: contribution.frequency.toLowerCase().slice(0, -2),
      presets: DEFAULT_PRESETS,
      minimumAmount: DEFAULT_MINIMUM_AMOUNT,
      isCustom: true,
    });
  }
  return tierOptions;
};

const geSelectedContributeOption = (
  contribution: Pick<RecurringContributionOrder, 'tier' | 'pendingTierChange'>,
  tiersOptions: ContributeOption[],
) => {
  const defaultContribution =
    tiersOptions.find(option => option.isCustom) || tiersOptions.find(option => option.interval);
  // An upgrade waiting for a payment is what the contributor last chose
  const targetTier = getTargetTier(contribution);
  if (!targetTier) {
    return defaultContribution;
  } else {
    // for some collectives if a tier has been deleted it won't have moved the contribution
    // to the custom 'null' tier so we have to check for that
    const matchedTierOption = tiersOptions.find(option => option.id === targetTier.id);
    return !matchedTierOption ? defaultContribution : matchedTierOption;
  }
};

export const useContributeOptions = (
  order: OrderToSelectOptionsFor,
  tiers: UpdateOrderTier[] | null | undefined,
  tiersLoading: boolean,
  disableCustomContributions: boolean,
) => {
  const intl = useIntl();
  const [loading, setLoading] = useState(true);
  const [selectedContributeOption, setSelectedContributeOption] = useState<ContributeOption | null>(null);
  const [amountOptions, setAmountOptions] = useState<AmountOption[] | null>(null);
  const [selectedAmountOption, setSelectedAmountOption] = useState<AmountOption | null>(null);
  const [inputAmountValue, setInputAmountValue] = useState<number | null>(null);

  const contributeOptions = React.useMemo(() => {
    return getContributeOptions(intl, order, tiers, disableCustomContributions);
  }, [intl, order, tiers, disableCustomContributions]);

  if (contributeOptions.length === 0) {
    throw new Error('Could not compute at least one contribution option.');
  }

  if (contributeOptions && !selectedContributeOption && !tiersLoading) {
    const selectedContribution = geSelectedContributeOption(order, contributeOptions);
    if (!selectedContribution) {
      throw new Error('Could not compute a selected contribution option.');
    }
    setSelectedContributeOption(selectedContribution);
    setLoading(false);
  }

  useEffect(() => {
    if (selectedContributeOption !== null) {
      const options = getTierAmountOptions(selectedContributeOption, order, intl.locale);
      setAmountOptions(options);

      let option: AmountOption | undefined;
      if ((selectedContributeOption.id || null) !== (getTargetTier(order)?.id || null)) {
        // Just pick first if tier is different than current one
        option = first(options);
      } else {
        // Find one of the presets, or default to the last one which is supposed to be "Other" by convention
        option = options.find(option => option.value === order.amount.valueInCents) || last(options);
      }
      // There is always at least one option
      setSelectedAmountOption(option!);
      setInputAmountValue(option!.value || order.amount.valueInCents);
    }
  }, [selectedContributeOption]);

  return {
    loading,
    contributeOptions,
    amountOptions,
    selectedContributeOption,
    selectedAmountOption,
    inputAmountValue,
    setSelectedContributeOption,
    setSelectedAmountOption,
    setInputAmountValue,
  };
};

export const ContributionInterval = ({
  tier,
  contribution,
}: {
  tier: { id: string | null; interval?: string | null };
  contribution: Pick<RecurringContributionOrder, 'tier' | 'frequency'>;
}) => {
  const isActiveTier = contribution.tier?.id && contribution.tier.id === tier.id;
  let interval: string | null = null;

  if (isActiveTier) {
    interval = getIntervalFromContributionFrequency(contribution.frequency);
  } else if (tier?.interval === INTERVALS.flexible) {
    // TODO: We should ideally have a select for that
    interval = getIntervalFromContributionFrequency(contribution.frequency) || INTERVALS.month;
  } else if (tier?.interval && tier.interval !== INTERVALS.flexible) {
    interval = tier.interval;
  }

  // Show message only if there's an active interval
  if (interval) {
    return (
      <P fontSize="12px" fontWeight="500">
        <FormattedMessage
          id="tier.interval"
          defaultMessage="per {interval, select, month {month} year {year} other {}}"
          values={{ interval }}
        />
      </P>
    );
  } else {
    return null;
  }
};

type PopUpProps = {
  contribution: RecurringContributionOrder;
  onCloseEdit: () => void;
};

const UpdateOrderPopUp = ({ contribution, onCloseEdit }: PopUpProps) => {
  // GraphQL mutations and queries
  const queryVariables = { slug: contribution.toAccount.slug };
  const { data, loading: tiersLoading } = useQuery<UpdateOrderPopUpTiersQuery, UpdateOrderPopUpTiersQueryVariables>(
    tiersQuery,
    { variables: queryVariables },
  );

  // state management
  const { locale } = useIntl();
  const { toast } = useToast();
  const { isSubmittingOrder, updateOrder } = useUpdateOrder({ contribution, onSuccess: onCloseEdit });
  const tiers = get(data, 'account.tiers.nodes', null) as UpdateOrderTier[] | null; // The list has no null entries
  const disableCustomContributions = get(data, 'account.settings.disableCustomContributions', false);
  const contributeOptionsState = useContributeOptions(contribution, tiers, tiersLoading, disableCustomContributions);
  const {
    amountOptions,
    inputAmountValue,
    contributeOptions,
    selectedContributeOption,
    selectedAmountOption,
    setInputAmountValue,
    setSelectedContributeOption,
  } = contributeOptionsState;
  const selectedTier = selectedContributeOption?.isCustom ? null : selectedContributeOption;
  const isPaypal = contribution.paymentMethod!.service === PAYMENT_METHOD_SERVICE.PAYPAL;
  const newAmount = selectedAmountOption?.label === OTHER_LABEL ? inputAmountValue : selectedAmountOption?.value;
  const newTotalAmount = newAmount! + (contribution.platformTipAmount?.valueInCents || 0);

  // When we change the amount option (One of the presets or Other)
  const setSelectedAmountOption = ({ label, value }: AmountOption) => {
    // Always set "Other" input value to the last one selected
    // "Other" itself doesn't have a pre-defined value
    if (label !== OTHER_LABEL) {
      setInputAmountValue(value);
    }
    contributeOptionsState.setSelectedAmountOption({ label, value });
  };

  return (
    <Fragment>
      <Flex width={1} alignItems="center" justifyContent="center" minHeight={50} px={3}>
        <P my={2} fontSize="12px" textTransform="uppercase" color="black.700">
          <FormattedMessage defaultMessage="Update contribution amount" id="HpWk9J" />
        </P>
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" mx={2} />
        </Flex>
      </Flex>
      <PendingTierChangeNotice
        className="mx-4 mb-2"
        pendingTierChange={contribution.pendingTierChange}
        nextChargeDate={contribution.nextChargeDate}
      />
      {tiersLoading || contributeOptionsState.loading ? (
        <LoadingPlaceholder height={100} />
      ) : (
        <StyledRadioList
          id="ContributionTier"
          name={`${contribution.id}-ContributionTier`}
          keyGetter="key"
          options={contributeOptions}
          onChange={({ value }) => setSelectedContributeOption(value)}
          value={selectedContributeOption?.key}
        >
          {({
            radio,
            checked,
            value: { id, title, subtitle, amount, flexible, currency, interval, minimumAmount },
          }) => (
            <TierBox minHeight={50} py={2} px={3} bg="white.full" data-cy="recurring-contribution-tier-box">
              <Flex alignItems="center">
                <Box as="span" mr={3} flexWrap="wrap">
                  {radio}
                </Box>
                <Flex flexDirection="column">
                  <P fontWeight={subtitle ? 600 : 400} color="black.900">
                    {startCase(title)}
                  </P>
                  {checked && flexible ? (
                    <Fragment>
                      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/click-events-have-key-events */}
                      <div onClick={e => e.preventDefault()}>
                        <StyledSelect
                          inputId={`tier-amount-select-${contribution.id}`}
                          data-cy="tier-amount-select"
                          onChange={(option: AmountOption | null) => setSelectedAmountOption(option!)}
                          value={selectedAmountOption}
                          // The options are set with the selected option, which is what `checked` is about
                          options={amountOptions!}
                          my={2}
                          minWidth={150}
                          isSearchable={false}
                        />
                      </div>
                      <ContributionInterval contribution={contribution} tier={{ id, interval }} />
                      {selectedAmountOption?.label === OTHER_LABEL && (
                        <Flex flexDirection="column">
                          <P fontSize="12px" fontWeight="600" my={2}>
                            <FormattedMessage id="RecurringContributions.customAmount" defaultMessage="Custom amount" />
                          </P>
                          <Box>
                            <InputAmount
                              type="number"
                              data-cy="recurring-contribution-custom-amount-input"
                              currency={currency}
                              value={inputAmountValue}
                              onChange={setInputAmountValue}
                              min={DEFAULT_MINIMUM_AMOUNT}
                            />
                          </Box>
                          <P fontSize="12px" fontWeight="600" my={2}>
                            <FormattedMessage
                              defaultMessage="Min. amount: {minAmount}"
                              id="RecurringContributions.minAmount"
                              values={{
                                minAmount: formatCurrency(minimumAmount, currency, { locale }),
                              }}
                            />
                          </P>
                        </Flex>
                      )}
                    </Fragment>
                  ) : (
                    <Fragment>
                      {flexible && (
                        <P fontSize="12px" fontWeight={400} lineHeight="18px" color="black.500">
                          <FormattedMessage id="ContributeTier.StartsAt" defaultMessage="Starts at" />
                        </P>
                      )}
                      <P fontWeight={400} color="black.900">
                        <FormattedMoneyAmount amount={amount} interval={interval.toLowerCase()} currency={currency} />
                      </P>
                    </Fragment>
                  )}
                </Flex>
              </Flex>
            </TierBox>
          )}
        </StyledRadioList>
      )}
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center">
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" />
        </Flex>
      </Flex>
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center" minHeight={50}>
        <StyledButton buttonSize="tiny" minWidth={75} onClick={onCloseEdit} height={25} mr={2}>
          <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
        </StyledButton>
        {isPaypal && selectedAmountOption ? (
          <PayWithPaypalButton
            order={contribution}
            isLoading={!selectedAmountOption}
            isSubmitting={isSubmittingOrder}
            totalAmount={newTotalAmount}
            currency={contribution.amount.currency}
            interval={
              selectedContributeOption?.interval || getIntervalFromContributionFrequency(contribution.frequency)
            }
            host={contribution.toAccount.host}
            collective={contribution.toAccount}
            tier={selectedTier}
            style={{ height: 25, size: 'small' }}
            subscriptionStartDate={getSubscriptionStartDate(contribution)}
            onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
            onSuccess={({ subscriptionId }: { subscriptionId?: string }) =>
              updateOrder(selectedTier, selectedAmountOption, inputAmountValue, subscriptionId)
            }
          />
        ) : (
          <StyledButton
            height={25}
            minWidth={75}
            buttonSize="tiny"
            buttonStyle="secondary"
            loading={isSubmittingOrder}
            data-cy="recurring-contribution-update-order-button"
            // The options are selected once the list is loaded
            onClick={() => updateOrder(selectedTier, selectedAmountOption!, inputAmountValue)}
          >
            <FormattedMessage id="actions.update" defaultMessage="Update" />
          </StyledButton>
        )}
      </Flex>
    </Fragment>
  );
};

export const UpdatePlatformTipPopUp = ({ contribution, onCloseEdit }: PopUpProps) => {
  const { toast } = useToast();
  const orderAmount = contribution.amount.valueInCents;
  const orderCurrency = contribution.amount.currency;
  const storedTipAmount = contribution.platformTipAmount?.valueInCents || 0;
  const [tipAmount, setTipAmount] = useState(storedTipAmount);
  const [selectedTipOption, setSelectedTipOption] = useState(() =>
    getPlatformTipOptionFromAmount(storedTipAmount, orderAmount, orderCurrency),
  );
  // If the contribution amount changes under the popup (e.g. after editing the amount and
  // refetching), reset to the freshly-fetched tip so the selected percentage can't stay stale —
  // otherwise the still-highlighted preset becomes a no-op click that keeps the old tip.
  const prevOrderAmountRef = React.useRef(orderAmount);
  useEffect(() => {
    if (prevOrderAmountRef.current !== orderAmount) {
      prevOrderAmountRef.current = orderAmount;
      setTipAmount(storedTipAmount);
      setSelectedTipOption(getPlatformTipOptionFromAmount(storedTipAmount, orderAmount, orderCurrency));
    }
  }, [orderAmount, storedTipAmount, orderCurrency]);
  const { isSubmittingPlatformTip, updatePlatformTip } = useUpdatePlatformTip({ contribution, onSuccess: onCloseEdit });
  const isPaypal = contribution.paymentMethod!.service === PAYMENT_METHOD_SERVICE.PAYPAL;
  const totalAmount = contribution.totalAmount.valueInCents - storedTipAmount + tipAmount;

  return (
    <Fragment>
      <Flex width={1} alignItems="center" justifyContent="center" minHeight={50} px={3}>
        <P my={2} fontSize="12px" textTransform="uppercase" color="black.700">
          <FormattedMessage defaultMessage="Update platform tip amount" id="rU2A5H" />
        </P>
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" mx={2} />
        </Flex>
      </Flex>
      <Box px={3} py={2}>
        <NewPlatformTipSelector
          amount={contribution.amount.valueInCents}
          collectiveName={contribution.toAccount.name}
          currency={contribution.platformTipAmount?.currency || contribution.amount.currency}
          selectedOption={selectedTipOption}
          showHeader={false}
          showOptOut={false}
          disableAmountSync
          value={tipAmount}
          onChange={(selectedOption, value) => {
            setSelectedTipOption(selectedOption);
            // `Number.isFinite` is only true for numbers
            setTipAmount(Number.isFinite(value) ? (value as number) : 0);
          }}
        />
      </Box>
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center">
        <Flex flexGrow={1} alignItems="center">
          <StyledHr width="100%" />
        </Flex>
      </Flex>
      <Flex flexGrow={1 / 4} width={1} alignItems="center" justifyContent="center" minHeight={50}>
        <StyledButton buttonSize="tiny" minWidth={75} onClick={onCloseEdit} height={25} mr={2}>
          <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
        </StyledButton>
        {isPaypal ? (
          <PayWithPaypalButton
            order={contribution}
            isSubmitting={isSubmittingPlatformTip}
            totalAmount={totalAmount}
            currency={contribution.amount.currency}
            interval={getIntervalFromContributionFrequency(contribution.frequency)}
            host={contribution.toAccount.host}
            collective={contribution.toAccount}
            tier={contribution.tier}
            style={{ height: 25, size: 'small' }}
            subscriptionStartDate={getSubscriptionStartDate(contribution)}
            onError={(e: { message: string }) => toast({ variant: 'error', title: e.message })}
            onSuccess={({ subscriptionId }: { subscriptionId?: string }) =>
              updatePlatformTip(tipAmount, subscriptionId)
            }
          />
        ) : (
          <StyledButton
            height={25}
            minWidth={75}
            buttonSize="tiny"
            buttonStyle="secondary"
            loading={isSubmittingPlatformTip}
            data-cy="recurring-contribution-update-platform-tip-button"
            onClick={() => updatePlatformTip(tipAmount)}
          >
            <FormattedMessage id="actions.update" defaultMessage="Update" />
          </StyledButton>
        )}
      </Flex>
    </Fragment>
  );
};

export default UpdateOrderPopUp;
