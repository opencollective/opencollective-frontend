import React from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { withRequiredProviders } from '../test/providers';

import Avatar from './Avatar';
import { HostBlockSummary } from './HostBlockInfo';

const block = {
  reason: 'Fraudulent invoices',
  createdAt: '2026-12-10T12:00:00.000Z',
  createdBy: { name: 'Alice Admin' },
};
const account = { type: 'USER', name: 'Alice', slug: 'alice' };
const warning = { type: 'WARNING' as const, note: '<p>Watch out</p>' };

const renderAvatar = (collective: React.ComponentProps<typeof Avatar>['collective'], size = 40) =>
  render(withRequiredProviders(<Avatar size={size} collective={collective} />));

describe('Avatar of a blocked account', () => {
  it('shows the block icon, with the reason on hover', async () => {
    const { container } = renderAvatar({ ...account, hostBlocks: [block] });

    expect(container.querySelector('[data-cy="avatar-blocked"] svg.lucide-ban')).toBeInTheDocument();

    await userEvent.hover(container.firstElementChild!);
    expect((await screen.findAllByText('Fraudulent invoices'))[0]).toBeInTheDocument();
  });

  it('shows a single block icon when there is also a note, and both on hover', async () => {
    const { container } = renderAvatar({ ...account, hostBlocks: [block], fiscalHostNote: warning });

    expect(container.querySelectorAll('svg')).toHaveLength(1);
    expect(container.querySelector('svg.lucide-ban')).toBeInTheDocument();

    await userEvent.hover(container.firstElementChild!);
    expect((await screen.findAllByText('Fraudulent invoices'))[0]).toBeInTheDocument();
    expect(screen.getAllByText('Watch out')[0]).toBeInTheDocument();
  });

  it('keeps the icon on small avatars, where notes are a dot', () => {
    const { container } = renderAvatar({ ...account, hostBlocks: [block] }, 16);
    expect(container.querySelector('svg.lucide-ban')).toBeInTheDocument();
  });

  it('shows nothing once there is no block left', () => {
    const { container } = renderAvatar({ ...account, hostBlocks: [] });
    expect(container.querySelector('svg')).toBeNull();
  });
});

describe('HostBlockSummary', () => {
  it('shows the reason and who blocked', () => {
    render(withRequiredProviders(<HostBlockSummary block={block} />));
    expect(screen.getByText('Blocked')).toBeInTheDocument();
    expect(screen.getByText('Fraudulent invoices')).toBeInTheDocument();
    expect(screen.getByText('Blocked by Alice Admin')).toBeInTheDocument();
  });

  it('explains what being blocked entails when asked to', () => {
    const { rerender } = render(withRequiredProviders(<HostBlockSummary block={block} />));
    expect(screen.queryByText(/can't contribute or submit expenses/)).toBeNull();

    rerender(withRequiredProviders(<HostBlockSummary block={block} showEffects />));
    expect(screen.getByText(/can't contribute or submit expenses/)).toBeInTheDocument();
  });

  it('leaves the author out when unknown', () => {
    render(withRequiredProviders(<HostBlockSummary block={{ ...block, createdBy: null }} />));
    expect(screen.queryByText(/Blocked by/)).toBeNull();
  });
});
