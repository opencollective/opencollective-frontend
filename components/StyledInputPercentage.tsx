import React from 'react';
import { clamp as lodashClamp, round } from 'lodash-es';

import StyledInputGroup from './StyledInputGroup';

type StyledInputPercentageProps = Omit<
  React.ComponentProps<typeof StyledInputGroup>,
  'value' | 'onChange' | 'onBlur'
> & {
  value?: number;
  onBlur?: React.FocusEventHandler<HTMLInputElement> | null;
  onChange: (value: number) => void;
  /** Whether to keep the value between 0 and 100 */
  clamp?: boolean;
};

const StyledInputPercentage = ({
  value,
  onChange,
  onBlur = null,
  clamp = true,
  ...props
}: StyledInputPercentageProps) => {
  return (
    <StyledInputGroup
      append="%"
      type="number"
      min="0"
      max="100"
      appendProps={{ color: 'black.600' }}
      fontWeight="normal"
      maxWidth={100}
      step="0.01"
      {...props}
      value={isNaN(value ?? NaN) ? '' : value}
      onChange={e => onChange(parseFloat(e.target.value))}
      onWheel={e => {
        // Prevent changing the value when scrolling on the input
        e.preventDefault();
        e.currentTarget.blur();
      }}
      onBlur={e => {
        const roundedValue = round(parseFloat(e.target.value), 2);
        const newValue = clamp ? lodashClamp(roundedValue, 0, 100) : roundedValue;
        onChange(isNaN(newValue) ? (value as number) : newValue);
        if (onBlur) {
          onBlur(e);
        }
      }}
    />
  );
};

export default StyledInputPercentage;
