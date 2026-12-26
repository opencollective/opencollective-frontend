import React from 'react';
import { InfoCircle } from '@styled-icons/boxicons-regular/InfoCircle';
import { round } from 'lodash-es';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import type {
  CurrencyExchangeRate,
  CurrencyExchangeRateInput,
  CurrencyExchangeRateSourceType,
} from '../lib/graphql/types/v2/graphql';
import { cn } from '../lib/utils';

import DateTime from './DateTime';
import FormattedMoneyAmount from './FormattedMoneyAmount';
import { Flex } from './Grid';
import StyledTooltip from './StyledTooltip';

type AmountWithExchangeRateInfoProps = {
  amount: {
    exchangeRate?: CurrencyExchangeRate | null;
    currency?: string | null;
    value?: number | null;
    valueInCents?: number | null;
  };
  amountClassName?: string | null;
  showCurrencyCode?: boolean;
  invertIconPosition?: boolean;
  warning?: React.ReactNode;
  error?: React.ReactNode;
  amountWrapperClassName?: string;
  currencyCodeClassName?: string;
};

type FxRateInfoOptions = {
  approximateCustomMessage?: React.ReactNode;
  warning?: React.ReactNode;
  error?: React.ReactNode;
};

const I18N_FX_RATE_SOURCE_LABEL: Partial<Record<CurrencyExchangeRateSourceType, MessageDescriptor>> = defineMessages({
  USER: {
    id: 'Tags.USER',
    defaultMessage: 'User',
  },
});

const FX_RATE_SOURCE_LABEL: Partial<Record<CurrencyExchangeRateSourceType, string>> = {
  PAYPAL: 'PayPal',
  OPENCOLLECTIVE: 'Open Collective',
  WISE: 'Wise',
};

export const formatFxRateInfo = (
  intl: IntlShape,
  exchangeRate: CurrencyExchangeRate | CurrencyExchangeRateInput,
  { approximateCustomMessage, warning, error }: FxRateInfoOptions = {},
) => {
  const { value, date, source, fromCurrency, toCurrency } = exchangeRate;
  // `CurrencyExchangeRateInput` has no `isApproximate` field: keep the union and read it only when present
  const isApproximate = 'isApproximate' in exchangeRate ? exchangeRate.isApproximate : undefined;
  return (
    <Flex flexDirection="column" data-cy="exchange-rate-info">
      <FormattedMessage
        defaultMessage="Exchange rate: 1 {fromCurrency} = {rate} {toCurrency}"
        id="PyjGft"
        values={{
          rate: round(value, 7) || <FormattedMessage id="exchangeRate.noneSet" defaultMessage="Not defined yet" />,
          fromCurrency,
          toCurrency,
        }}
      />
      {source && (
        <div>
          <FormattedMessage
            defaultMessage="Source: {source}"
            id="/gUYR+"
            values={{
              source: I18N_FX_RATE_SOURCE_LABEL[source]
                ? intl.formatMessage(I18N_FX_RATE_SOURCE_LABEL[source])
                : FX_RATE_SOURCE_LABEL[source] || source,
            }}
          />
        </div>
      )}
      {/* When source is USER, the date is normally defined by something else (e.g. item incurredAt) */}
      {date && source !== 'USER' && (
        <div>
          <FormattedMessage
            defaultMessage="Acquired on: {date}"
            id="dT6mUk"
            values={{ date: <DateTime value={date} timeStyle="short" /> }}
          />
        </div>
      )}
      {warning && <div className="mt-2 max-w-[300px] whitespace-normal text-yellow-500">{warning}</div>}
      {error && <div className="mt-2 max-w-[300px] whitespace-normal text-red-400">{error}</div>}
      {isApproximate && (
        <div className="mt-2 flex max-w-[300px] gap-1 whitespace-normal">
          <span role="img" aria-label="Warning">
            ⚠️
          </span>
          &nbsp;
          {approximateCustomMessage || <FormattedMessage defaultMessage="This value is an estimate" id="lpal5V" />}
        </div>
      )}
    </Flex>
  );
};

const AmountWithExchangeRateInfo = ({
  amount: { exchangeRate, currency, value, valueInCents },
  amountClassName = null,
  showCurrencyCode = undefined,
  invertIconPosition = false,
  warning = null,
  error = null,
  amountWrapperClassName = undefined,
  currencyCodeClassName = undefined,
}: AmountWithExchangeRateInfoProps) => {
  const intl = useIntl();
  return (
    <StyledTooltip
      display="block"
      containerVerticalAlign="middle"
      noTooltip={!exchangeRate}
      content={() => (exchangeRate ? formatFxRateInfo(intl, exchangeRate, { warning, error }) : null)}
    >
      {/* `noWrap` is not a valid `flex-wrap` value (browsers ignore it); preserved for behaviour parity - see PLAN.md */}
      <Flex flexWrap="nowrap" alignItems="center" flexDirection={invertIconPosition ? 'row-reverse' : 'row'} gap="4px">
        <div className={cn('flex flex-row gap-1 whitespace-nowrap', amountWrapperClassName)}>
          <FormattedMoneyAmount
            amount={valueInCents ?? Math.round(value! * 100)}
            currency={currency}
            precision={2}
            amountClassName={amountClassName || undefined}
            showCurrencyCode={showCurrencyCode}
            isApproximate={exchangeRate?.isApproximate}
            currencyCodeClassName={currencyCodeClassName}
          />
        </div>
        {exchangeRate && (
          <InfoCircle size="1em" className={cn({ 'text-yellow-600': warning, 'text-red-600': error })} />
        )}
      </Flex>
    </StyledTooltip>
  );
};

export default AmountWithExchangeRateInfo;
