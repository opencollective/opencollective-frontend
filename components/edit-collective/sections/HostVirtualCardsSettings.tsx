import React, { Fragment } from 'react';
import { useMutation } from '@apollo/client';
import { Info } from '@styled-icons/feather/Info';
import { get } from 'lodash-es';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { gql } from '../../../lib/graphql/helpers';
import { ALL_VIRTUAL_CARD_LIMIT_INTERVALS, VirtualCardLimitIntervalI18n } from '../../../lib/virtual-cards/constants';
import type {
  DashboardAccountSettingsQuery,
  UpdateAccountSettingsMutation,
  UpdateAccountSettingsMutationVariables,
} from '@/lib/graphql/types/v2/graphql';

import { Box, Flex } from '../../Grid';
import InputField from '../../InputField';
import RichTextEditor from '../../RichTextEditor';
import StyledButton from '../../StyledButton';
import StyledCheckbox from '../../StyledCheckbox';
import StyledInput from '../../StyledInput';
import StyledInputField from '../../StyledInputField';
import StyledTooltip from '../../StyledTooltip';
import { P, Span } from '../../Text';
import { useToast } from '../../ui/useToast';
import { StripeVirtualCardComplianceStatement } from '../../virtual-cards/StripeVirtualCardComplianceStatement';

import SettingsSectionTitle from './SettingsSectionTitle';

const VIRTUAL_CARDS_POLICY_MAX_LENGTH = 3000; // 600 words * 5 characters average length word

const updateAccountSettingsMutation = gql`
  mutation UpdateAccountSettings($account: AccountReferenceInput!, $key: AccountSettingsKey!, $value: JSON!) {
    editAccountSetting(account: $account, key: $key, value: $value) {
      id
      legacyId
      type
      isActive
      settings
    }
  }
`;

const messages = defineMessages({
  'policy.placeholder': {
    id: 'Host.VirtualCards.Policy.Placeholder',
    defaultMessage: 'E.g. deadlines to submit receipts, allowed charges, limits, or who to contact with questions.',
  },
});

type HostVirtualCardsProps = {
  collective: Pick<NonNullable<DashboardAccountSettingsQuery['account']>, 'id' | 'settings'>;
};

type VirtualCardsSettings = {
  policy?: string;
  allowedSpendingLimitIntervals?: Record<string, boolean>;
};

const HostVirtualCards = (props: HostVirtualCardsProps) => {
  const { formatMessage } = useIntl();
  const { toast } = useToast();

  const [updateAccountSetting, { loading: updateLoading }] = useMutation<
    UpdateAccountSettingsMutation,
    UpdateAccountSettingsMutationVariables
  >(updateAccountSettingsMutation, {
    onError: e => {
      toast({
        variant: 'error',
        message: (
          <FormattedMessage
            id="Host.VirtualCards.Settings.Error"
            defaultMessage="Error updating setting: {error}"
            values={{
              error: e.message,
            }}
          />
        ),
      });
    },
    // update cache from v1 gql request
    update(cache, result) {
      if (!result.data?.editAccountSetting?.settings) {
        return;
      }

      cache.modify({
        id: `Organization:${result.data.editAccountSetting.legacyId}`,
        fields: {
          settings() {
            return result.data!.editAccountSetting!.settings;
          },
        },
      });
    },
  });
  // `settings` is an untyped JSON column, this is the shape of what this section saves
  const virtualCardsSettings = props.collective.settings?.virtualcards as VirtualCardsSettings | undefined;
  const [virtualCardPolicy, setVirtualCardPolicy] = React.useState(virtualCardsSettings?.policy || '');
  const [allowedSpendingLimitIntervals, setAllowedSpendingLimitIntervals] = React.useState(() =>
    ALL_VIRTUAL_CARD_LIMIT_INTERVALS.reduce(
      (acc, interval) => ({
        ...acc,
        [interval]: virtualCardsSettings?.allowedSpendingLimitIntervals?.[interval] !== false,
      }),
      {} as Record<string, boolean>,
    ),
  );
  const enabledSpendingLimitIntervalsCount = ALL_VIRTUAL_CARD_LIMIT_INTERVALS.filter(
    interval => allowedSpendingLimitIntervals[interval],
  ).length;

  const handleSettingsUpdate = (key: string) => async (value: unknown) => {
    const { data } = await updateAccountSetting({
      variables: {
        account: { id: props.collective.id },
        key,
        value,
      },
    });
    // `onError` above already surfaces failures; only report success when the mutation returned data.
    const didUpdate = Boolean(data?.editAccountSetting);
    if (didUpdate) {
      toast({
        variant: 'success',
        message: <FormattedMessage id="Host.VirtualCards.Settings.Success" defaultMessage="Setting updated" />,
      });
    }
    return didUpdate;
  };

  const handleSpendingLimitIntervalChange = async (interval: string, checked: boolean) => {
    const previousValue = allowedSpendingLimitIntervals;
    const value = { ...previousValue, [interval]: checked };
    setAllowedSpendingLimitIntervals(value);
    const didUpdate = await handleSettingsUpdate('virtualcards.allowedSpendingLimitIntervals')(value);
    if (!didUpdate) {
      setAllowedSpendingLimitIntervals(previousValue);
    }
  };

  return (
    <Fragment>
      <Box my={3}>
        <StripeVirtualCardComplianceStatement />
      </Box>
      <Box>
        <SettingsSectionTitle>
          <FormattedMessage id="Host.VirtualCards.Settings.Title" defaultMessage="Settings and Policy" />
        </SettingsSectionTitle>
        <Flex mt={4} justifyContent="space-between" alignItems="center">
          <Box lineHeight="20px" fontSize="14px" fontWeight="500">
            <FormattedMessage id="Host.VirtualCards.RequestCard.Title" defaultMessage="Enable card requests" />
            <P fontSize="11px" fontWeight="400" color="black.600">
              <FormattedMessage
                id="Host.VirtualCards.RequestCard.Description"
                defaultMessage="Collectives can request a card to be linked to their budget."
              />
            </P>
          </Box>
          <StyledInputField name="virtualcards.requestcard" htmlFor="virtualcards.requestcard" disabled={updateLoading}>
            {inputProps => (
              <InputField
                name="application"
                className="horizontal"
                type="switch"
                onChange={handleSettingsUpdate(inputProps.name!)}
                defaultValue={get(props.collective, `settings.${inputProps.name}`) as boolean}
              />
            )}
          </StyledInputField>
        </Flex>
        <Flex mt={4} justifyContent="space-between" alignItems="center">
          <Box lineHeight="20px" fontSize="14px" fontWeight="500">
            <FormattedMessage
              id="Host.VirtualCards.Reminder.Title"
              defaultMessage="Automatically notify collectives about pending receipts"
            />
            <P fontSize="11px" fontWeight="400" color="black.600">
              <FormattedMessage
                id="Host.VirtualCards.Reminder.Description"
                defaultMessage="Send missing receipt reminder after 15 and 29 days after syncing the transaction."
              />
            </P>
          </Box>
          <StyledInputField name="virtualcards.reminder" htmlFor="virtualcards.reminder" disabled={updateLoading}>
            {inputProps => (
              <InputField
                name="application"
                className="horizontal"
                type="switch"
                onChange={handleSettingsUpdate(inputProps.name!)}
                defaultValue={get(props.collective, `settings.${inputProps.name}`) as boolean}
              />
            )}
          </StyledInputField>
        </Flex>
        <Flex mt={4} justifyContent="space-between" alignItems="center">
          <Box lineHeight="20px" fontSize="14px" fontWeight="500">
            <FormattedMessage id="Host.VirtualCards.AutoPause.Title" defaultMessage="Automatically suspend cards" />
            <P fontSize="11px" fontWeight="400" color="black.600">
              <FormattedMessage
                id="Host.VirtualCards.AutoPause.Description"
                defaultMessage="Automatically suspend cards with pending receipts after 31 days and resume after all receipts are submitted."
              />
            </P>
          </Box>
          <StyledInputField name="virtualcards.autopause" htmlFor="virtualcards.autopause" disabled={updateLoading}>
            {inputProps => (
              <InputField
                name="application"
                className="horizontal"
                type="switch"
                onChange={handleSettingsUpdate(inputProps.name!)}
                defaultValue={get(props.collective, `settings.${inputProps.name}`) as boolean}
              />
            )}
          </StyledInputField>
        </Flex>

        <Flex mt={4} justifyContent="space-between" alignItems="center">
          <Box lineHeight="20px" fontSize="14px" fontWeight="500">
            <FormattedMessage id="Host.VirtualCards.AutoPauseUnusedCards.Title" defaultMessage="Pause unused cards" />
            <P fontSize="11px" fontWeight="400" color="black.600">
              <FormattedMessage
                id="Host.VirtualCards.AutoPauseUnusedCards.Description"
                defaultMessage="Unused cards will be paused after set days of inactivity. The assignee can always un-pause when required."
              />
            </P>
          </Box>

          <StyledInputField
            name="virtualcards.autopauseUnusedCards.enabled"
            htmlFor="virtualcards.autopauseUnusedCards.enabled"
            disabled={updateLoading}
          >
            {inputProps => (
              <InputField
                name="application"
                className="horizontal"
                type="switch"
                onChange={handleSettingsUpdate(inputProps.name!)}
                defaultValue={get(props.collective, `settings.${inputProps.name}`) as boolean}
              />
            )}
          </StyledInputField>
        </Flex>
        {get(props.collective, `settings.virtualcards.autopauseUnusedCards.enabled`) && (
          <React.Fragment>
            <Box mt={3} lineHeight="20px" fontSize="14px" fontWeight="500">
              <FormattedMessage
                id="Host.VirtualCards.AutoPauseUnusedCardsPeriod.Title"
                defaultMessage="Inactivity Duration"
              />
            </Box>
            <Flex alignItems="baseline">
              <Span mr={3}>
                <FormattedMessage defaultMessage="Days" id="d8EqQY" />
              </Span>
              <StyledInputField
                mt={3}
                name="virtualcards.autopauseUnusedCards.period"
                htmlFor="virtualcards.autopauseUnusedCards.period"
                disabled={updateLoading}
              >
                {inputProps => (
                  <StyledInput
                    name={inputProps.name}
                    type="number"
                    defaultValue={get(props.collective, `settings.${inputProps.name}`) as number}
                    onBlur={e => handleSettingsUpdate(inputProps.name!)(Number(e.target.value))}
                  />
                )}
              </StyledInputField>
            </Flex>
          </React.Fragment>
        )}

        <Box mt={4}>
          <SettingsSectionTitle>
            <FormattedMessage
              id="Host.VirtualCards.LimitPolicies.Title"
              defaultMessage="Limit policies for card requests"
            />
          </SettingsSectionTitle>
          <P mb={2}>
            <FormattedMessage
              id="Host.VirtualCards.LimitPolicies.Description"
              defaultMessage="Choose the limit policies collectives can select when requesting a card. At least one option must stay enabled."
            />
          </P>
          {ALL_VIRTUAL_CARD_LIMIT_INTERVALS.map(interval => (
            <Box key={interval} mt={2}>
              <StyledCheckbox
                name={`virtualcards.allowedSpendingLimitIntervals.${interval}`}
                label={formatMessage(VirtualCardLimitIntervalI18n[interval])}
                checked={allowedSpendingLimitIntervals[interval]}
                disabled={
                  updateLoading || (allowedSpendingLimitIntervals[interval] && enabledSpendingLimitIntervalsCount <= 1)
                }
                onChange={({ checked }) => handleSpendingLimitIntervalChange(interval, checked)}
              />
            </Box>
          ))}
        </Box>

        <StyledInputField
          name="virtualcards.policy"
          htmlFor="virtualcards.policy"
          disabled={updateLoading}
          mt={4}
          label={
            <Box lineHeight="20px" fontSize="14px" fontWeight="500">
              <Span mr={1}>
                <FormattedMessage id="Host.VirtualCards.Policy.Title" defaultMessage="Virtual Card Policy" />
              </Span>
              <StyledTooltip
                content={
                  <FormattedMessage
                    id="Host.VirtualCards.Policy.ToolTip"
                    defaultMessage="This policy text will appear in a pop up when someone 'Requests a Virtual Card' from the Action menu on the collective's page."
                  />
                }
              >
                <Info size={16} />
              </StyledTooltip>
            </Box>
          }
        >
          {inputProps => (
            <RichTextEditor
              id={inputProps.id}
              inputName={inputProps.name}
              withBorders
              showCount
              maxLength={VIRTUAL_CARDS_POLICY_MAX_LENGTH}
              version="simplified"
              editorMinHeight="12.5rem"
              editorMaxHeight={500}
              onChange={e => setVirtualCardPolicy(e.target.value)}
              defaultValue={virtualCardPolicy}
              placeholder={formatMessage(messages['policy.placeholder'])}
              fontSize="14px"
            />
          )}
        </StyledInputField>

        <StyledButton
          mt={10}
          loading={updateLoading}
          onClick={() => handleSettingsUpdate('virtualcards.policy')(virtualCardPolicy)}
        >
          <FormattedMessage id="Host.VirtualCards.Policy.Save" defaultMessage="Save Policy" />
        </StyledButton>
      </Box>
    </Fragment>
  );
};

export default HostVirtualCards;
