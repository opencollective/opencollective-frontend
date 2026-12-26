import type { NextPageContext } from 'next';

import OAuthAuthorizePage from '../../../pages/oauth/authorize';

describe('pages/oauth/authorize', () => {
  it('cannot be displayed inside a frame', async () => {
    const headers: Record<string, string> = { 'x-frame-options': 'SAMEORIGIN' }; // set by Helmet for every response
    const res = {
      setHeader: (name: string, value: string) => {
        headers[name.toLowerCase()] = value;
      },
    };

    const props = await OAuthAuthorizePage.getInitialProps({ res } as unknown as NextPageContext);

    expect(headers['x-frame-options']).toBe('DENY');
    expect(props).toEqual({ skipDataFromTree: true });
  });
});
