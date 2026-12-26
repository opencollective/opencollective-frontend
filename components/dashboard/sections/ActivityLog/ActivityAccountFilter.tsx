import React from 'react';
import type { IntlShape } from 'react-intl';
import { defineMessage, useIntl } from 'react-intl';

import { CollectiveType } from '../../../../lib/constants/collectives';
import type { AccountActivityLogQuery } from '../../../../lib/graphql/types/v2/graphql';

import { CUSTOM_OPTIONS_POSITION } from '../../../CollectivePicker';
import CollectivePickerAsync from '../../../CollectivePickerAsync';
import { getSelectFilterStyles } from '../../../StyledSelectFilter';

const SELECT_STYLES = getSelectFilterStyles();

type AccountFilterOption = {
  id?: string;
  value?: { slug: string };
  isCustomOption?: boolean;
  label: string;
};

type FilterAccount = AccountActivityLogQuery['account'] | undefined;

const getCustomOptions = (intl: IntlShape, account: FilterAccount): AccountFilterOption[] => {
  const options: AccountFilterOption[] = [
    {
      value: account as AccountFilterOption['value'], // Undefined while loading, the picker is disabled until then
      isCustomOption: true,
      label: intl.formatMessage(defineMessage({ defaultMessage: 'Own account', id: 'ev5iix' })),
    },
  ];

  if (account && 'childrenAccounts' in account && Number(account.childrenAccounts?.totalCount) > 0) {
    options.push({
      id: '__CHILDREN_ACCOUNTS__',
      isCustomOption: true,
      label: intl.formatMessage(defineMessage({ defaultMessage: 'All children accounts', id: 'tHJuXX' })),
    });
  }
  if (account?.isHost) {
    options.push({
      id: '__HOSTED_ACCOUNTS__',
      isCustomOption: true,
      label: intl.formatMessage(defineMessage({ defaultMessage: 'All hosted accounts', id: 'M7USSD' })),
    });
  }

  return options;
};

const encodeOptions = (options: AccountFilterOption | AccountFilterOption[]) => {
  return !Array.isArray(options) ? options.id : options.map(option => option.value!.slug).join(',');
};

const decodeOption = (
  customOptions: AccountFilterOption[],
  value: string | undefined,
): AccountFilterOption | AccountFilterOption[] | undefined => {
  if (!value) {
    return customOptions[0];
  } else if (value === '__CHILDREN_ACCOUNTS__') {
    return customOptions.find(option => option.id === '__CHILDREN_ACCOUNTS__');
  } else if (value === '__HOSTED_ACCOUNTS__') {
    return customOptions.find(option => option.id === '__HOSTED_ACCOUNTS__');
  } else {
    return value.split(',').map(slug => ({ value: { slug }, label: slug }));
  }
};

type ActivityAccountFilterProps = {
  account: FilterAccount;
  value: string | undefined;
  onChange: (value: string | undefined) => void;
};

const ActivityAccountFilter = ({ account, value, onChange }: ActivityAccountFilterProps) => {
  const intl = useIntl();
  const customOptions = React.useMemo(() => getCustomOptions(intl, account), [account]);
  const selectedOption = React.useMemo(() => decodeOption(customOptions, value), [customOptions, value]);
  const isMulti = Array.isArray(selectedOption);
  const dispatchOptionsChange = (options: AccountFilterOption | AccountFilterOption[]) =>
    onChange(encodeOptions(options));

  // If selectedOption wasn't set while there's a value, it means that the value is invalid. In this case we reset to the default value.
  React.useEffect(() => {
    if (account && value && !selectedOption) {
      dispatchOptionsChange(customOptions[0]);
    }
  }, [account, value, selectedOption]);

  return (
    <CollectivePickerAsync
      inputId="activity-filter-account"
      isMulti={isMulti}
      preload
      useCompactMode
      isLoading={!account}
      disabled={!account}
      types={[CollectiveType.COLLECTIVE, CollectiveType.EVENT, CollectiveType.PROJECT, CollectiveType.FUND]}
      // The picker treats null like undefined, and is disabled while the account is missing
      hostCollectiveIds={(account?.isHost ? [account?.legacyId] : null) as number[] | undefined}
      parentCollectiveIds={(!account?.isHost ? [account?.legacyId] : null) as number[] | undefined}
      customOptions={customOptions}
      customOptionsPosition={CUSTOM_OPTIONS_POSITION.TOP}
      value={selectedOption}
      fontSize="12px"
      lineHeight="14px"
      styles={SELECT_STYLES}
      onChange={(
        options: AccountFilterOption | AccountFilterOption[],
        event?: { action?: string; option?: AccountFilterOption },
      ) => {
        if (event?.action === 'select-option') {
          // react-select sends `option` in multi mode, and a single option otherwise
          const selectedOption = (isMulti ? event.option : options) as AccountFilterOption;
          if (selectedOption.isCustomOption) {
            dispatchOptionsChange(selectedOption); // Switch back to single mode when selecting a custom option
          } else {
            dispatchOptionsChange(Array.isArray(options) ? options : [options]); // Switch to multi mode if we pick a collective
          }
        } else if ((options as AccountFilterOption[]).length === 0) {
          dispatchOptionsChange(customOptions[0]); // Switch back to single mode when clearing the selection
        } else {
          dispatchOptionsChange(options);
        }
      }}
    />
  );
};

export default ActivityAccountFilter;
