import React from 'react';
import type { FieldProps, FormikErrors } from 'formik';
import { Field, useFormikContext } from 'formik';
import { compact, get, set } from 'lodash-es';
import { defineMessages, useIntl } from 'react-intl';
import { isEmail } from 'validator';

import { PayPalSupportedCurrencies } from '../../lib/constants/currency';
import { PayoutMethodType } from '../../lib/constants/payout-method';
import { createError, ERROR } from '../../lib/errors';

import CurrencyPicker from '../CurrencyPicker';
import { FormField } from '../FormField';
import { Checkbox } from '../ui/Checkbox';
import { Textarea } from '../ui/Textarea';

import PayoutBankInformationForm from './PayoutBankInformationForm';

const msg = defineMessages({
  paypalEmail: {
    id: 'Paypal.Email',
    defaultMessage: 'PayPal email',
  },
  content: {
    id: 'editCollective.menu.info',
    defaultMessage: 'Info',
  },
  savePayout: {
    id: 'ExpenseForm.SavePayout',
    defaultMessage: 'Save this info for future payouts',
  },
  currency: {
    id: 'Currency',
    defaultMessage: 'Currency',
  },
});

/**
 * Use this function to validate the payout method.
 * Pass `isPaypalConnectEnabled: true` when the platform has PayPal Connect configured —
 * in that case a `connectedAccountId` is required instead of a manually typed email.
 */
/** The values of a payout method, as edited by the form */
type PayoutMethodFormValues = {
  id?: string | null;
  type?: string | null;
  isVerified?: boolean | null;
  data?: { currency?: string | null; accountHolderName?: string | null } | null;
};

export const validatePayoutMethod = (
  payoutMethod: PayoutMethodFormValues | null | undefined,
  { isPaypalConnectEnabled = false } = {},
) => {
  const errors: FormikErrors<PayoutMethodFormValues> = {};

  if (!payoutMethod || !payoutMethod.type) {
    set(errors, 'type', createError(ERROR.FORM_FIELD_REQUIRED));
  } else if (payoutMethod.type === PayoutMethodType.PAYPAL) {
    if (isPaypalConnectEnabled) {
      // Require a connected account when PayPal Connect is configured
      if (!get(payoutMethod, 'data.connectedAccountId')) {
        set(errors, 'data.connectedAccountId', createError(ERROR.FORM_FIELD_REQUIRED));
      }
      // Email is set automatically by onSuccess; still validate its format if present
      const email = get(payoutMethod, 'data.email');
      if (email && !isEmail(email)) {
        set(errors, 'data.email', createError(ERROR.FORM_FIELD_PATTERN));
      }
    } else {
      const email = get(payoutMethod, 'data.email');
      if (!email) {
        set(errors, 'data.email', createError(ERROR.FORM_FIELD_REQUIRED));
      } else if (!isEmail(email)) {
        set(errors, 'data.email', createError(ERROR.FORM_FIELD_PATTERN));
      }
    }
  } else if (payoutMethod.type === PayoutMethodType.BANK_ACCOUNT) {
    if (!payoutMethod.data?.accountHolderName) {
      set(errors, 'data.accountHolderName', createError(ERROR.FORM_FIELD_REQUIRED));
    }
  } else if (payoutMethod.type === PayoutMethodType.OTHER) {
    const content = get(payoutMethod, 'data.content');
    if (!content) {
      set(errors, 'data.content', createError(ERROR.FORM_FIELD_MIN_LENGTH));
    }
  }

  return errors;
};

/**
 * A form to fill infos for a new payout method or to edit an existing one.
 * This component is **fully controlled**, you need to call `validatePayoutMethod`
 * to proceed with the validation and pass the result with the `errors` prop.
 */
type PayoutMethodFormProps = {
  payoutMethod: PayoutMethodFormValues;
  fieldsPrefix?: string;
  host?: React.ComponentProps<typeof PayoutBankInformationForm>['host'];
  required?: boolean;
  alwaysSave?: boolean;
  disabled?: boolean;
  /** When true, the PayPal Connect SDK button is shown and the manual email field is hidden */
  isPaypalConnectEnabled?: boolean;
  onlyDataFields?: boolean;
};

const PayoutMethodForm = ({
  payoutMethod,
  fieldsPrefix,
  host,
  required,
  alwaysSave = false,
  disabled = false,
  isPaypalConnectEnabled = false,
  onlyDataFields = false,
}: PayoutMethodFormProps) => {
  const intl = useIntl();
  const { formatMessage } = intl;
  const isNew = !payoutMethod.id;
  const form = useFormikContext();
  const getFieldName = React.useCallback((field: string) => compact([fieldsPrefix, field]).join('.'), [fieldsPrefix]);
  const currencyFieldName = getFieldName('data.currency');

  const { setFieldValue } = form;
  const onCurrencyPickerChange = React.useCallback(
    (currency: string) => {
      setFieldValue(currencyFieldName, currency);
    },
    [currencyFieldName, setFieldValue],
  );

  // `payoutMethod.data` is always set for the payout methods this form receives (see the guard list)
  const payoutMethodCurrency = payoutMethod.data!.currency;
  // We used to allow any currency for PayPal payout methods. To gracefully migrate them, we allow editing but reset the currency if it's not supported.
  React.useEffect(() => {
    if (
      payoutMethod.type === PayoutMethodType.PAYPAL &&
      payoutMethodCurrency &&
      !(PayPalSupportedCurrencies as readonly string[]).includes(payoutMethodCurrency)
    ) {
      setFieldValue(currencyFieldName, null);
    }
  }, [payoutMethodCurrency, payoutMethod.type, currencyFieldName, setFieldValue]);

  return (
    <div className="space-y-3">
      {payoutMethod.type === PayoutMethodType.PAYPAL && (
        <React.Fragment>
          <FormField
            name={currencyFieldName}
            disabled={disabled}
            label={formatMessage(msg.currency)}
            hint={intl.formatMessage({
              defaultMessage: 'Your payout will be sent in this currency.',
              id: 'mfS5he',
            })}
          >
            {({ field }) => (
              <CurrencyPicker
                availableCurrencies={PayPalSupportedCurrencies}
                disabled={disabled}
                inputId={field.id}
                name={field.name}
                onChange={onCurrencyPickerChange}
                value={field.value}
              />
            )}
          </FormField>

          {/* Email field: hidden when PayPal Connect is enabled for new methods */}
          {!payoutMethod.isVerified && !(isNew && isPaypalConnectEnabled) && (
            <FormField
              type="email"
              name={getFieldName('data.email')}
              label={formatMessage(msg.paypalEmail)}
              disabled={!isNew || disabled}
              required={required !== false}
              placeholder="e.g., yourname@yourhost.com"
            />
          )}
          {alwaysSave && (
            <FormField
              disabled={disabled}
              name={getFieldName('name')}
              label={intl.formatMessage({ defaultMessage: 'Alias', id: 'PayoutMethod.New.Alias' })}
              hint={intl.formatMessage({
                defaultMessage: 'Give this payout method an alias that will help you identify it',
                id: 'PayoutMethod.New.Alias.hint',
              })}
              placeholder={intl.formatMessage({
                defaultMessage: 'e.g., PayPal Personal',
                id: 'PayoutMethod.New.Alias.placeholder.paypal',
              })}
              required={false}
            />
          )}
        </React.Fragment>
      )}
      {payoutMethod.type === PayoutMethodType.OTHER && (
        <React.Fragment>
          <FormField
            name={currencyFieldName}
            disabled={disabled}
            label={formatMessage(msg.currency)}
            hint={intl.formatMessage({
              defaultMessage: 'Your payout will be sent in this currency.',
              id: 'mfS5he',
            })}
          >
            {({ field }) => (
              <CurrencyPicker
                inputId={field.id}
                disabled={disabled}
                name={field.name}
                onChange={onCurrencyPickerChange}
                value={field.value}
              />
            )}
          </FormField>
          <FormField disabled={disabled} name={getFieldName('data.content')} label={formatMessage(msg.content)}>
            {({ field }) => <Textarea {...field} minHeight={100} disabled={!isNew} data-cy="payout-other-info" />}
          </FormField>
          {alwaysSave && (
            <FormField
              disabled={disabled}
              name={getFieldName('name')}
              label={intl.formatMessage({ defaultMessage: 'Alias', id: 'PayoutMethod.New.Alias' })}
              hint={intl.formatMessage({
                defaultMessage: 'Give this payout method an alias that will help you identify it',
                id: 'PayoutMethod.New.Alias.hint',
              })}
              placeholder={intl.formatMessage({
                defaultMessage: 'e.g., Main Bank Account',
                id: 'PayoutMethod.New.Alias.placeholder.bankAccount',
              })}
              required={false}
            />
          )}
        </React.Fragment>
      )}
      {payoutMethod.type === PayoutMethodType.BANK_ACCOUNT && (
        <PayoutBankInformationForm
          disabled={disabled}
          isNew={isNew}
          getFieldName={getFieldName}
          host={host}
          optional={required === false}
          alwaysSave={alwaysSave}
          onlyDataFields={onlyDataFields}
        />
      )}
      {isNew && !alwaysSave && (
        <div className="mt-4">
          <Field name={getFieldName('isSaved')}>
            {({ field, form }: FieldProps) => (
              <div className="flex items-center gap-2">
                <Checkbox
                  {...field}
                  disabled={disabled}
                  id={field.name}
                  checked={field.value}
                  onCheckedChange={val => form.setFieldValue(field.name, val)}
                />
                <label
                  htmlFor={field.name}
                  className="text-sm font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
                >
                  {formatMessage(msg.savePayout)}
                </label>
              </div>
            )}
          </Field>
        </div>
      )}
    </div>
  );
};

export default React.memo(PayoutMethodForm);
