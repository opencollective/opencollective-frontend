/**
 * Address utilities using lib-address/lite for browser environments.
 * The lite version includes all 252+ countries in a single ~50kb bundle (19kb gzip)
 * without needing to register individual countries.
 */
import type { getCountryFields as _typeGetCountryFields } from 'lib-address';
import { getCountryData, getCountryFields } from 'lib-address/lite';
import { startCase } from 'lodash-es';
import { defineMessages, type IntlShape } from 'react-intl';

/**
 * Structured address type used in Open Collective
 */
export type StructuredAddress = {
  address1?: string;
  address2?: string;
  city?: string;
  postalCode?: string;
  zone?: string;
};

type CountryData = NonNullable<ReturnType<typeof getCountryData>>;
type AddressInputField = 'addressLine1' | 'addressLine2' | 'city' | 'state' | 'zip';

/**
 * Field mapping from Open Collective field names to lib-address field names
 */
const FIELD_NAME_MAP: Record<keyof StructuredAddress, AddressInputField> = {
  address1: 'addressLine1',
  address2: 'addressLine2',
  city: 'city',
  zone: 'state',
  postalCode: 'zip',
};

const i18nLabels = defineMessages({
  address1: {
    id: 'collective.address.label',
    defaultMessage: 'Address',
  },
  address2: {
    id: 'address.address2',
    defaultMessage: 'Apartment, suite, etc.',
  },
  city: {
    defaultMessage: 'City',
    id: 'TE4fIS',
  },
  zone: {
    id: 'address.zone',
    defaultMessage: 'State/Province',
  },
  postalCode: {
    id: 'address.postalCode',
    defaultMessage: 'Postal Code',
  },
});

/**
 * Fields that are used in Open Collective address forms
 */
const OC_ADDRESS_FIELDS = ['address1', 'address2', 'city', 'zone', 'postalCode'] as const;

export type Zone = {
  code: string;
  name: string;
};

export type AddressFieldConfig = {
  name: string;
  label: string;
  required: boolean;
  zones?: Zone[];
};

/**
 * Parse the format string from lib-address to determine field order
 * Format uses codes like %A (address), %C (city), %S (state), %Z (zip)
 */
function parseFormatString(formatString: string): (keyof StructuredAddress)[] {
  // Map of format codes to OC field names
  const formatCodeMap: Record<string, keyof StructuredAddress> = {
    A: 'address1', // Address line 1 (address2 follows address1)
    C: 'city',
    S: 'zone', // State/Province
    Z: 'postalCode', // Zip/Postal code
  };

  const orderedFields: (keyof StructuredAddress)[] = [];
  const regex = /%([ACSZ])/g;
  let match;

  while ((match = regex.exec(formatString)) !== null) {
    const code = match[1];
    const fieldName = formatCodeMap[code];
    if (fieldName && !orderedFields.includes(fieldName)) {
      orderedFields.push(fieldName);
      // address2 always follows address1
      if (fieldName === 'address1') {
        orderedFields.push('address2');
      }
    }
  }

  return orderedFields;
}

/** Fields of the country's format in display order, or all fields when there is no format */
function getOrderedFields(countryData: CountryData | undefined): readonly (keyof StructuredAddress)[] {
  if (countryData?.lfmt) {
    const parsedOrder = parseFormatString(countryData.lfmt);
    if (parsedOrder.length > 0) {
      return parsedOrder;
    }
  }

  return OC_ADDRESS_FIELDS;
}

const i18nFieldLabel = (intl: IntlShape, name: string) => {
  const label = i18nLabels[name as keyof typeof i18nLabels];
  return label ? intl.formatMessage(label) : startCase(name);
};

/**
 * Get address form fields configuration for a country
 * Returns fields in display order with labels and required status
 * @param countryCode - ISO 3166-1 alpha-2 country code
 * @param _locale - Locale for labels (currently unused, lib-address/lite uses default labels)
 */
export function getAddressFormFields(
  countryCode: string,
  intl: IntlShape,
): {
  fields: AddressFieldConfig[];
  optionalFields: string[];
} {
  // Get field requirements from lib-address/lite
  const fieldRequirements = getCountryFields(countryCode) as ReturnType<typeof _typeGetCountryFields>;
  if (!fieldRequirements) {
    // Fallback to all fields with default requirements
    return {
      fields: OC_ADDRESS_FIELDS.map(name => ({
        name,
        label: i18nFieldLabel(intl, name),
        required: name === 'address1',
      })),
      optionalFields: OC_ADDRESS_FIELDS.filter(name => name !== 'address1'),
    };
  }

  // Get country data for format string and subdivisions
  const countryData = getCountryData(countryCode) as CountryData;
  const orderedFields = getOrderedFields(countryData);

  // Get zones (sub_regions) for countries with states/provinces
  const zones: Zone[] = (countryData?.sub_regions || []).map(region => ({
    code: region.key,
    name: region.name as unknown as string, // wrongly typed in lib-address
  }));

  // Build field configurations
  const optionalFields: string[] = [];
  const fields: AddressFieldConfig[] = [];

  for (const ocFieldName of orderedFields) {
    const libFieldName = FIELD_NAME_MAP[ocFieldName];
    const requirement = fieldRequirements[libFieldName as keyof typeof fieldRequirements];

    // Skip fields that are not used for this country
    if (requirement === undefined && ocFieldName !== 'address2') {
      continue;
    }

    const isRequired = requirement === 'required';
    if (!isRequired) {
      optionalFields.push(ocFieldName);
    }

    const fieldConfig: AddressFieldConfig = {
      name: ocFieldName,
      label: i18nFieldLabel(intl, ocFieldName),
      required: isRequired,
    };

    // Add zones for the zone field if applicable
    if (ocFieldName === 'zone' && zones.length > 0) {
      fieldConfig.zones = zones;
    }

    fields.push(fieldConfig);
  }

  return { fields, optionalFields };
}

type StructuredAddressErrorCode = 'required' | 'format';

/**
 * Checks a structured address against the country's address format, like the API does when it formats the address
 * (`server/lib/address` in opencollective-api): required fields, state codes and the format of the zip when there is
 * one. Returns the errors by field, empty when the address is valid or the country is unknown.
 */
export function getStructuredAddressErrors(
  countryCode: string,
  structured: StructuredAddress,
): Partial<Record<keyof StructuredAddress, StructuredAddressErrorCode>> {
  const fieldRequirements = getCountryFields(countryCode) as ReturnType<typeof _typeGetCountryFields>;
  const countryData = getCountryData(countryCode) as CountryData;
  if (!fieldRequirements || !countryData) {
    return {};
  }

  const errors: Partial<Record<keyof StructuredAddress, StructuredAddressErrorCode>> = {};
  for (const ocFieldName of OC_ADDRESS_FIELDS) {
    const libFieldName = FIELD_NAME_MAP[ocFieldName];
    const requirement = fieldRequirements[libFieldName as keyof typeof fieldRequirements];
    if (requirement === 'required' && !structured[ocFieldName]?.trim()) {
      errors[ocFieldName] = 'required';
    }
  }

  const subRegions = countryData.sub_regions || [];
  const zone = structured.zone?.trim();
  if (!errors.zone && zone && subRegions.length > 0 && !subRegions.some(region => region.key === zone)) {
    errors.zone = 'format';
  }

  const zip = structured.postalCode?.trim();
  if (zip && countryData.zip) {
    const subRegionZip = subRegions.find(region => region.key === zone)?.zip;
    if (
      !new RegExp(`^(?:${countryData.zip})$`).test(zip) ||
      (subRegionZip && !new RegExp(`^(?:${subRegionZip})`).test(zip))
    ) {
      errors.postalCode = 'format';
    }
  }

  return errors;
}

/**
 * Returns the non-empty fields of a structured address that the country uses, with the state as a subdivision code
 * (dropped when it does not match one), like the address fields do when they load an address.
 */
export function normalizeStructuredAddress(countryCode: string, structured: StructuredAddress): StructuredAddress {
  const fieldRequirements = getCountryFields(countryCode) as ReturnType<typeof _typeGetCountryFields>;
  const countryData = getCountryData(countryCode) as CountryData;
  const subRegions = countryData?.sub_regions || [];
  // Same selection as the displayed fields, see `getAddressFormFields`
  const displayedFields = fieldRequirements ? getOrderedFields(countryData) : OC_ADDRESS_FIELDS;
  const normalized: StructuredAddress = {};
  for (const ocFieldName of displayedFields) {
    const value = structured[ocFieldName];
    const isUsed =
      !fieldRequirements || ocFieldName === 'address2' || fieldRequirements[FIELD_NAME_MAP[ocFieldName]] !== undefined;
    if (value && isUsed) {
      normalized[ocFieldName] = value;
    }
  }

  if (normalized.zone && subRegions.length > 0) {
    const zone = normalized.zone.toLowerCase();
    const region =
      subRegions.find(region => region.key === normalized.zone) ||
      subRegions.find(region => (region.name as unknown as string).toLowerCase() === zone);
    if (region) {
      normalized.zone = region.key;
    } else {
      delete normalized.zone;
    }
  }

  return normalized;
}
