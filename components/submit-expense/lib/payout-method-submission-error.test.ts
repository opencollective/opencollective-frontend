import { getPayoutMethodFieldName, getPayoutMethodSubmissionError } from './payout-method-submission-error';

describe('getPayoutMethodFieldName', () => {
  it('maps the recipient fields stored at the root of the payout method data', () => {
    expect(getPayoutMethodFieldName('accountHolderName')).toBe('data.accountHolderName');
    expect(getPayoutMethodFieldName('currency')).toBe('data.currency');
    expect(getPayoutMethodFieldName('type')).toBe('data.type');
  });

  it('maps the other fields to the payout method details, where the bank form renders them', () => {
    expect(getPayoutMethodFieldName('legalType')).toBe('data.details.legalType');
    expect(getPayoutMethodFieldName('IBAN')).toBe('data.details.IBAN');
    expect(getPayoutMethodFieldName('address.city')).toBe('data.details.address.city');
  });
});

describe('getPayoutMethodSubmissionError', () => {
  it('returns the Wise validation error with its rejected fields', () => {
    const error = {
      graphQLErrors: [
        {
          message: 'Wise: Validation error: Please enter a city.',
          extensions: { code: 'transferwise.error.validation', fields: [{ path: 'address.city', message: 'x' }, {}] },
        },
      ],
    };
    expect(getPayoutMethodSubmissionError(error, 'pm-1')).toEqual({
      payoutMethodId: 'pm-1',
      message: 'Wise: Validation error: Please enter a city.',
      fields: [{ path: 'address.city', message: 'x' }],
    });
  });

  it('ignores other errors', () => {
    expect(
      getPayoutMethodSubmissionError({ graphQLErrors: [{ message: 'No', extensions: { code: 'Forbidden' } }] }, 'pm-1'),
    ).toBeNull();
    expect(getPayoutMethodSubmissionError(new Error('Network'), 'pm-1')).toBeNull();
  });
});
