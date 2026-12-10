import { createIntl } from 'react-intl';

import { AccountType } from '../../lib/graphql/types/v2/graphql';

import { getNotification } from '../../pages/dashboard';

// The sections pull in the whole dashboard, with ESM dependencies jest can't load
jest.mock('../../components/dashboard/DashboardSection', () => () => null);

const intl = createIntl({ locale: 'en', onError: () => {} });

const getArchivedNotification = (type: AccountType) =>
  getNotification(intl, { type, name: 'Jane', isArchived: true } as Parameters<typeof getNotification>[1]);

describe('dashboard notification for archived accounts', () => {
  it('talks about the account for individuals', () => {
    expect(getArchivedNotification(AccountType.INDIVIDUAL)).toMatchObject({
      type: 'warning',
      title: 'Account has been archived.',
      description: 'This account has been archived and is no longer active.',
    });
  });

  it('names other accounts and their type', () => {
    expect(getArchivedNotification(AccountType.COLLECTIVE)).toMatchObject({
      type: 'warning',
      title: 'Jane has been archived.',
      description: 'This collective has been archived and is no longer active.',
    });
  });
});
