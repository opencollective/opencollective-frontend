import React, { useCallback, useMemo } from 'react';
import { getEmojiByCountryCode } from 'country-currency-emoji-flags';
import { orderBy } from 'lodash-es';
import { useIntl } from 'react-intl';

import type { Location } from '../lib/graphql/types/v2/graphql';
import { CountryIso } from '../lib/graphql/types/v2/graphql';
import { getIntlDisplayNames } from '../lib/i18n';

import { ComboSelect } from './ComboSelect';
import { Span } from './Text';

type InputCountryProps = {
  value: Location['country'];
  onChange: (value: Location['country']) => void;
  disabled?: boolean;
};

const InputCountry = (props: InputCountryProps) => {
  const intl = useIntl();
  const countryNames = useMemo(() => getIntlDisplayNames(intl.locale, 'region'), [intl.locale]);

  const generateCountryLabel = useCallback(
    (countryCode: string) => {
      const countryName = countryNames.of(countryCode);
      const emoji = getEmojiByCountryCode(countryCode);
      return (
        <div title={countryName}>
          {emoji && <Span>{emoji}</Span>}
          &nbsp;&nbsp;
          <Span color="black.800">{countryName}</Span>
        </div>
      );
    },
    [countryNames],
  );

  const options = useMemo(() => {
    const options = Object.keys(CountryIso).map(code => {
      return {
        value: code,
        label: generateCountryLabel(code),
        country: countryNames.of(code),
        // Every ISO country code has a display name
        keywords: [code, countryNames.of(code)!],
      };
    });
    return orderBy(options, 'country');
  }, [countryNames, generateCountryLabel]);

  const { onChange: onChangeCallback } = props;
  const onChange = React.useCallback(
    (value: string) => {
      onChangeCallback(value);
    },
    [onChangeCallback],
  );

  return (
    <ComboSelect
      inputPlaceholder={intl.formatMessage({ defaultMessage: 'Search countries...', id: '37zpJw' })}
      placeholder={intl.formatMessage({
        defaultMessage: 'Please select your country',
        id: 'InputTypeCountry.placeholder',
      })}
      // `ComboSelect` forwards the value to a controlled select: `null` is kept as is
      value={props.value as string | undefined}
      disabled={props.disabled}
      onChange={onChange}
      isSearchable
      options={options}
    />
  );
};

export default InputCountry;
