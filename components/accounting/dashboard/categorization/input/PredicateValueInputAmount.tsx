import React from 'react';

import InputAmount from '@/components/InputAmount';

import type { PredicateInputProps } from './types';

export function PredicateValueInputAmount({ value, onChange, className, error }: PredicateInputProps) {
  return (
    <InputAmount
      className={className}
      // Changing the predicate's field resets its value, so amount predicates only hold cents
      value={value as number | null}
      onChange={onChange}
      error={!!error}
      currency="USD"
    />
  );
}
