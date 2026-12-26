import type { z } from 'zod';

import { generateInitialValuesFromSchema, getInputAttributesFromZodSchema } from '../../../../FormikZod';
import {
  Chapter3Status,
  FederalTaxClassification,
  NFFEStatus,
  SubmitterType,
  TaxFormType,
  TypeOfLimitationOnBenefitsProvisions,
} from '../common';
import { getInitialValuesForW8BenE, W8BenETaxFormValuesSchema } from '../W8BenEForm';
import { getInitialValuesForW8Ben, W8BenTaxFormValuesSchema } from '../W8BenForm';
import { getInitialValuesForW9, getW9TaxFormValuesSchema } from '../W9Form';

// `lib/address` loads an ESM-only package; these tests don't render addresses
jest.mock('../../../../../lib/address', () => ({ getAddressFormFields: () => ({ fields: [], optionalFields: [] }) }));

const FTIN_ERROR = 'Enter your foreign tax identifying number, or check the box below if it is not required';

/** Returns the validation messages of a schema, keyed by field path */
const getErrors = (schema: z.ZodTypeAny, values: Record<string, unknown>): Record<string, string[]> => {
  const result = schema.safeParse(values);
  if (result.success) {
    return {};
  }

  const errors: Record<string, string[]> = {};
  for (const issue of result.error.issues) {
    const path = issue.path.join('.');
    errors[path] = [...(errors[path] || []), issue.message];
  }
  return errors;
};

const baseValues = {
  isUSPersonOrEntity: false,
  email: 'jane@example.com',
  signer: { firstName: 'Jane', middleName: '', lastName: 'Doe' },
  isSigned: true,
  hasConfirmedTOS: true,
};

const account = {
  id: 'abc123',
  slug: 'jane',
  name: 'Jane Doe',
  legalName: 'Jane Legal Doe',
  location: { country: 'FR', structured: { address1: '1 Rue de Paris', city: 'Paris' }, address: 'ignored' },
} as unknown as Parameters<typeof getInitialValuesForW8Ben>[2];

const user = {
  email: 'jane@example.com',
  collective: { name: 'Jane Doe', legalName: 'Jane Legal Doe' },
} as unknown as Parameters<typeof getInitialValuesForW8Ben>[1];

describe('Tax forms schemas', () => {
  describe('W-8BEN', () => {
    const validValues = {
      ...baseValues,
      submitterType: SubmitterType.Individual,
      formType: TaxFormType.W8_BEN,
      beneficialOwner: { firstName: 'Jane', middleName: '', lastName: 'Doe' },
      taxpayerIdentificationNumberTypeUS: null,
      taxpayerIdentificationNumberUS: '',
      taxpayerIdentificationNumberForeign: 'FR123456',
      ftinNotLegallyRequired: false,
      dateOfBirth: '1990-01-01',
      countryOfCitizenship: 'FR',
      residenceAddress: { country: 'FR', structured: { address1: '1 Rue de Paris', city: 'Paris' } },
      claimsSpecialRatesAndConditions: false,
      hasTaxTreatySpecialRatesAndConditions: null,
      isSignerTheBeneficialOwner: true,
    };

    it('accepts a complete form', () => {
      expect(getErrors(W8BenTaxFormValuesSchema, validValues)).toEqual({});
    });

    describe('foreign tax identifying number (lines 6a/6b)', () => {
      it('requires the FTIN when the "not legally required" box is unchecked', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: '' };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toEqual({
          taxpayerIdentificationNumberForeign: [FTIN_ERROR],
        });
      });

      it('rejects a blank FTIN', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: '   ' };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toEqual({
          taxpayerIdentificationNumberForeign: [FTIN_ERROR],
        });
      });

      it('accepts an empty FTIN when it is not legally required', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: '', ftinNotLegallyRequired: true };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toEqual({});
      });

      it('requires an answer to the "not legally required" question', () => {
        const values = { ...validValues, ftinNotLegallyRequired: undefined };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toHaveProperty('ftinNotLegallyRequired');
      });

      it('limits the FTIN to 255 characters', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: 'A'.repeat(256) };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toHaveProperty('taxpayerIdentificationNumberForeign');
      });

      it('does not mark the FTIN input as required in the schema (the form toggles it)', () => {
        expect(
          getInputAttributesFromZodSchema(W8BenTaxFormValuesSchema, 'taxpayerIdentificationNumberForeign'),
        ).toEqual({ name: 'taxpayerIdentificationNumberForeign', type: 'text', maxLength: 255, required: false });
      });
    });

    describe('tax treaty benefits', () => {
      it('requires the resident country certification when claiming treaty benefits', () => {
        const values = {
          ...validValues,
          claimsSpecialRatesAndConditions: true,
          hasTaxTreatySpecialRatesAndConditions: false,
          certifiesResidentCountry: false,
        };
        expect(getErrors(W8BenTaxFormValuesSchema, values)).toHaveProperty('certifiesResidentCountry');
        expect(getErrors(W8BenTaxFormValuesSchema, { ...values, certifiesResidentCountry: true })).toEqual({});
      });

      it('requires the special rates details when special rates and conditions apply', () => {
        const values = {
          ...validValues,
          claimsSpecialRatesAndConditions: true,
          certifiesResidentCountry: true,
          hasTaxTreatySpecialRatesAndConditions: true,
        };
        expect(Object.keys(getErrors(W8BenTaxFormValuesSchema, values)).sort()).toEqual([
          'claimsArticleAndParagraph',
          'claimsExplanation',
          'claimsIncomeType',
          'claimsRate',
        ]);

        const withDetails = {
          ...values,
          claimsArticleAndParagraph: 'Article 12',
          claimsRate: 0,
          claimsIncomeType: 'Royalties',
          claimsExplanation: 'Resident of France',
        };
        expect(getErrors(W8BenTaxFormValuesSchema, withDetails)).toEqual({});
        expect(getErrors(W8BenTaxFormValuesSchema, { ...withDetails, claimsRate: 101 })).toHaveProperty('claimsRate');
      });
    });

    it('requires the signer capacity when the signer is not the beneficial owner', () => {
      const values = { ...validValues, isSignerTheBeneficialOwner: false };
      expect(getErrors(W8BenTaxFormValuesSchema, values)).toHaveProperty('signerCapacity');
      expect(getErrors(W8BenTaxFormValuesSchema, { ...values, signerCapacity: 'Legal guardian' })).toEqual({});
    });

    it('requires the certification to be confirmed', () => {
      expect(getErrors(W8BenTaxFormValuesSchema, { ...validValues, hasConfirmedTOS: false })).toHaveProperty(
        'hasConfirmedTOS',
      );
    });

    it('generates initial values from the account', () => {
      const values = getInitialValuesForW8Ben(W8BenTaxFormValuesSchema, user, account);
      expect(values).toMatchObject({
        beneficialOwner: { firstName: 'Jane', middleName: 'Legal', lastName: 'Doe' },
        signer: { firstName: 'Jane', middleName: 'Legal', lastName: 'Doe' },
        residenceAddress: { country: 'FR', structured: { address1: '1 Rue de Paris', city: 'Paris' } },
        taxpayerIdentificationNumberForeign: '',
        ftinNotLegallyRequired: false,
      });
      expect(values.residenceAddress).not.toHaveProperty('address');
    });
  });

  describe('W-8BEN-E', () => {
    const validValues = {
      ...baseValues,
      submitterType: SubmitterType.Business,
      formType: TaxFormType.W8_BEN_E,
      businessName: 'Acme SAS',
      businessCountryOfIncorporationOrOrganization: 'FR',
      businessAddress: { country: 'FR', structured: { address1: '1 Rue de Paris', city: 'Paris' } },
      chapter3Status: Chapter3Status.Corporation,
      hasCapacityToSign: true,
      certifyStatus: true,
      taxpayerIdentificationNumberForeign: 'FR123456',
      ftinNotLegallyRequired: false,
      isHybridEntity: null,
      claimsSpecialRatesAndConditions: null,
      nffeStatus: NFFEStatus.ActiveNFFE,
      certifyDerivesIncome: null,
    };

    it('accepts a complete form', () => {
      expect(getErrors(W8BenETaxFormValuesSchema, validValues)).toEqual({});
    });

    describe('foreign tax identifying number (lines 9b/9c)', () => {
      it('requires the FTIN when the "not legally required" box is unchecked', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: '' };
        expect(getErrors(W8BenETaxFormValuesSchema, values)).toEqual({
          taxpayerIdentificationNumberForeign: [FTIN_ERROR],
        });
      });

      it('accepts an empty FTIN when it is not legally required', () => {
        const values = { ...validValues, taxpayerIdentificationNumberForeign: '', ftinNotLegallyRequired: true };
        expect(getErrors(W8BenETaxFormValuesSchema, values)).toEqual({});
      });
    });

    it('requires the limitation on benefits type when the entity derives income', () => {
      const values = { ...validValues, certifyDerivesIncome: true };
      expect(getErrors(W8BenETaxFormValuesSchema, values)).toHaveProperty('typeOfLimitationOnBenefitsProvisions');
      expect(
        getErrors(W8BenETaxFormValuesSchema, {
          ...values,
          typeOfLimitationOnBenefitsProvisions: TypeOfLimitationOnBenefitsProvisions.Government,
          typeOfLimitationOnBenefitsProvisionsOther: '',
        }),
      ).toEqual({});
    });

    it('requires the special rates details when claiming special rates and conditions', () => {
      const values = { ...validValues, claimsSpecialRatesAndConditions: true };
      expect(Object.keys(getErrors(W8BenETaxFormValuesSchema, values)).sort()).toEqual([
        'claimsArticleAndParagraph',
        'claimsExplanation',
        'claimsIncomeType',
        'claimsRate',
      ]);
    });

    it('requires the certifications', () => {
      const errors = getErrors(W8BenETaxFormValuesSchema, {
        ...validValues,
        hasCapacityToSign: false,
        certifyStatus: false,
      });
      expect(Object.keys(errors).sort()).toEqual(['certifyStatus', 'hasCapacityToSign']);
    });

    it('generates initial values from the account', () => {
      const values = getInitialValuesForW8BenE(W8BenETaxFormValuesSchema, user, account);
      expect(values).toMatchObject({
        businessName: 'Jane Legal Doe',
        businessCountryOfIncorporationOrOrganization: 'FR',
        businessAddress: { country: 'FR', structured: { address1: '1 Rue de Paris', city: 'Paris' } },
        taxpayerIdentificationNumberForeign: '',
        ftinNotLegallyRequired: false,
      });
    });
  });

  describe('W-9', () => {
    const individualValues = {
      ...baseValues,
      isUSPersonOrEntity: true,
      submitterType: SubmitterType.Individual,
      formType: TaxFormType.W9,
      taxIdNumberType: 'SSN',
      taxIdNumber: '123-45-6789',
      accountNumbers: '',
      federalTaxClassification: FederalTaxClassification.Individual,
      location: { country: 'US', structured: { address1: '1 Main St', city: 'New York' } },
    };

    const businessValues = {
      ...individualValues,
      submitterType: SubmitterType.Business,
      taxIdNumberType: 'EIN',
      taxIdNumber: '12-3456789',
      organizationName: 'Acme Inc',
      federalTaxClassification: FederalTaxClassification.C_Corporation,
    };

    const individualSchema = getW9TaxFormValuesSchema(individualValues);
    const businessSchema = getW9TaxFormValuesSchema(businessValues);

    it('accepts a complete form for an individual', () => {
      expect(getErrors(individualSchema, individualValues)).toEqual({});
    });

    it('accepts a complete form for a business', () => {
      expect(getErrors(businessSchema, businessValues)).toEqual({});
    });

    it('requires a valid tax ID number', () => {
      expect(getErrors(individualSchema, { ...individualValues, taxIdNumber: '1234' })).toHaveProperty('taxIdNumber');
      expect(getErrors(individualSchema, { ...individualValues, taxIdNumberType: 'ITIN' })).toHaveProperty(
        'taxIdNumberType',
      );
    });

    it('requires the organization name for businesses only', () => {
      expect(getErrors(businessSchema, { ...businessValues, organizationName: '' })).toHaveProperty('organizationName');
      expect(getInputAttributesFromZodSchema(individualSchema, 'organizationName')).toEqual({});
    });

    it('requires the LLC tax classification for LLCs', () => {
      const values = {
        ...businessValues,
        federalTaxClassification: FederalTaxClassification.LimitedLiabilityCompany,
      };
      expect(getErrors(businessSchema, values)).toEqual({
        llcTaxClassification: ['LLC tax classification is required'],
      });
      expect(getErrors(businessSchema, { ...values, llcTaxClassification: 'C' })).toEqual({});
    });

    it('generates initial values for an individual', () => {
      const values = getInitialValuesForW9(individualSchema, user, account, individualValues);
      expect(values).toMatchObject({
        signer: { firstName: 'Jane', middleName: 'Legal', lastName: 'Doe' },
        accountNumbers: '@jane (#abc123)',
        federalTaxClassification: FederalTaxClassification.Individual,
        location: { country: 'FR' },
      });
      expect(values).not.toHaveProperty('organizationName');
    });

    it('generates initial values for a business', () => {
      const values = getInitialValuesForW9(businessSchema, user, account, businessValues);
      expect(values).toMatchObject({ organizationName: 'Jane Legal Doe', federalTaxClassification: null });
    });

    it('defaults the country to the US', () => {
      const values = getInitialValuesForW9(individualSchema, user, { ...account, location: null }, individualValues);
      expect(values.location.country).toBe('US');
    });
  });

  it('generates initial values for every field of the W-8BEN schema', () => {
    const values = generateInitialValuesFromSchema(W8BenTaxFormValuesSchema);
    expect(values).toHaveProperty('taxpayerIdentificationNumberForeign', '');
    // Discriminated unions have no default: `getInitialValuesForW8Ben` sets the flag to `false`
    expect(values).toHaveProperty('ftinNotLegallyRequired', null);
  });
});
