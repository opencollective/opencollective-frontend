import { getStructuredAddressErrors, normalizeStructuredAddress } from '../address';

// Uses the real lib-address data, the same Google address metadata the API validates against
describe('getStructuredAddressErrors', () => {
  const bengaluru = { address1: '12 MG Road', city: 'Bengaluru', zone: 'KA', postalCode: '560001' };

  it('returns no errors for a valid address', () => {
    expect(getStructuredAddressErrors('IN', bengaluru)).toEqual({});
  });

  it('requires the state where the country requires it', () => {
    expect(getStructuredAddressErrors('IN', { ...bengaluru, zone: undefined })).toEqual({ zone: 'required' });
    expect(getStructuredAddressErrors('IN', { ...bengaluru, zone: '  ' })).toEqual({ zone: 'required' });
  });

  it('flags every missing required field', () => {
    expect(getStructuredAddressErrors('IN', {})).toEqual({
      address1: 'required',
      city: 'required',
      zone: 'required',
      postalCode: 'required',
    });
  });

  it('rejects an unknown state code', () => {
    expect(getStructuredAddressErrors('IN', { ...bengaluru, zone: 'XX' })).toEqual({ zone: 'format' });
  });

  it('checks the postal code against the country and state formats', () => {
    expect(getStructuredAddressErrors('IN', { ...bengaluru, postalCode: '5600' })).toEqual({ postalCode: 'format' });
    // 110001 is a Delhi postal code, not a Karnataka one
    expect(getStructuredAddressErrors('IN', { ...bengaluru, postalCode: '110001' })).toEqual({ postalCode: 'format' });
    expect(
      getStructuredAddressErrors('CA', { address1: '1 Main St', city: 'Toronto', zone: 'ON', postalCode: 'M5V 2T6' }),
    ).toEqual({});
    expect(
      getStructuredAddressErrors('CA', { address1: '1 Main St', city: 'Toronto', zone: 'ON', postalCode: '12345' }),
    ).toEqual({ postalCode: 'format' });
  });

  it('does not require fields that are optional for the country', () => {
    expect(
      getStructuredAddressErrors('FR', { address1: '15 Rue de la Paix', city: 'Paris', postalCode: '75002' }),
    ).toEqual({});
    expect(
      getStructuredAddressErrors('GB', { address1: '10 Downing Street', city: 'London', postalCode: 'SW1A 2AA' }),
    ).toEqual({});
  });

  it('accepts a free-text state where the country has no list of states', () => {
    expect(
      getStructuredAddressErrors('PG', {
        address1: '1 Waigani Drive',
        city: 'Port Moresby',
        zone: 'NCD',
        postalCode: '111',
      }),
    ).toEqual({});
  });

  it('returns no errors for an unknown country', () => {
    expect(getStructuredAddressErrors('XX', {})).toEqual({});
  });
});

describe('normalizeStructuredAddress', () => {
  it('converts state names to codes and drops unknown states', () => {
    expect(normalizeStructuredAddress('IN', { city: 'Bengaluru', zone: 'Karnataka' })).toEqual({
      city: 'Bengaluru',
      zone: 'KA',
    });
    expect(normalizeStructuredAddress('IN', { city: 'Bengaluru', zone: 'KA' })).toEqual({
      city: 'Bengaluru',
      zone: 'KA',
    });
    expect(normalizeStructuredAddress('IN', { city: 'Bengaluru', zone: 'Atlantis' })).toEqual({ city: 'Bengaluru' });
  });

  it('drops empty fields and fields the country does not use', () => {
    expect(normalizeStructuredAddress('GB', { address1: '10 Downing Street', address2: '', zone: 'London' })).toEqual({
      address1: '10 Downing Street',
    });
  });

  it('drops the fields the country format does not display', () => {
    // lib-address marks the SG state as optional, but the SG format has no state
    expect(
      normalizeStructuredAddress('SG', { address1: '1 Raffles Place', zone: 'Singapore', postalCode: '12345' }),
    ).toEqual({
      address1: '1 Raffles Place',
      postalCode: '12345',
    });
  });

  it('keeps a free-text state where the country has no list of states', () => {
    expect(normalizeStructuredAddress('PG', { zone: 'NCD' })).toEqual({ zone: 'NCD' });
  });
});
