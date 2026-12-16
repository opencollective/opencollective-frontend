import { createIntl } from 'react-intl';

import { CollectiveType } from '../../lib/constants/collectives';

import { ALL_SECTIONS } from './constants';
import { getMenuItems } from './menu-items';

const intl = createIntl({ locale: 'en', messages: {} });

const getSections = (type: string, features: Record<string, string> = {}, hasMoneyManagement?: boolean) => {
  const account = {
    id: 'account-id',
    slug: 'account',
    type,
    isHost: false,
    hasMoneyManagement: hasMoneyManagement ?? type === CollectiveType.ORGANIZATION,
    isActive: true,
    permissions: {},
    features,
  };
  const items = getMenuItems({ intl, account, LoggedInUser: null } as never);
  return (items || []).flatMap(item =>
    'subMenu' in item ? item.subMenu.map(subItem => subItem.section) : [item.section],
  );
};

describe('getMenuItems', () => {
  describe('custom email section', () => {
    it.each([CollectiveType.COLLECTIVE, CollectiveType.EVENT, CollectiveType.PROJECT])('is shown for a %s', type => {
      expect(getSections(type)).toContain(ALL_SECTIONS.CUSTOM_EMAIL);
    });

    it.each([CollectiveType.FUND, CollectiveType.ORGANIZATION])('is shown for a %s', type => {
      expect(getSections(type)).toContain(ALL_SECTIONS.CUSTOM_EMAIL);
    });

    it('is not shown for an organization without money management', () => {
      expect(getSections(CollectiveType.ORGANIZATION, {}, false)).not.toContain(ALL_SECTIONS.CUSTOM_EMAIL);
    });

    it('is not shown for an individual', () => {
      expect(getSections(CollectiveType.USER)).not.toContain(ALL_SECTIONS.CUSTOM_EMAIL);
    });

    it('is not shown when the account cannot receive contributions', () => {
      expect(getSections(CollectiveType.FUND, { RECEIVE_FINANCIAL_CONTRIBUTIONS: 'UNSUPPORTED' })).not.toContain(
        ALL_SECTIONS.CUSTOM_EMAIL,
      );
    });
  });
});
