/**
 * Labels for the contributor info a host can request, shared by the request modal and the activity timeline. Kept
 * apart from the modal so the timeline does not load the address library.
 */

import React from 'react';
import { FormattedMessage } from 'react-intl';

import { ContributorInfoAddressField } from '@/lib/graphql/types/v2/graphql';

type AddressPart = { field: ContributorInfoAddressField; key: string; label: React.ReactNode };

/** Address parts, with their key in `location.structured` (or `country`) */
export const ADDRESS_PARTS: AddressPart[] = [
  {
    field: ContributorInfoAddressField.ADDRESS_LINE1,
    key: 'address1',
    label: <FormattedMessage defaultMessage="Street address" id="RequestContributorInfo.StreetAddress" />,
  },
  {
    field: ContributorInfoAddressField.ADDRESS_LINE2,
    key: 'address2',
    label: <FormattedMessage defaultMessage="Apartment, suite, etc." id="address.address2" />,
  },
  {
    field: ContributorInfoAddressField.CITY,
    key: 'city',
    label: <FormattedMessage defaultMessage="City" id="TE4fIS" />,
  },
  {
    field: ContributorInfoAddressField.POSTAL_CODE,
    key: 'postalCode',
    label: <FormattedMessage defaultMessage="Postal Code" id="address.postalCode" />,
  },
  {
    field: ContributorInfoAddressField.ZONE,
    key: 'zone',
    label: <FormattedMessage defaultMessage="State/Province" id="address.zone" />,
  },
  {
    field: ContributorInfoAddressField.COUNTRY,
    key: 'country',
    label: <FormattedMessage defaultMessage="Country" id="collective.country.label" />,
  },
];

/** List of requested fields */
export const RequestedContributorInfoList = ({
  legalName,
  address,
  addressParts,
}: {
  legalName: boolean;
  address: boolean;
  addressParts: AddressPart[];
}) => (
  <ul className="list-inside list-disc">
    {legalName && (
      <li>
        <FormattedMessage defaultMessage="Legal name" id="OozR1Y" />
      </li>
    )}
    {address && (
      <li>
        <FormattedMessage defaultMessage="Address" id="collective.address.label" />
        {addressParts.length > 0 && (
          <React.Fragment>
            {': '}
            {addressParts.map((part, idx) => (
              <React.Fragment key={part.key}>
                {idx > 0 && ', '}
                {part.label}
              </React.Fragment>
            ))}
          </React.Fragment>
        )}
      </li>
    )}
  </ul>
);
