import type { IntlShape } from 'react-intl';

import { verifyFieldLength } from '../../lib/form-utils';

export const validateOauthApplicationValues = (intl: IntlShape, values: object) => {
  const errors = {};
  verifyFieldLength(intl, errors, values, 'name', 3, 100);
  return errors;
};
