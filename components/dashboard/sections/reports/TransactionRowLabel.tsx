import React from 'react';
import { useIntl } from 'react-intl';

import { i18nExpenseType } from '../../../../lib/i18n/expense';
import { i18nTransactionKind, i18nTransactionKindDefinition } from '../../../../lib/i18n/transaction';

import { DefinitionTooltip } from './DefinitionTooltip';
import type { GroupFilter } from './types';

export const TransactionReportRowLabel = ({ filter }: { filter: GroupFilter }) => {
  const intl = useIntl();
  // Only rows without a label are rendered here, and their filter comes with a kind
  const kind = filter.kind!;
  let label: React.ReactNode = i18nTransactionKind(intl, kind);
  const transactionKindDefinition = i18nTransactionKindDefinition(intl, kind);

  if (transactionKindDefinition) {
    label = <DefinitionTooltip definition={transactionKindDefinition}>{label}</DefinitionTooltip>;
  }

  if (filter.expenseType) {
    label = (
      <span>
        {label} ({i18nExpenseType(intl, filter.expenseType)})
      </span>
    );
  }

  if (filter.isRefund) {
    return intl.formatMessage({ defaultMessage: 'Refunded {kind}', id: 'XGGPfz' }, { kind: label });
  } else {
    return label;
  }
};
