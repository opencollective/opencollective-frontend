import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../../../test/providers';

import TimelineItem from './TimelineItem';

describe('TimelineItem', () => {
  it('renders a fiscal host note activity with its note', () => {
    const activity = {
      id: 'activity-1',
      type: 'FISCAL_HOST_NOTE_SET',
      createdAt: new Date().toISOString(),
      data: { note: '<p>Watch out for this one</p>', noteType: 'WARNING' },
      individual: { id: 'individual-1', name: 'Alice Admin', slug: 'alice-admin' },
      fromAccount: { id: 'account-1', name: 'Bob Contributor', slug: 'bob-contributor' },
      account: { id: 'host-1', name: 'Fiscal Host', slug: 'fiscal-host' },
    } as unknown as React.ComponentProps<typeof TimelineItem>['activity'];

    render(withRequiredProviders(<TimelineItem activity={activity} />));

    expect(screen.getByRole('button', { name: 'Fiscal host warning' })).toBeInTheDocument();
    expect(screen.getByText('Fiscal host note')).toBeInTheDocument();
    expect(screen.getByText('Watch out for this one')).toBeInTheDocument();
    expect(document.body.textContent).toContain('Alice Admin');
    expect(document.body.textContent).toContain('added a fiscal host note on');
  });

  it.each<[string, { reason?: string }, string]>([
    ['FISCAL_HOST_ACCOUNT_BLOCKED', { reason: 'Fraudulent invoices' }, 'blocked'],
    ['FISCAL_HOST_ACCOUNT_UNBLOCKED', {}, 'lifted a block on'],
    ['FISCAL_HOST_BLOCKED_CONTRIBUTION_RECORDED', {}, 'recorded a contribution from the blocked account'],
  ])('renders %s', (type, data, message) => {
    const activity = {
      id: 'activity-3',
      type,
      createdAt: new Date().toISOString(),
      data,
      individual: { id: 'individual-1', name: 'Alice Admin', slug: 'alice-admin' },
      fromAccount: { id: 'account-1', name: 'Bob Contributor', slug: 'bob-contributor' },
      account: { id: 'host-1', name: 'Fiscal Host', slug: 'fiscal-host' },
    } as unknown as React.ComponentProps<typeof TimelineItem>['activity'];

    render(withRequiredProviders(<TimelineItem activity={activity} />));

    expect(document.body.textContent).toContain(message);
    if (data.reason) {
      expect(screen.getByText(data.reason)).toBeInTheDocument();
    }
  });

  it('humanizes activity types that have more than one underscore', () => {
    const activity = {
      id: 'activity-2',
      type: 'WEBHOOK_PAYPAL_RECEIVED',
      createdAt: new Date().toISOString(),
      data: {},
      individual: { id: 'individual-1', name: 'Alice Admin', slug: 'alice-admin' },
      account: { id: 'account-1', name: 'Acme', slug: 'acme' },
    } as unknown as React.ComponentProps<typeof TimelineItem>['activity'];

    render(withRequiredProviders(<TimelineItem activity={activity} />));

    expect(document.body.textContent).toContain('Webhook paypal received');
  });
});
