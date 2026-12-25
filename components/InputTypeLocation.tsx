import React, { createRef, Fragment } from 'react';
import { Clear } from '@styled-icons/material/Clear';
import { themeGet } from '@styled-system/theme-get';
import type { Fixture as GeosuggestFixture } from '@ubilabs/react-geosuggest';
import Geosuggest from '@ubilabs/react-geosuggest';
import { isNil, omitBy } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';
import { styled } from 'styled-components';
import { isURL } from 'validator';

import { useGoogleMaps } from '@/lib/google-maps';
import injectIntl from '@/lib/injectIntl';

import { Skeleton } from './ui/Skeleton';
import Container from './Container';
import Location from './Location';
import MessageBox from './MessageBox';
import StyledInput from './StyledInput';
import StyledInputField from './StyledInputField';
import { Span } from './Text';

const ClearIcon = styled(Clear)`
  height: 20px;
  width: 20px;
  cursor: pointer;
`;

const GeoSuggestItem = styled(Geosuggest)`
  .geosuggest {
    font-size: 18px;
    font-size: 0.65rem;
    position: relative;
    text-align: left;
  }
  .geosuggest__input {
    min-height: 36px;
    border: 1px solid ${themeGet('colors.black.300')};
    border-radius: 4px;
    color: ${themeGet('colors.black.800')};
    overflow: scroll;
    max-height: 100%;
    min-width: 0;
    width: 100%;
    flex: 1 1 auto;
    font-size: 14px;
    line-height: 1.5;
    overflow: scroll;
    padding-top: 0;
    padding-bottom: 0;
    padding-left: 8px;
    padding-right: 8px;
    box-sizing: border-box;
    outline: none;
    background-color: ${themeGet('colors.white.full')};
    border-color: ${themeGet('colors.black.300')};
    box-sizing: border-box;
    &:disabled {
      background-color: ${themeGet('colors.black.50')};
      cursor: not-allowed;
    }

    &:hover:not(:disabled) {
      border-color: ${themeGet('colors.primary.300')};
    }

    &:focus:not(:disabled) {
      border-color: ${themeGet('colors.primary.500')};
    }

    &::placeholder {
      color: ${themeGet('colors.black.400')};
    }
  }
  .geosuggest__suggests {
    top: 100%;
    left: 0;
    right: 0;
    max-height: 25em;
    padding: 0;
    margin-top: -2px;
    background: ${themeGet('colors.white.full')};
    border: 1px solid ${themeGet('colors.black.300')};
    border-radius: 4px;
    border-top-width: 0;
    overflow-x: hidden;
    overflow-y: auto;
    list-style: none;
    margin-top: 1px;
    z-index: 5;
    -webkit-transition:
      max-height 0.2s,
      border 0.2s;
    transition:
      max-height 0.2s,
      border 0.2s;
  }
  .geosuggest__suggests--hidden {
    max-height: 0;
    overflow: hidden;
    border-width: 0;
  }

  /**
  * A geosuggest item
  */
  .geosuggest__item {
    font-size: 12px;
    padding: 1em 0.65em;
    cursor: pointer;
    margin: 0;
  }
  .geosuggest__item:hover,
  .geosuggest__item:focus {
    background: ${themeGet('colors.primary.100')};
  }
`;

type InputTypeLocationValue = {
  name?: string;
  address?: string;
  country?: string;
  lat?: number;
  long?: number;
  structured?: Record<string, string>;
};

/** A suggestion selected in the Geosuggest input, or the "Online" pseudo location */
type LocationSuggest =
  | { isOnline: true; address?: string }
  | {
      isOnline?: false;
      label?: string;
      location: { lat: number; lng: number };
      gmaps: {
        address_components: { types: string[]; short_name: string }[];
        adr_address: string;
        formatted_address: string;
      };
    };

type InputTypeLocationProps = {
  value?: InputTypeLocationValue;
  intl: IntlShape;
  className?: string;
  onChange: (location: InputTypeLocationValue | null) => void;
  options?: Record<string, unknown>;
  placeholder?: string;
  /** Set by the default export once Google Maps has loaded */
  isGoogleMapsAvailable: boolean;
};

type InputTypeLocationState = {
  value: InputTypeLocationValue | null | undefined;
  eventUrlError: boolean;
};

class InputTypeLocation extends React.Component<InputTypeLocationProps, InputTypeLocationState> {
  constructor(props: InputTypeLocationProps) {
    super(props);
    this.handleChange = this.handleChange.bind(this);
    this.state = { value: props.value || {}, eventUrlError: false };
    this.messages = defineMessages({
      online: {
        id: 'Location.online',
        defaultMessage: 'Online',
      },
    });
    this.geoSuggestRef = createRef<Geosuggest>();
  }

  componentDidUpdate(prevProps: InputTypeLocationProps) {
    if (this.props.value !== prevProps.value) {
      this.setState({ value: this.props.value });
    }
  }

  geoSuggestRef: React.RefObject<Geosuggest | null>;

  messages: Record<string, { id: string; defaultMessage: string }>;

  removeCountryFromAddress(address: string) {
    return address.split(', ').slice(0, -1).join(', ');
  }

  handleChange(value: LocationSuggest | null) {
    if (!value) {
      this.setState({ value: null });
      return this.props.onChange(null);
    } else if (value.isOnline === true) {
      const location = { name: 'Online', address: value.address };
      this.setState({ value: location });
      return this.props.onChange(location);
    }

    const country = value.gmaps['address_components'].find(c => c.types.includes('country'))?.['short_name'];

    /* Use ADR microformat field `adr_address` because of more consistent formatting and since
       it also includes a single field for street address (with house number in the correct place depending on locality) */
    const adrAddress = value.gmaps['adr_address'];
    const parser = new DOMParser();
    const adrAddressDoc = parser.parseFromString(adrAddress, 'text/html');
    const structured = {
      address1: adrAddressDoc.querySelector('.street-address')?.textContent,
      address2: adrAddressDoc.querySelector('.extended-address')?.textContent,
      postalCode: adrAddressDoc.querySelector('.postal-code')?.textContent,
      city: adrAddressDoc.querySelector('.locality')?.textContent,
      zone: adrAddressDoc.querySelector('.region')?.textContent,
    };

    const location = {
      // Remove country from address
      address: this.removeCountryFromAddress(value.gmaps.formatted_address),
      // Keep only the first part for location name
      name: value.label && value.label.replace(/,.+/, ''),
      country,
      lat: value.location.lat,
      long: value.location.lng,
      // Nil entries were removed
      structured: omitBy(structured, isNil) as Record<string, string>,
    };

    this.setState({ value: location });
    return this.props.onChange(location);
  }

  render() {
    const options = this.props.options || {};
    const autoCompleteNotAvailable = !this.props.isGoogleMapsAvailable;
    return (
      <div>
        {autoCompleteNotAvailable ? (
          <MessageBox withIcon type="warning">
            <FormattedMessage
              id="location.googleAutocompleteService.unavailable"
              values={{ service: 'Google Autocomplete Service', domain: 'maps.googleapis.com', lineBreak: <br /> }}
              defaultMessage={`Location field requires "{service}" to function.{lineBreak} Make sure "{domain}" is not blocked.`}
            />
          </MessageBox>
        ) : (
          <Fragment>
            <Container position="relative">
              <GeoSuggestItem
                // The suggestions have the Google Maps `gmaps` result attached
                onSuggestSelect={event => this.handleChange(event as LocationSuggest)}
                placeholder={this.props.placeholder}
                initialValue={this.props.value?.name}
                fixtures={[
                  // `isOnline` is read back from the selected suggest; the library fixture type does not declare it
                  {
                    label: this.props.intl.formatMessage(this.messages.online),
                    location: { lat: 0, lng: 0 },
                    isOnline: true,
                  } as GeosuggestFixture & { isOnline: boolean },
                ]}
                {...options}
                ref={this.geoSuggestRef}
              />
              <Container position="absolute" top="0.5em" right="1em">
                <ClearIcon
                  onClick={() => {
                    // The input is mounted along with this icon
                    this.geoSuggestRef.current!.clear();
                    this.handleChange(null);
                  }}
                />
              </Container>
            </Container>

            {this.state.value?.name === 'Online' ? (
              <StyledInputField
                mt={3}
                labelProps={{ fontWeight: '700', fontSize: '16px' }}
                labelColor="black.800"
                label="URL (public)"
                error={this.state.eventUrlError}
              >
                {field => (
                  <div>
                    <StyledInput
                      {...field}
                      width="100%"
                      placeholder="https://meet.jit.si/opencollective"
                      defaultValue={this.state.value!.address}
                      onBlur={e => {
                        if (e.target.value && !isURL(e.target.value)) {
                          this.setState({ eventUrlError: true });
                        }
                      }}
                      onChange={({ target: { value } }) => {
                        this.setState({ eventUrlError: !isURL(value) });
                        this.handleChange({ isOnline: true, address: value });
                      }}
                    />
                    {this.state.eventUrlError && (
                      <Span display="block" color="red.500" fontSize="12px" mt={1}>
                        <FormattedMessage
                          id="InvalidURL"
                          defaultMessage="Invalid URL. It must start with http:// or https://."
                        />
                      </Span>
                    )}
                  </div>
                )}
              </StyledInputField>
            ) : (
              <Location location={this.state.value} showTitle={false} />
            )}
          </Fragment>
        )}
      </div>
    );
  }
}

const InputTypeLocationWithIntl = injectIntl(InputTypeLocation);

/** The address autocomplete needs Google Maps: load it before rendering the input */
const InputTypeLocationWithGoogleMaps = (
  props: Omit<React.ComponentProps<typeof InputTypeLocationWithIntl>, 'isGoogleMapsAvailable'>,
) => {
  const { loading, isAvailable } = useGoogleMaps();
  return loading ? (
    <Skeleton className="h-9 w-full" />
  ) : (
    <InputTypeLocationWithIntl {...props} isGoogleMapsAvailable={isAvailable} />
  );
};

export default InputTypeLocationWithGoogleMaps;
