import { createIntl } from 'react-intl';

import { blockedFilter } from './filters';

describe('blockedFilter', () => {
  it('reads the value from the URL', () => {
    expect(blockedFilter.schema.parse('true')).toBe(true);
    expect(blockedFilter.schema.parse('false')).toBe(false);
    expect(blockedFilter.schema.parse(undefined)).toBeUndefined();
  });

  it('shows the value as yes or no', () => {
    const intl = createIntl({ locale: 'en' });
    expect(blockedFilter.filter!.valueRenderer!({ intl, value: true })).toBe('Yes');
    expect(blockedFilter.filter!.valueRenderer!({ intl, value: false })).toBe('No');
  });
});
