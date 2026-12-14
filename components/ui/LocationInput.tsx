import React, { Fragment, useRef } from 'react';
import type { Fixture } from '@ubilabs/react-geosuggest';
import Geosuggest from '@ubilabs/react-geosuggest';
import { isNil, omitBy, pick } from 'lodash-es';
import { X } from 'lucide-react';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';

import { useGoogleMaps } from '@/lib/google-maps';
import { cn } from '@/lib/utils';

import I18nAddressFields, { NewSimpleLocationFieldRenderer } from '@/components/I18nAddressFields';
import I18nFormatters from '@/components/I18nFormatters';

import InputCountry from '../InputCountry';
import MessageBox from '../MessageBox';

import { Button } from './Button';
import { BASE_INPUT_CLASS, Input } from './Input';
import { Label } from './Label';
import { Location } from './Location';
import { Skeleton } from './Skeleton';
import { Textarea } from './Textarea';

const removeCountryFromAddress = (address: string) => address.split(', ').slice(0, -1).join(', ');

const messages = defineMessages({
  online: { id: 'Location.online', defaultMessage: 'Online' },
});

type LocationInputValue = {
  name?: string | null;
  address?: string | null;
  country?: string | null;
  lat?: number | null;
  long?: number | null;
  structured?: Record<string, string> | null;
} | null;

// What Geosuggest gives on selection, or the online address: only the former has `gmaps` and `location`
type GeosuggestSelection = {
  isOnline?: boolean;
  address?: string;
  label?: string;
  gmaps?: {
    address_components: Array<{ types: string[]; short_name: string }>;
    adr_address: string;
    formatted_address: string;
  };
  location?: { lat: number; lng: number };
};

type LocationInputProps = {
  value: LocationInputValue | undefined;
  onChange: (location: LocationInputValue) => void;
  placeholder?: string;
  className?: string;
};

const LocationInput = ({ value, onChange, placeholder }: LocationInputProps) => {
  const intl = useIntl();
  const geoSuggestRef = useRef<Geosuggest>(null);
  const { loading: isLoadingGoogleMaps, isAvailable: isGoogleMapsAvailable } = useGoogleMaps();

  const handleChange = (value: GeosuggestSelection | null | undefined) => {
    if (!value) {
      return onChange(null);
    } else if (value.isOnline) {
      return onChange({ name: 'Online', address: value.address });
    }

    const country = value.gmaps!['address_components'].find(c => c.types.includes('country'))?.['short_name'];
    /* Use ADR microformat field `adr_address` because of more consistent formatting and since
       it also includes a single field for street address (with house number in the correct place depending on locality) */
    const adrAddress = value.gmaps!['adr_address'];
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
      address: removeCountryFromAddress(value.gmaps!.formatted_address),
      // Keep only the first part for location name
      name: value.label && value.label.replace(/,.+/, ''),
      country,
      lat: value.location!.lat,
      long: value.location!.lng,
      // `omitBy(isNil)` leaves no `undefined` value
      structured: omitBy(structured, isNil) as Record<string, string>,
    };

    return onChange(location);
  };

  if (isLoadingGoogleMaps) {
    return <Skeleton className="h-10 w-full" />;
  }

  return (
    <div className="flex flex-col gap-2">
      {!isGoogleMapsAvailable ? (
        <MessageBox withIcon type="warning">
          <FormattedMessage
            id="location.googleAutocompleteService.unavailable"
            values={{ service: 'Google Autocomplete Service', domain: 'maps.googleapis.com', lineBreak: <br /> }}
            defaultMessage={`Location field requires "{service}" to function.{lineBreak} Make sure "{domain}" is not blocked.`}
          />
        </MessageBox>
      ) : (
        <Fragment>
          <style>{`
            .geosuggest__suggests--hidden {
              display: none !important;
            }
            .geosuggest__suggests-wrapper {
              z-index: 2000;
            }
            .geosuggest__suggests {
              display: flex;
              flex-direction: column;
              margin-top: 1.25em;
              background-color: #FFF;
              border: 1px solid oklch(0.929 0.013 255.508);
              border-radius: 10px;
              margin-left: -1em;
              margin-right: -1em;
              overflow: hidden;
              box-shadow: 0 10px 15px -3px rgb(0 0 0 / 0.1), 0 4px 6px -4px rgb(0 0 0 / 0.1);

            }
            .geosuggest__item {
              cursor: pointer;
              padding: 8px 12px;
              &:hover {
                background-color: oklch(96.8% 0.007 247.896);
              }
            }
          `}</style>
          <div className="flex items-center gap-2">
            <Geosuggest
              className={cn(BASE_INPUT_CLASS, 'flex flex-col [&_input]:w-full [&_input]:border-0 [&_input]:outline-0')}
              onSuggestSelect={event => handleChange(event)}
              placeholder={placeholder}
              initialValue={value?.name ?? undefined}
              fixtures={
                [
                  {
                    label: intl.formatMessage(messages.online),
                    location: { lat: 0, lng: 0 },
                    className: 'fixture',
                    isOnline: true,
                  },
                ] as unknown as Fixture[]
              }
              ref={geoSuggestRef}
            />
            {value !== null && (
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  geoSuggestRef.current!.clear();
                  handleChange(null);
                }}
              >
                <X size="18" />
              </Button>
            )}
          </div>

          {value?.name === 'Online' ? (
            <div className="mt-2">
              <Label>
                <FormattedMessage id="OnlineAddress" defaultMessage="Online address" />
              </Label>
              <Input
                type="url"
                width="100%"
                placeholder="https://meet.jit.si/opencollective"
                defaultValue={value.address ?? undefined}
                onChange={({ target: { value } }) => {
                  handleChange({ isOnline: true, address: value });
                }}
              />
            </div>
          ) : (
            <Location location={value} />
          )}
        </Fragment>
      )}
    </div>
  );
};

const DEFAULT_LOCATION = {
  country: null,
  address: null,
  structured: null,
};

/**
 * A component to input a location. It tries to use the structured address if available,
 * and fallbacks on the raw address if not.
 */
type UserLocation = NonNullable<LocationInputValue>;

type UserLocationInputProps = {
  location: UserLocation | null | undefined;
  labelFontSize?: string;
  labelFontWeight?: string | number;
  onChange: (location: UserLocation) => void;
  errors?: { structured?: Record<string, string> };
  required?: boolean;
  onLoadSuccess?: () => void;
  useStructuredForFallback?: boolean;
};

export const UserLocationInput = ({
  location,
  labelFontSize = undefined,
  labelFontWeight = undefined,
  onChange,
  errors = undefined,
  required = true,
  onLoadSuccess = undefined,
  useStructuredForFallback = false,
}: UserLocationInputProps) => {
  const [useFallback, setUseFallback] = React.useState(false);
  const locationRef = React.useRef(location);
  locationRef.current = location;

  const updateLocation = React.useCallback(
    (patch: UserLocation | ((currentLocation: UserLocation) => UserLocation)) => {
      const currentLocation = locationRef.current || DEFAULT_LOCATION;
      onChange(typeof patch === 'function' ? patch(currentLocation) : patch);
    },
    [onChange],
  );

  const forceLegacyFormat = Boolean(!location?.structured && location?.address);
  const hasCountry = Boolean(location?.country);
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Label className="leading-normal">Country</Label>
        <InputCountry
          value={location?.country}
          onChange={country =>
            updateLocation(currentLocation => pick({ ...currentLocation, country }, ['country', 'structured']))
          }
        />
      </div>
      {hasCountry && !useFallback && !forceLegacyFormat ? (
        <I18nAddressFields
          selectedCountry={location?.country}
          value={location?.structured || {}}
          onLoadError={() => setUseFallback(true)} // TODO convert from structured to raw
          onLoadSuccess={onLoadSuccess}
          Component={NewSimpleLocationFieldRenderer}
          fieldProps={{ labelFontSize, labelFontWeight }}
          required={required}
          prefix=""
          errors={errors?.structured}
          onCountryChange={structured =>
            updateLocation(currentLocation => pick({ ...currentLocation, structured }, ['country', 'structured']))
          }
        />
      ) : useFallback ? (
        <MessageBox type="error" withIcon mt={2}>
          <FormattedMessage
            defaultMessage="Failed to load the structured address fields. Please reload the page or <SupportLink>contact support</SupportLink>."
            id="5A4zUi"
            values={I18nFormatters}
          />
        </MessageBox>
      ) : (
        <div className="flex flex-col gap-1">
          <Label className="leading-normal">
            <FormattedMessage id="collective.address.label" defaultMessage="Address" />
          </Label>
          <Textarea
            value={location?.address ?? undefined}
            onChange={e => {
              const address = e.target.value;
              if (!useStructuredForFallback) {
                updateLocation(currentLocation => pick({ ...currentLocation, address }, ['country', 'address']));
              } else {
                updateLocation(currentLocation =>
                  pick({ ...currentLocation, structured: { address1: address } }, ['country', 'structured']),
                );
              }
            }}
          />
        </div>
      )}
    </div>
  );
};

export default LocationInput;
