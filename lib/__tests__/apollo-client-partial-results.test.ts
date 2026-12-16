import { ApolloError } from '@apollo/client';
import { parse } from 'graphql';

import {
  APOLLO_ERROR_PROP_NAME,
  APOLLO_QUERY_DATA_PROP_NAME,
  getSSRQueryHelpers,
  hasBlockingError,
} from '../apollo-client';

const privatePayerError = {
  message: 'This account is private. You must be a member to view it.',
  path: ['account', 'orders', 'nodes', 0, 'fromAccount'],
  extensions: { code: 'Forbidden' },
};
const isIgnorableError = (error: { path?: ReadonlyArray<string | number>; extensions?: Record<string, unknown> }) =>
  Boolean(error.path?.includes('fromAccount')) && error.extensions?.code === 'Forbidden';

describe('hasBlockingError', () => {
  it('does not block without an error', () => {
    expect(hasBlockingError(undefined, isIgnorableError)).toBe(false);
  });

  it('does not block when every GraphQL error is ignorable', () => {
    const error = new ApolloError({ graphQLErrors: [privatePayerError, privatePayerError] });
    expect(hasBlockingError(error, isIgnorableError)).toBe(false);
  });

  it('blocks on any other GraphQL error, a network error, or when nothing is ignorable', () => {
    const forbiddenAccount = { message: 'Forbidden', path: ['account'] };
    expect(hasBlockingError(new ApolloError({ graphQLErrors: [forbiddenAccount] }), isIgnorableError)).toBe(true);
    expect(
      hasBlockingError(new ApolloError({ graphQLErrors: [privatePayerError, forbiddenAccount] }), isIgnorableError),
    ).toBe(true);
    expect(hasBlockingError(new ApolloError({ networkError: new Error('offline') }), isIgnorableError)).toBe(true);
    expect(hasBlockingError(new ApolloError({ graphQLErrors: [privatePayerError] }))).toBe(true);
  });
});

describe('getSSRQueryHelpers with partial results', () => {
  const helpers = getSSRQueryHelpers<Record<string, never>, Record<string, never>, { account: unknown }>({
    query: parse('query { account }'),
    errorPolicy: 'all',
    isIgnorableError,
  });
  const getProps = async (query: jest.Mock) => {
    const context = { req: { apolloClient: { query, cache: { extract: () => ({}) } } } };
    const result = await helpers.getServerSideProps(context as never);
    return (result as { props: Record<string, unknown> }).props;
  };

  it('keeps the data when only the private payers failed', async () => {
    const data = { account: { slug: 'event' } };
    const props = await getProps(jest.fn().mockResolvedValue({ data, errors: [privatePayerError] }));
    expect(props[APOLLO_ERROR_PROP_NAME]).toBeNull();
    expect(props[APOLLO_QUERY_DATA_PROP_NAME]).toEqual(data);
  });

  it('fails when the account itself is not accessible', async () => {
    const errors = [{ message: 'Forbidden', path: ['account'] }];
    const props = await getProps(jest.fn().mockResolvedValue({ data: { account: null }, errors }));
    expect(props[APOLLO_ERROR_PROP_NAME]).not.toBeNull();
    expect(props[APOLLO_QUERY_DATA_PROP_NAME]).toBeNull();
  });

  it('fails on a network error and keeps a missing account as data', async () => {
    const failing = jest.fn().mockRejectedValue(new ApolloError({ networkError: new Error('offline') }));
    expect((await getProps(failing)).apolloError).not.toBeNull();
    const missing = jest.fn().mockResolvedValue({ data: { account: null } });
    const props = await getProps(missing);
    expect(props[APOLLO_ERROR_PROP_NAME]).toBeNull();
    expect(props[APOLLO_QUERY_DATA_PROP_NAME]).toEqual({ account: null });
  });
});
