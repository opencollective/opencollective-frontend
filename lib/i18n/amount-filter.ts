import { defineMessages, type IntlShape } from 'react-intl';

import { AmountFilterType } from '../../components/dashboard/filters/AmountFilter/schema';

const i18nFilterOption = defineMessages({
  [AmountFilterType.IS_EQUAL_TO]: {
    id: 'Filter.isEqualTo',
    defaultMessage: 'is equal to',
  },
  [AmountFilterType.IS_BETWEEN]: {
    id: 'Filter.isBetween',
    defaultMessage: 'is between',
  },
  [AmountFilterType.IS_GREATER_THAN]: {
    id: 'Filter.isGreaterThan',
    defaultMessage: 'is greater than',
  },
  [AmountFilterType.IS_LESS_THAN]: {
    id: 'Filter.isLessThan',
    defaultMessage: 'is less than',
  },
});

export const i18nAmountFilterLabel = (intl: IntlShape, type: string) => {
  const message = i18nFilterOption[type as keyof typeof i18nFilterOption];
  return message ? intl.formatMessage(message) : type;
};
