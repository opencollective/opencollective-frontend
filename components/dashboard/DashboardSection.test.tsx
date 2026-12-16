import React from 'react';
import { render, screen } from '@testing-library/react';

import { withRequiredProviders } from '../../test/providers';

import { ROOT_PROFILE_KEY, ROOT_SECTIONS, SECTIONS } from './constants';
import { DashboardContext, type DashboardContextType } from './DashboardContext';
import DashboardSection from './DashboardSection';

const mockLoggedInUser = { isRoot: false };
jest.mock('../../lib/hooks/useLoggedInUser', () => () => ({ LoggedInUser: mockLoggedInUser }));

jest.mock('./sections/Team', () => ({
  __esModule: true,
  default: ({ accountSlug }: { accountSlug: string }) => <div>Team section for {accountSlug}</div>,
}));

jest.mock('../root-actions/MergeAccountsForm', () => ({
  __esModule: true,
  default: () => <div>Merge accounts root action</div>,
}));

jest.mock('./sections/Vendors', () => {
  throw new Error('Chunk failed to load');
});

const account = { slug: 'jane' } as React.ComponentProps<typeof DashboardSection>['account'];

const renderSection = (section: string, activeSlug = 'jane') =>
  render(
    withRequiredProviders(
      <DashboardContext.Provider value={{ activeSlug } as DashboardContextType}>
        <DashboardSection section={section} account={account} />
      </DashboardContext.Provider>,
    ),
  );

describe('DashboardSection', () => {
  beforeEach(() => {
    mockLoggedInUser.isRoot = false;
  });

  it('shows the loading placeholder while the section loads, then the section', async () => {
    const { container } = renderSection(SECTIONS.TEAM);
    expect(screen.queryByText('Team section for jane')).not.toBeInTheDocument();
    expect(container.querySelectorAll('.w-full.pb-6 > div')).toHaveLength(2);

    expect(await screen.findByText('Team section for jane')).toBeInTheDocument();
    expect(container.querySelector('.pb-6')).not.toBeInTheDocument();
  });

  it('loads root actions for root users on the root profile', async () => {
    mockLoggedInUser.isRoot = true;
    renderSection(ROOT_SECTIONS.MERGE_ACCOUNTS, ROOT_PROFILE_KEY);
    expect(await screen.findByText('Merge accounts root action')).toBeInTheDocument();
  });

  it('does not show root actions to other users', () => {
    renderSection(ROOT_SECTIONS.MERGE_ACCOUNTS, ROOT_PROFILE_KEY);
    expect(screen.getByText(/not found/i)).toBeInTheDocument();
  });

  it('shows the section error when the section code fails to load', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    renderSection(SECTIONS.VENDORS);
    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();
  });

  it('recovers from a section error when navigating to another section', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = renderSection(SECTIONS.VENDORS);
    expect(await screen.findByText('Something went wrong')).toBeInTheDocument();

    rerender(
      withRequiredProviders(
        <DashboardContext.Provider value={{ activeSlug: 'jane' } as DashboardContextType}>
          <DashboardSection section={SECTIONS.TEAM} account={account} />
        </DashboardContext.Provider>,
      ),
    );
    expect(await screen.findByText('Team section for jane')).toBeInTheDocument();
    expect(screen.queryByText('Something went wrong')).not.toBeInTheDocument();
  });
});
