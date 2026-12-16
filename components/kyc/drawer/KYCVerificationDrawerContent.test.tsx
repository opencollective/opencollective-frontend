import '@testing-library/jest-dom';

import React from 'react';
import { ApolloClient, ApolloLink, InMemoryCache, Observable } from '@apollo/client';
import { render, screen } from '@testing-library/react';

import { KycProvider, KycVerificationStatus } from '@/lib/graphql/types/v2/graphql';
import { withRequiredProviders } from '../../../test/providers';

import { DashboardContext } from '@/components/dashboard/DashboardContext';
import { Sheet, SheetContent } from '@/components/ui/Sheet';

import type { KYCVerificationRow } from '../dashboard/KYCVerificationRequestsTable';

import { KYCVerificationDrawerContent } from './KYCVerificationDrawerContent';

const buildIndividual = (id: string, name: string) => ({
  __typename: 'Individual',
  id,
  publicId: id,
  name,
  slug: id,
  type: 'INDIVIDUAL',
  hasPublicProfile: true,
});

const verification = {
  id: 'kyc-1',
  status: KycVerificationStatus.VERIFIED,
  provider: KycProvider.MANUAL,
  requestedAt: '2026-01-01T00:00:00Z',
  account: buildIndividual('verified-user', 'Verified User'),
  verifiedData: {},
  providerData: {},
} as unknown as KYCVerificationRow;

const client = new ApolloClient({
  cache: new InMemoryCache(),
  link: new ApolloLink(
    () =>
      new Observable(observer => {
        observer.next({ data: {} });
        observer.complete();
      }),
  ),
});

describe('KYCVerificationDrawerContent', () => {
  it('links the verified user to their account details page in the dashboard', () => {
    render(
      withRequiredProviders(
        <DashboardContext.Provider
          value={
            {
              getProfileUrl: (account: { publicId: string }) => `/dashboard/test-host/people/${account.publicId}`,
            } as React.ContextType<typeof DashboardContext>
          }
        >
          <Sheet open>
            <SheetContent>
              <KYCVerificationDrawerContent verification={verification} getActions={() => ({})} />
            </SheetContent>
          </Sheet>
        </DashboardContext.Provider>,
        { ApolloProvider: { client } },
      ),
    );

    expect(screen.getByRole('link', { name: /Verified User/ })).toHaveAttribute(
      'href',
      '/dashboard/test-host/people/verified-user',
    );
  });
});
