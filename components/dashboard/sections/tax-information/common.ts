import { z } from 'zod';

export enum TaxFormType {
  W9 = 'W9',
  W8_BEN = 'W8_BEN',
  W8_BEN_E = 'W8_BEN_E',
}

export enum SubmitterType {
  Individual = 'Individual',
  Business = 'Business',
}

export enum FederalTaxClassification {
  Individual = 'Individual',
  C_Corporation = 'C_Corporation',
  S_Corporation = 'S_Corporation',
  Partnership = 'Partnership',
  TrustEstate = 'TrustEstate',
  LimitedLiabilityCompany = 'LimitedLiabilityCompany',
  Other = 'Other',
}

export enum Chapter3Status {
  Corporation = 'Corporation',
  Partnership = 'Partnership',
  SimpleTrust = 'SimpleTrust',
  TaxExemptOrganization = 'TaxExemptOrganization',
  ComplexTrust = 'ComplexTrust',
  ForeignGovernmentControlledEntity = 'ForeignGovernmentControlledEntity',
  CentralBankOfIssue = 'CentralBankOfIssue',
  PrivateFoundation = 'PrivateFoundation',
  Estate = 'Estate',
  ForeignGovernmentIntegralPart = 'ForeignGovernmentIntegralPart',
  GrantorTrust = 'GrantorTrust',
  DisregardedEntity = 'DisregardedEntity',
  InternationalOrganization = 'InternationalOrganization',
}

export enum TypeOfLimitationOnBenefitsProvisions {
  Government = 'Government',
  TaxExemptPensionTrustOrPensionFund = 'TaxExemptPensionTrustOrPensionFund',
  OtherTaxExemptOrganization = 'OtherTaxExemptOrganization',
  PubliclyTradedCorporation = 'PubliclyTradedCorporation',
  SubsidiaryOfAPubliclyTradedCorporation = 'SubsidiaryOfAPubliclyTradedCorporation',
  CompanyThatMeetsTheOwnershipAndBaseErosionTest = 'CompanyThatMeetsTheOwnershipAndBaseErosionTest',
  CompanyThatMeetsTheDerivativeBenefitsTest = 'CompanyThatMeetsTheDerivativeBenefitsTest',
  CompanyWithAnItemOfIncomeThatMeetsActiveTradeOrBusinessTest = 'CompanyWithAnItemOfIncomeThatMeetsActiveTradeOrBusinessTest',
  FavorableDiscretionaryDeterminationByTheUSCompetentAuthorityReceived = 'FavorableDiscretionaryDeterminationByTheUSCompetentAuthorityReceived',
  NoLOBArticleInTreaty = 'NoLOBArticleInTreaty',
  Other = 'Other',
}

export enum NFFEStatus {
  ActiveNFFE = 'ActiveNFFE',
  PassiveNFFE = 'PassiveNFFE',
  NonProfitOrganization = 'NonProfitOrganization',
}

export const TaxFormNameFields = z.object({
  firstName: z.string().min(1).max(50),
  middleName: z.string().max(50).or(z.literal('')).optional().nullable(),
  lastName: z.string().min(1).max(50),
});

// type TaxFormNameValues = z.infer<typeof TaxFormNameFields>;

export const TaxFormLocationFields = z.object({
  country: z.string(),
  structured: z.object({
    address1: z.string().optional().nullable(),
    address2: z.string().optional().nullable(),
    city: z.string().optional().nullable(),
    zone: z.string().optional().nullable(),
    postalCode: z.string().optional().nullable(),
  }),
});

// type TaxFormLocationValues = z.infer<typeof TaxFormLocationFields>;

export const BaseFormSchema = z.object({
  isUSPersonOrEntity: z.boolean(),
  submitterType: z.nativeEnum(SubmitterType),
  formType: z.nativeEnum(TaxFormType),
  email: z.string().email(),
  signer: TaxFormNameFields,
  isSigned: z.literal<boolean>(true),
});

export type BaseFormValues = z.infer<typeof BaseFormSchema>;

/**
 * The foreign tax identifying number (FTIN) is required, unless the payee certifies that their jurisdiction
 * of residence does not legally require one (W-8BEN line 6b, W-8BEN-E line 9c).
 */
export const ForeignTaxIdentifyingNumberSchema = z.discriminatedUnion('ftinNotLegallyRequired', [
  z.object({ ftinNotLegallyRequired: z.literal(true) }),
  z.object({
    ftinNotLegallyRequired: z.literal(false),
    taxpayerIdentificationNumberForeign: z
      .string()
      .regex(/\S/, 'Enter your foreign tax identifying number, or check the box below if it is not required'),
  }),
]);
