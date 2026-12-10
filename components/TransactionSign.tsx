import React from 'react';

import { Span } from './Text';

const TransactionSign = ({ isCredit }: { isCredit?: boolean }) => {
  return (
    <Span
      data-cy="transaction-sign"
      color={isCredit ? 'green.700' : 'red.700'}
      mr={2}
      css={{ verticalAlign: 'text-bottom' }}
    >
      {isCredit ? '+' : '-'}
    </Span>
  );
};

export default TransactionSign;
