/**
 * Vendor creation from the mini form (add funds, host expense creation): always through v2 `createVendor`.
 */
import React from 'react';
import type { Operation } from '@apollo/client';
import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { CollectiveType } from '../lib/constants/collectives';
import { withRequiredProviders } from '../test/providers';

import CreateCollectiveMiniForm from './CreateCollectiveMiniForm';

const createdVendor = {
  __typename: 'Vendor',
  id: 'vendor-v2-id',
  legacyId: 99,
  slug: 'acme',
  name: 'Acme',
  type: 'VENDOR',
  imageUrl: null,
};

/** Renders a vendor mini form for host 42 and returns the operations the API received */
const renderVendorForm = (props: Partial<React.ComponentProps<typeof CreateCollectiveMiniForm>> = {}) => {
  const operations: Operation[] = [];
  const link = new ApolloLink(operation => {
    operations.push(operation);
    return Observable.of({ data: { createVendor: createdVendor } });
  });
  const client = new ApolloClient({ link, cache: new InMemoryCache() });
  const onSuccess = jest.fn();
  const { container } = render(
    withRequiredProviders(
      <CreateCollectiveMiniForm
        type={CollectiveType.VENDOR}
        onCancel={jest.fn()}
        onSuccess={onSuccess}
        otherInitialValues={{ ParentCollectiveId: 42 }}
        {...props}
      />,
      { ApolloProvider: { client } },
    ),
  );
  const input = (name: string) => container.querySelector(`input[name="${name}"]`) as HTMLInputElement;
  return { operations, onSuccess, input };
};

const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create vendor' }));

describe('CreateCollectiveMiniForm, vendors', () => {
  it('creates the vendor with its contact, usable with every account when no account list is given', async () => {
    const { operations, onSuccess, input } = renderVendorForm();
    await userEvent.type(input('name'), 'Acme');
    await userEvent.type(input('vendorInfo.contact.name'), 'Jane Doe');
    await userEvent.type(input('vendorInfo.contact.email'), 'jane@example.com');
    await submit();

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(operations.map(op => op.operationName)).toEqual(['CreateVendorFromMiniForm']);
    expect(operations[0].variables).toEqual({
      host: { legacyId: 42 },
      vendor: { name: 'Acme', vendorInfo: { contact: { name: 'Jane Doe', email: 'jane@example.com' } } },
    });
    expect(onSuccess).toHaveBeenCalledWith(expect.objectContaining({ legacyId: 99, name: 'Acme' }));
  });

  it('restricts the vendor to the given accounts, and sends no contact when none is entered', async () => {
    const { operations, onSuccess, input } = renderVendorForm({ vendorVisibleToAccountIds: [7, 8] });
    await userEvent.type(input('name'), 'Acme');
    await submit();

    await waitFor(() => expect(onSuccess).toHaveBeenCalled());
    expect(operations[0].variables).toEqual({
      host: { legacyId: 42 },
      vendor: { name: 'Acme', canBeUsedWithAccounts: [{ legacyId: 7 }, { legacyId: 8 }] },
    });
  });
});
