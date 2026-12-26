import '@testing-library/jest-dom';

import React from 'react';
import type { Operation } from '@apollo/client';
import { ApolloClient, ApolloLink, ApolloProvider, gql, InMemoryCache, Observable } from '@apollo/client';
import { cleanup, render, waitFor } from '@testing-library/react';
import { IntlProvider } from 'react-intl';

import { AccountType } from '../lib/graphql/types/v2/graphql';

import CollectivePicker from './CollectivePicker';
import CollectivePickerAsync from './CollectivePickerAsync';

// The picker itself is not under test: only what the search gives it
jest.mock('./CollectivePicker', () => ({ __esModule: true, default: jest.fn(() => null) }));

const mockedCollectivePicker = CollectivePicker as unknown as jest.Mock;

const lastPickerProps = () => mockedCollectivePicker.mock.calls.at(-1)[0];
const lastCollectives = () => lastPickerProps().collectives;

const account = (typename: string, legacyId: number, fields: Record<string, unknown> = {}) => ({
  __typename: typename,
  id: `v2-id-${legacyId}`,
  legacyId,
  type: typename.toUpperCase(),
  slug: `account-${legacyId}`,
  name: `Account ${legacyId}`,
  currency: 'USD',
  imageUrl: null,
  isActive: true,
  isArchived: false,
  isHost: false,
  ...fields,
});

type PickerProps = Partial<React.ComponentProps<typeof CollectivePickerAsync>>;

/** Renders the picker with an API answering `data` to every operation */
const setupPicker = (props: PickerProps, data: unknown) => {
  const operations: Operation[] = [];
  const link = new ApolloLink(operation => {
    operations.push(operation);
    return Observable.of({ data } as never);
  });
  const client = new ApolloClient({ link, cache: new InMemoryCache() });
  const picker = (pickerProps: PickerProps) => (
    <ApolloProvider client={client}>
      <IntlProvider locale="en" messages={{}}>
        <CollectivePickerAsync inputId="picker" preload {...pickerProps} />
      </IntlProvider>
    </ApolloProvider>
  );
  const { rerender } = render(picker(props));
  return { operations, rerender: (pickerProps: PickerProps) => rerender(picker(pickerProps)) };
};

/** Renders the picker and returns the operations the API received */
const renderPicker = (props: PickerProps, data: unknown) => setupPicker(props, data).operations;

// The search is debounced
const SEARCH_TIMEOUT = { timeout: 3000 };

describe('CollectivePickerAsync', () => {
  beforeEach(() => {
    mockedCollectivePicker.mockClear();
  });

  it('searches the v2 accounts and gives its callers the legacy id and the USER type', async () => {
    const nodes = [
      account('Individual', 10, { hasTwoFactorAuth: true }),
      account('Organization', 20, { isHost: true, host: { __typename: 'Host', id: 'v2-id-20', isTrustedHost: true } }),
      account('Organization', 21, { host: null }),
      account('Collective', 30),
    ];

    const operations = renderPicker(
      {
        types: ['USER', 'ORGANIZATION', 'COLLECTIVE'],
        hostCollectiveIds: 12,
        parentCollectiveIds: [3, 4],
        includeVendorsForHostId: 5,
        vendorVisibleToAccountIds: [9],
      },
      { accounts: { __typename: 'AccountCollection', nodes } },
    );

    await waitFor(() => expect(lastCollectives()).toHaveLength(4), SEARCH_TIMEOUT);

    expect(operations[0].operationName).toBe('CollectivePickerSearch');
    expect(operations[0].variables).toEqual({
      searchTerm: '',
      type: ['INDIVIDUAL', 'ORGANIZATION', 'COLLECTIVE'],
      limit: 20,
      host: [{ legacyId: 12 }],
      parent: [{ legacyId: 3 }, { legacyId: 4 }],
      skipGuests: true,
      includeArchived: false,
      includeVendorsForHost: { legacyId: 5 },
    });

    const [individual, host, organization, collective] = lastCollectives();
    expect(individual).toMatchObject({ id: 10, legacyId: 10, type: 'USER', isTwoFactorAuthEnabled: true });
    expect(individual).not.toHaveProperty('hasTwoFactorAuth');
    expect(host).toMatchObject({ id: 20, type: 'ORGANIZATION', isHost: true, isTrustedHost: true });
    expect(host).not.toHaveProperty('host');
    // The flag of an organization that is not a host is not known: it must not read as `false`
    expect(organization).toMatchObject({ id: 21, type: 'ORGANIZATION' });
    expect(organization).not.toHaveProperty('isTrustedHost');
    expect(organization).not.toHaveProperty('host');
    expect(collective).toMatchObject({ id: 30, legacyId: 30, type: 'COLLECTIVE', slug: 'account-30' });
  });

  it('keeps the same collective for an account when it goes through the results again', async () => {
    const data = { accounts: { __typename: 'AccountCollection', nodes: [account('Collective', 30)] } };
    const { rerender } = setupPicker({}, data);
    await waitFor(() => expect(lastCollectives()).toHaveLength(1), SEARCH_TIMEOUT);
    const collectives = lastCollectives();

    rerender({ defaultCollectives: [] });

    // The select matches the selected options with the results by identity
    expect(lastCollectives()).not.toBe(collectives);
    expect(lastCollectives()[0]).toBe(collectives[0]);
  });

  it('leaves out the filters that are not set', async () => {
    const operations = renderPicker(
      { hostCollectiveIds: null as never, parentCollectiveIds: [] },
      { accounts: { __typename: 'AccountCollection', nodes: [account('Collective', 30)] } },
    );

    await waitFor(() => expect(lastCollectives()).toHaveLength(1), SEARCH_TIMEOUT);

    expect(operations[0].variables).toEqual({ searchTerm: '', limit: 20, skipGuests: true, includeArchived: false });
  });

  it('lists every type to include the vendors of every host, unless types are set', async () => {
    const data = { accounts: { __typename: 'AccountCollection', nodes: [account('Vendor', 40)] } };

    const operations = renderPicker({ includeAllVendors: true }, data);
    await waitFor(() => expect(lastCollectives()).toHaveLength(1), SEARCH_TIMEOUT);
    expect(operations[0].variables.type).toEqual(Object.values(AccountType));
    expect(operations[0].variables.type).toContain('VENDOR');
    expect(lastPickerProps().types).toBeUndefined();

    cleanup();
    const typedOperations = renderPicker({ includeAllVendors: true, types: ['COLLECTIVE', 'USER'] }, data);
    await waitFor(() => expect(typedOperations).toHaveLength(1), SEARCH_TIMEOUT);
    expect(typedOperations[0].variables.type).toEqual(['COLLECTIVE', 'INDIVIDUAL']);
  });

  it('uses the search of the caller as it is: its query, its variables and its results', async () => {
    const vendorsQuery = gql`
      query TestVendorSearch($hostSlug: String!, $searchTerm: String) {
        host(slug: $hostSlug) {
          id
          vendors(searchTerm: $searchTerm) {
            nodes {
              id
              slug
              type
            }
          }
        }
      }
    `;
    const vendor = { __typename: 'Vendor', id: 'v2-id-40', slug: 'vendor', type: 'VENDOR' };
    const getSearchVariables = (searchTerm: string) => ({ hostSlug: 'host', searchTerm });
    const getSearchResults = (data: any) => data?.host?.vendors?.nodes;

    const operations = renderPicker(
      { searchQuery: vendorsQuery, getSearchVariables, getSearchResults },
      { host: { __typename: 'Host', id: 'host', vendors: { __typename: 'VendorCollection', nodes: [vendor] } } },
    );

    await waitFor(() => expect(lastCollectives()).toEqual([vendor]), SEARCH_TIMEOUT);

    expect(operations[0].operationName).toBe('TestVendorSearch');
    expect(operations[0].variables).toEqual({ hostSlug: 'host', searchTerm: '' });
  });
});
