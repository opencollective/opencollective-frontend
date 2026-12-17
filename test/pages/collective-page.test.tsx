import { APOLLO_ERROR_PROP_NAME, APOLLO_QUERY_DATA_PROP_NAME } from '../../lib/apollo-client';

import { getServerSideProps } from '../../pages/collective-page';

const mockQueryGetServerSideProps = jest.fn();

jest.mock('../../lib/apollo-client', () => ({
  ...jest.requireActual('../../lib/apollo-client'),
  getSSRQueryHelpers: () => ({
    getServerSideProps: (...args: unknown[]) => mockQueryGetServerSideProps(...args),
    useQuery: jest.fn(),
  }),
}));

jest.mock('@/lib/whitelabel', () => ({
  ...jest.requireActual('@/lib/whitelabel'),
  getWhitelabelRedirection: () => undefined,
}));

const collective = {
  id: 1,
  slug: 'test-collective',
  name: 'Test Collective',
  type: 'COLLECTIVE',
  isActive: true,
  isHost: false,
};

const makeContext = (cookies: Record<string, string> = {}) => {
  const headers: Record<string, string> = {};
  return {
    query: { slug: 'test-collective' },
    req: {
      url: '/test-collective',
      headers: { host: 'localhost:3000', 'accept-language': 'en' },
      cookies,
    },
    res: {
      headers,
      getHeader: (key: string) => headers[key],
      setHeader: (key: string, value: string) => {
        headers[key] = value;
      },
    },
  };
};

const runGetServerSideProps = async (cookies?: Record<string, string>) => {
  const context = makeContext(cookies);
  const result = await getServerSideProps(context as unknown as Parameters<typeof getServerSideProps>[0]);
  return { result, headers: context.res.headers };
};

describe('pages/collective-page getServerSideProps', () => {
  beforeEach(() => {
    mockQueryGetServerSideProps.mockResolvedValue({
      props: { [APOLLO_ERROR_PROP_NAME]: null, [APOLLO_QUERY_DATA_PROP_NAME]: { Collective: collective } },
    });
  });

  it('sends a public Cache-Control header for anonymous requests', async () => {
    const { result, headers } = await runGetServerSideProps();
    expect(result).toHaveProperty('props');
    expect(headers['Cache-Control']).toBe('public, s-maxage=300');
    expect(headers['Vary']).toContain('Cookie');
  });

  it('does not send a public Cache-Control header for requests with session cookies', async () => {
    const { result, headers } = await runGetServerSideProps({
      accessTokenPayload: 'payload',
      accessTokenSignature: 'signature',
    });
    expect(result).toHaveProperty('props');
    expect(headers['Cache-Control']).toBe('no-store, no-cache, private, max-age=0');
    expect(headers['Cache-Control']).not.toContain('public');
    expect(headers['Cache-Control']).not.toContain('s-maxage');
  });
});
