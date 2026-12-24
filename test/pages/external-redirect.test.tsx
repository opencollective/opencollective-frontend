import { isValidExternalRedirect } from '../../pages/external-redirect';

describe('pages/external-redirect', () => {
  it('only redirects to complete http and https addresses', () => {
    expect(isValidExternalRedirect('https://example.com/thanks?id=1')).toBe(true);
    expect(isValidExternalRedirect('http://example.com')).toBe(true);

    expect(isValidExternalRedirect('example.com/thanks')).toBe(false);
    expect(isValidExternalRedirect('ftp://example.com')).toBe(false);
  });
});
