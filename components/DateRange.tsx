import React from 'react';
import { FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';

import DateTime from './DateTime';

const OneLineDate = styled(DateTime)`
  white-space: nowrap;
  display: inline-block;
`;

type DateRangeValue = React.ComponentProps<typeof DateTime>['value'] | null | undefined;
type DateRangeStyles = Pick<React.ComponentProps<typeof DateTime>, 'dateStyle' | 'timeStyle'>;

const getMessage = (
  from: DateRangeValue,
  to: DateRangeValue,
  dateStyle: DateRangeStyles['dateStyle'],
  timeStyle: DateRangeStyles['timeStyle'],
) => {
  if (!from && !to) {
    return <FormattedMessage id="DateRange.All" defaultMessage="All" />;
  } else if (from && to) {
    return (
      <div>
        <FormattedMessage
          defaultMessage="{dateFrom} to {dateTo}"
          id="76YT3Y"
          values={{
            dateFrom: <OneLineDate value={from} dateStyle={dateStyle} timeStyle={timeStyle} />,
            dateTo: <OneLineDate value={to} dateStyle={dateStyle} timeStyle={timeStyle} />,
          }}
        />
      </div>
    );
  } else if (from) {
    return (
      <FormattedMessage
        defaultMessage="Since {date}"
        id="x9TypM"
        values={{ date: <OneLineDate value={from} dateStyle={dateStyle} timeStyle={timeStyle} /> }}
      />
    );
  } else {
    return (
      <FormattedMessage
        defaultMessage="Before {date}"
        id="U5sjCv"
        values={{ date: <OneLineDate value={to!} dateStyle={dateStyle} timeStyle={timeStyle} /> }}
      />
    );
  }
};

/**
 * Small helper to display an internationalized date range. Both values are optional.
 * The results can be something like:
 * - All
 * - 01/01/21 to 05/05/22
 * - Since 01/01/21
 * - Before 05/05/22
 *
 * If isUTC is true, we also add a `(UTC)` to the end of the date.
 */
export const DateRange = ({
  from,
  to = undefined,
  isUTC = false,
  dateStyle = 'medium',
  timeStyle = undefined,
}: {
  from?: DateRangeValue;
  to?: DateRangeValue;
  isUTC?: boolean;
} & DateRangeStyles) => {
  const message = getMessage(from, to, dateStyle, timeStyle);
  if (!isUTC || (!from && !to)) {
    return message;
  } else {
    return <React.Fragment>{message} (UTC)</React.Fragment>;
  }
};
