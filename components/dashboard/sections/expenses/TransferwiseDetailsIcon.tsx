import React from 'react';
import { Info } from '@styled-icons/feather/Info';

import type { Amount } from '../../../../lib/graphql/types/v2/graphql';

import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import StyledTooltip from '../../../StyledTooltip';

type Balance = Pick<Amount, 'valueInCents' | 'currency'>;
type Balances = (Balance | null)[] | null;

export const BalancesBreakdown = ({ balances }: { balances?: Balances }) => {
  if (!balances?.length) {
    return null;
  }

  return (
    <div>
      {/* The API doesn't return null entries in the amounts lists */}
      {(balances as Balance[]).map(({ valueInCents, currency }) => (
        <React.Fragment key={currency}>
          {currency}:&nbsp;
          <FormattedMoneyAmount
            amount={valueInCents}
            currency={currency}
            amountClassName="text-white font-bold"
            showCurrencyCode={false}
          />
          <br />
        </React.Fragment>
      ))}
    </div>
  );
};

const TransferwiseDetailsIcon = ({ size, balances }: { size: number | string; balances?: Balances }) => {
  if (!balances || balances.length < 2) {
    return null;
  } else {
    return (
      <StyledTooltip content={() => <BalancesBreakdown balances={balances} />}>
        <Info size={size} color="#76777A" />
      </StyledTooltip>
    );
  }
};

export default TransferwiseDetailsIcon;
