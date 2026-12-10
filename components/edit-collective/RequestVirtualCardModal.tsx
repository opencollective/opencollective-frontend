import React, { Fragment } from 'react';
import { useMutation } from '@apollo/client';
import { ExclamationCircle } from '@styled-icons/fa-solid/ExclamationCircle';
import { useFormik } from 'formik';
import { FormattedMessage, useIntl } from 'react-intl';

import { gql } from '../../lib/graphql/helpers';
import type {
  Currency,
  RequestVirtualCardMutation,
  RequestVirtualCardMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import { VirtualCardLimitInterval } from '../../lib/graphql/types/v2/graphql';
import {
  getAllowedSpendingLimitIntervals,
  VirtualCardLimitIntervalDescriptionsI18n,
  VirtualCardLimitIntervalI18n,
} from '../../lib/virtual-cards/constants';

import Container from '../Container';
import { Box, Flex } from '../Grid';
import HTMLContent from '../HTMLContent';
import { getI18nLink } from '../I18nFormatters';
import InputAmount from '../InputAmount';
import Link from '../Link';
import MessageBox from '../MessageBox';
import StyledButton from '../StyledButton';
import StyledCheckbox from '../StyledCheckbox';
import StyledHr from '../StyledHr';
import StyledInput from '../StyledInput';
import StyledInputField from '../StyledInputField';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../StyledModal';
import StyledSelect from '../StyledSelect';
import StyledTextarea from '../StyledTextarea';
import { P, Span } from '../Text';
import { useToast } from '../ui/useToast';
import { StripeVirtualCardComplianceStatement } from '../virtual-cards/StripeVirtualCardComplianceStatement';

const initialValues = {
  agreement: false,
  notes: undefined,
  purpose: undefined,
  spendingLimitAmount: undefined,
};

type RequestFormValues = {
  agreement: boolean;
  notes?: string;
  purpose?: string;
  /** In cents */
  spendingLimitAmount?: number;
  spendingLimitInterval: VirtualCardLimitInterval;
  collective: { id?: number | string; slug?: string; [key: string]: unknown };
};

const requestVirtualCardMutation = gql`
  mutation RequestVirtualCard(
    $notes: String
    $purpose: String
    $spendingLimitAmount: AmountInput!
    $spendingLimitInterval: VirtualCardLimitInterval!
    $account: AccountReferenceInput!
  ) {
    requestVirtualCard(
      notes: $notes
      purpose: $purpose
      spendingLimitAmount: $spendingLimitAmount
      spendingLimitInterval: $spendingLimitInterval
      account: $account
    )
  }
`;

type RequestVirtualCardModalProps = {
  host?: {
    currency?: Currency;
    settings?: NonNullable<Parameters<typeof getAllowedSpendingLimitIntervals>[0]> & {
      virtualcards?: { policy?: string };
    };
  };
  collective: RequestFormValues['collective'] & { currency?: Currency };
  onSuccess?: () => void;
  onClose?: () => void;
};

const RequestVirtualCardModal = (props: RequestVirtualCardModalProps) => {
  const hasPolicy = Boolean(props.host?.settings?.virtualcards?.policy);
  const intl = useIntl();

  const allowedSpendingLimitIntervals = getAllowedSpendingLimitIntervals(props.host?.settings);
  const virtualCardLimitOptions = allowedSpendingLimitIntervals.map(interval => ({
    value: interval,
    label: intl.formatMessage(VirtualCardLimitIntervalI18n[interval]),
  }));
  const defaultSpendingLimitInterval = allowedSpendingLimitIntervals.includes(VirtualCardLimitInterval.MONTHLY)
    ? VirtualCardLimitInterval.MONTHLY
    : (allowedSpendingLimitIntervals[0] ?? VirtualCardLimitInterval.MONTHLY);

  const { toast } = useToast();
  const [requestNewVirtualCard, { loading: isCreating, error: createError }] = useMutation<
    RequestVirtualCardMutation,
    RequestVirtualCardMutationVariables
  >(requestVirtualCardMutation);
  const formik = useFormik<RequestFormValues>({
    initialValues: {
      ...initialValues,
      spendingLimitInterval: defaultSpendingLimitInterval,
      collective: props.collective,
    },
    async onSubmit(values) {
      const { collective, notes, purpose, spendingLimitAmount, spendingLimitInterval } = values;
      await requestNewVirtualCard({
        variables: {
          notes,
          purpose,
          account: typeof collective.id === 'string' ? { id: collective.id } : { legacyId: collective.id },
          spendingLimitAmount: {
            valueInCents: spendingLimitAmount,
          },
          spendingLimitInterval,
        },
      });
      props.onSuccess?.();
      toast({
        variant: 'success',
        message: <FormattedMessage id="Collective.VirtualCards.RequestCard.Success" defaultMessage="Card requested!" />,
      });
      props.onClose?.();
    },
    validate(values: RequestFormValues) {
      const errors: Record<string, string> = {};
      if (!values.agreement) {
        errors.agreement = 'Required';
      }
      if (!values.purpose) {
        errors.purpose = 'Required';
      }
      if (!values.notes && (values.notes?.length ?? 0) > 10) {
        errors.notes = 'Required';
      }
      return errors;
    },
  });

  const handleClose = () => {
    formik.setErrors({});
    props.onClose?.();
  };

  const currency = props.host?.currency || props.collective?.currency;

  return (
    <StyledModal onClose={handleClose} {...props}>
      <form onSubmit={formik.handleSubmit}>
        <ModalHeader onClose={props.onClose}>
          <FormattedMessage id="Collective.VirtualCards.RequestCard" defaultMessage="Request a Card" />
        </ModalHeader>
        <ModalBody pt={2}>
          <P>
            <FormattedMessage
              id="Collective.VirtualCards.RequestCard.Description"
              defaultMessage="You can request your fiscal host to assign you a credit card for your expenses."
            />
          </P>
          {hasPolicy && (
            <Fragment>
              <StyledHr borderColor="black.300" my={3} />
              <P fontSize="13px" fontWeight="600" lineHeight="16px">
                <FormattedMessage id="Collective.VirtualCards.RequestCard.Policy" defaultMessage="Card use policy" />
              </P>
              <Box mt={2}>
                {/* `hasPolicy` implies that there is a host */}
                <HTMLContent content={props.host!.settings?.virtualcards?.policy} />
              </Box>
            </Fragment>
          )}
          <StyledHr borderColor="black.300" my={3} />
          <StyledInputField
            mt={3}
            labelFontSize="13px"
            label={<FormattedMessage id="Fields.purpose" defaultMessage="Purpose" />}
            htmlFor="purpose"
            error={formik.touched.purpose && formik.errors.purpose}
            labelFontWeight="500"
            useRequiredLabel
            required
          >
            {inputProps => (
              <StyledInput
                {...inputProps}
                name="purpose"
                id="purpose"
                onChange={formik.handleChange}
                value={formik.values.purpose}
                type="text"
                disabled={isCreating}
              />
            )}
          </StyledInputField>
          <StyledInputField
            mt={3}
            labelFontSize="13px"
            label={
              <FormattedMessage
                id="PrivateNotesToAdministrators"
                defaultMessage="Private notes to the administrators"
              />
            }
            htmlFor="notes"
            error={formik.touched.notes && formik.errors.notes}
            labelFontWeight="500"
            useRequiredLabel
            required
          >
            {inputProps => (
              <StyledTextarea
                {...inputProps}
                name="notes"
                id="notes"
                onChange={formik.handleChange}
                value={formik.values.notes}
                disabled={isCreating}
              />
            )}
          </StyledInputField>
          <Flex mt={3} width="100%" alignItems="flex-start" justifyContent="space-between">
            <StyledInputField
              flexGrow={1}
              labelFontSize="13px"
              labelFontWeight="bold"
              label={
                <FormattedMessage
                  defaultMessage="Limit Interval <link>(Read More)</link>"
                  id="vV7hmB"
                  values={{
                    link: getI18nLink({
                      as: Link,
                      openInNewTab: true,
                      href: 'https://documentation.opencollective.com/fiscal-hosts/virtual-cards',
                    }),
                  }}
                />
              }
              htmlFor="spendingLimitInterval"
            >
              {inputProps => (
                <StyledSelect
                  {...inputProps}
                  inputId="spendingLimitInterval"
                  data-cy="spendingLimitInterval"
                  onBlur={() => formik.setFieldTouched('spendingLimitInterval', true)}
                  // The select is not clearable, an option is always provided
                  onChange={option => formik.setFieldValue('spendingLimitInterval', option!.value)}
                  disabled={isCreating}
                  options={virtualCardLimitOptions}
                  value={virtualCardLimitOptions.find(option => option.value === formik.values.spendingLimitInterval)}
                />
              )}
            </StyledInputField>
            <StyledInputField
              ml={3}
              labelFontSize="13px"
              labelFontWeight="bold"
              label={<FormattedMessage defaultMessage="Card Limit" id="ehbxf1" />}
              htmlFor="spendingLimitAmount"
            >
              {inputProps => (
                <InputAmount
                  {...inputProps}
                  id="spendingLimitAmount"
                  error={formik.touched.spendingLimitAmount && Boolean(formik.errors.spendingLimitAmount)}
                  currency={currency}
                  onChange={value => formik.setFieldValue('spendingLimitAmount', value)}
                  value={formik.values.spendingLimitAmount}
                  disabled={isCreating}
                />
              )}
            </StyledInputField>
          </Flex>
          <Box pt={2}>
            <Span ml={1}>
              {intl.formatMessage(VirtualCardLimitIntervalDescriptionsI18n[formik.values.spendingLimitInterval])}
            </Span>
          </Box>
          {formik.touched.spendingLimitAmount && formik.errors.spendingLimitAmount && (
            <Box pt={2}>
              <ExclamationCircle color="#E03F6A" size={16} />
              <Span ml={1} color="black.700" fontSize="14px">
                {formik.errors.spendingLimitAmount as React.ReactNode}
              </Span>
            </Box>
          )}
          <Box mt={3}>
            <StyledCheckbox
              name="tos"
              label={
                <Span fontSize="12px" fontWeight="400" lineHeight="16px">
                  <FormattedMessage
                    id="Collective.VirtualCards.RequestCard.Agreement"
                    defaultMessage="I agree to all the terms and conditions set by the host and Open Collective"
                  />
                  <Span color="black.500"> *</Span>
                </Span>
              }
              required
              checked={formik.values.agreement}
              onChange={({ checked }) => formik.setFieldValue('agreement', checked)}
              error={Boolean(formik.touched.agreement && formik.errors.agreement)}
            />
          </Box>
          <Box mt={3}>
            <StripeVirtualCardComplianceStatement />
          </Box>
          {createError && (
            <Box mt={3}>
              <MessageBox type="error" fontSize="13px">
                {createError.message}
              </MessageBox>
            </Box>
          )}
        </ModalBody>
        <ModalFooter isFullWidth>
          <Container display="flex" justifyContent={['center', 'flex-end']} flexWrap="wrap">
            <StyledButton
              my={1}
              minWidth={140}
              buttonStyle={'primary'}
              data-cy="confirmation-modal-continue"
              loading={isCreating}
              type="submit"
              disabled={!formik.isValid}
            >
              <FormattedMessage id="RequestCard" defaultMessage="Request Card" />
            </StyledButton>
          </Container>
        </ModalFooter>
      </form>
    </StyledModal>
  );
};

/** @component */
export default RequestVirtualCardModal;
