import { defineMessages, type IntlShape } from 'react-intl';

import { ReportSection } from '../../components/dashboard/sections/reports/types';

const MESSAGES = defineMessages({
  [ReportSection.CONTRIBUTIONS]: {
    id: 'Contributions',
    defaultMessage: 'Contributions',
  },
  [ReportSection.EXPENSES]: {
    id: 'Expenses',
    defaultMessage: 'Expenses',
  },
  [ReportSection.FEES_TIPS]: {
    defaultMessage: 'Fees & Tips',
    id: 'P3537s',
  },
  [ReportSection.OTHER]: {
    defaultMessage: 'Other',
    id: '/VnDMl',
  },
});

export const i18nReportSection = (intl: IntlShape, value: string) => {
  const i18nMsg = MESSAGES[value as keyof typeof MESSAGES];
  return i18nMsg ? intl.formatMessage(i18nMsg) : value;
};
