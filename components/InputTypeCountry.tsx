import React, { Component } from 'react';
import { getEmojiByCountryCode } from 'country-currency-emoji-flags';
import { isUndefined, orderBy } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { IntlShape } from 'react-intl';
import { FormattedMessage } from 'react-intl';

import fetchGeoLocation from '../lib/geolocation_api';
import { CountryIso } from '../lib/graphql/types/v2/graphql';
import { getIntlDisplayNames } from '../lib/i18n';
import injectIntl from '@/lib/injectIntl';

import { Flex } from './Grid';
import StyledSelect from './StyledSelect';
import { Span } from './Text';

type CountryOption = {
  label?: React.ReactNode;
  value?: string;
  country?: string;
};

type InputTypeCountryProps = {
  /** The id of the search input */
  inputId: string;
  onChange: (country: string) => void;
  name?: string;
  /** To force a specific locale */
  locale?: string;
  fontSize?: string;
  defaultValue?: string;
  /** Use this to control the component state */
  value?: string;
  /** Switch between display modes */
  mode?: 'select' | 'underlined';
  /** If true, we'll try to autodetect country form the IP */
  autoDetect?: boolean;
  /** From injectIntl */
  intl: IntlShape;
  /** Is this input required? */
  required?: boolean;
  /** Custom options **/
  customOptions?: CountryOption[];
};

/**
 * @deprecated Use InputCountry instead
 */
class InputTypeCountry extends Component<InputTypeCountryProps> {
  static defaultProps = { name: 'country', customOptions: [], fontSize: '14px' };

  constructor(props: InputTypeCountryProps) {
    super(props);
    this.countryNames = getIntlDisplayNames(props.intl.locale, 'region');
  }

  async componentDidMount() {
    if (this.props.autoDetect && !this.props.value && !this.props.defaultValue) {
      const country = await fetchGeoLocation();

      // Country may have been changed by the user by the time geolocation API respond
      if (country && !this.props.value && !this.props.defaultValue) {
        this.props.onChange(country);
      }
    }
  }

  countryNames: ReturnType<typeof getIntlDisplayNames>;

  generateCountryLabel(locale: string, countryCode: string) {
    const countryName = this.countryNames.of(countryCode);
    const emoji = getEmojiByCountryCode(countryCode);
    return (
      <Flex fontSize={this.props.fontSize} lineHeight="20px" fontWeight="500" title={countryName}>
        {emoji && <Span>{emoji}</Span>}
        &nbsp;&nbsp;
        <Span color="black.800">{countryName}</Span>
      </Flex>
    );
  }

  getOptions = memoizeOne(locale => {
    const options = Object.keys(CountryIso).map(code => {
      return {
        value: code,
        country: this.countryNames.of(code),
        label: this.generateCountryLabel(locale, code),
      };
    });

    return [...(this.props.customOptions ?? []), ...orderBy(options, 'country')];
  });

  getSelectedOption = memoizeOne((locale, country) => {
    if (!country) {
      return null;
    }

    const code = country.toUpperCase();
    const customOption = this.props.customOptions?.find(customOption => customOption.value === code);
    return (
      customOption || {
        value: code,
        label: this.generateCountryLabel(locale, code),
      }
    );
  });

  filterOptions(candidate: { data: CountryOption }, input: string) {
    if (input) {
      return (
        candidate.data.country?.toLowerCase()?.includes(input.toLowerCase()) ||
        candidate.data.value?.toLowerCase() === input.toLowerCase()
      );
    }
    return true;
  }

  render() {
    const { defaultValue, value, intl, onChange, locale, name, inputId, ...props } = this.props;
    const selectLocale = locale || intl.locale;
    // react-select ignores `defaultValue` when `value` is also passed, so only set one of them
    const valueProps = isUndefined(value)
      ? { defaultValue: defaultValue ? this.getSelectedOption(selectLocale, defaultValue) : undefined }
      : { value: this.getSelectedOption(selectLocale, value) };

    return (
      <StyledSelect<CountryOption>
        name={name}
        inputId={inputId}
        minWidth={150}
        options={this.getOptions(selectLocale)}
        filterOption={this.filterOptions}
        // The select is not clearable and every option has a value
        onChange={option => onChange(option!.value!)}
        {...valueProps}
        placeholder={<FormattedMessage id="InputTypeCountry.placeholder" defaultMessage="Please select your country" />}
        data-cy="country-select"
        {...props}
      />
    );
  }
}

export default injectIntl(InputTypeCountry);
