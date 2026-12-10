import { defineMessages, type IntlShape, type MessageDescriptor } from 'react-intl';

import { CollectiveType } from '../constants/collectives';

const TypesI18n = defineMessages({
  [CollectiveType.ORGANIZATION]: {
    id: 'CollectiveType.Organization',
    defaultMessage: '{count, plural, one {Organization} other {Organizations}}',
  },
  [CollectiveType.USER]: {
    id: 'CollectiveType.User',
    defaultMessage: '{count, plural, one {User} other {Users}}',
  },
  [CollectiveType.INDIVIDUAL]: {
    id: 'AccountType.Individual',
    defaultMessage: 'Individual',
  },
  [CollectiveType.COLLECTIVE]: {
    id: 'CollectiveType.Collective',
    defaultMessage: '{count, plural, one {Collective} other {Collectives}}',
  },
  [CollectiveType.EVENT]: {
    id: 'CollectiveType.Event',
    defaultMessage: '{count, plural, one {Event} other {Events}}',
  },
  [CollectiveType.PROJECT]: {
    id: 'CollectiveType.Project',
    defaultMessage: '{count, plural, one {Project} other {Projects}}',
  },
  [CollectiveType.FUND]: {
    id: 'CollectiveType.Fund',
    defaultMessage: '{count, plural, one {Fund} other {Funds}}',
  },
  [CollectiveType.VENDOR]: {
    id: 'CollectiveType.Vendor',
    defaultMessage: '{count, plural, one {Vendor} other {Vendors}}',
  },
  [CollectiveType.PLATFORM]: {
    id: 'CollectiveType.Platform',
    defaultMessage: '{count, plural, one {Platform} other {Platforms}}',
  },
  BENEFICIARY: {
    defaultMessage: '{count, plural, one {Beneficiary} other {Beneficiaries}}',
    id: 'thDZ5f',
  },
});

/**
 * Translate a collective type.
 *
 * @param {object} `intl` - see `injectIntl`
 * @param {string} `type`
 */
const formatCollectiveType = (
  intl: IntlShape,
  type: string | null | undefined,
  count = 1,
  { useBeneficiaryForVendor = false } = {},
): string => {
  const key = type === CollectiveType.VENDOR && useBeneficiaryForVendor ? 'BENEFICIARY' : type;
  const i18nMsg = TypesI18n[key as keyof typeof TypesI18n];
  // A type without a message (or a missing one) is returned as it is
  return i18nMsg ? intl.formatMessage(i18nMsg as MessageDescriptor, { count }) : (type as string);
};

export default formatCollectiveType;
