import React from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { getCountryDisplayName } from '@/lib/i18n/countries';

import LoadingPlaceholder from './LoadingPlaceholder';
import { Span } from './Text';

/**
 * Displays a location object
 */
type LocationAddressProps = {
  location?: { address?: string | null; country?: string | null; structured?: Record<string, unknown> | null } | null;
  isLoading?: boolean;
  showMessageIfEmpty?: boolean;
  singleLine?: boolean;
};

/** For locations saved with structured fields only, without a formatted address */
const formatStructuredAddress = (structured: Record<string, unknown> | null | undefined, divider: string): string => {
  const { address1, address2, postalCode, city, zone } = structured || {};
  const cityLine = [postalCode, city, zone].filter(Boolean).join(' ');
  return [address1, address2, cityLine].filter(Boolean).join(divider);
};

const LocationAddress = ({
  location,
  isLoading = false,
  showMessageIfEmpty = false,
  singleLine = false,
}: LocationAddressProps) => {
  const intl = useIntl();
  if (isLoading) {
    return (
      <div>
        <LoadingPlaceholder height="1em" mb="0.5em" />
        <LoadingPlaceholder height="1em" mb="0.5em" />
        <LoadingPlaceholder height="1em" />
      </div>
    );
  }

  const address = location?.address || formatStructuredAddress(location?.structured, singleLine ? ', ' : '\n');
  const country = location?.country;
  if (!address && !country) {
    return !showMessageIfEmpty ? null : (
      <Span fontStyle="italic">
        <FormattedMessage id="LocationAddress.empty" defaultMessage="No address configured yet" />
      </Span>
    );
  }

  return (
    <React.Fragment>
      {address && <span className={singleLine ? undefined : 'whitespace-pre-line'}>{address}</span>}
      {address && country ? singleLine ? ', ' : <br /> : null}
      {country ? getCountryDisplayName(intl, country) : null}
    </React.Fragment>
  );
};

export default LocationAddress;
