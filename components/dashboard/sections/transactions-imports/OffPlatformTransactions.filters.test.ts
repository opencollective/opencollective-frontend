jest.mock('../../../../lib/address', () => ({ getAddressFormFields: () => ({ fields: [], optionalFields: [] }) }));

import { subAccountFilter } from './OffPlatformTransactions';

describe('subAccountFilter', () => {
  const meta = {
    institutionAccounts: [
      { id: 'acc-1', name: 'Checking' },
      { id: 'acc-2', name: 'Savings' },
    ],
  };

  it('shows the name of the selected sub-account as the label', () => {
    const render = (value: string) => subAccountFilter.filter!.valueRenderer!({ value, meta } as never);
    expect(render('acc-1')).toBe('Checking');
    expect(render('acc-2')).toBe('Savings');
  });

  it('has no label for an unknown sub-account', () => {
    expect(subAccountFilter.filter!.valueRenderer!({ value: 'unknown', meta } as never)).toBeUndefined();
  });
});
