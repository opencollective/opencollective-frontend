import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { gql, useMutation } from '@apollo/client';
import type { FormikProps } from 'formik';
import { Form, useFormikContext } from 'formik';
import { isEmpty, mapValues, omit, orderBy, pick, pickBy } from 'lodash-es';
import { useRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { getRequiredAddressFields } from '@/lib/address';
import { stripPlatformUrlFromSlug, suggestSlug } from '@/lib/collective';
import { getCurrencyForCountry } from '@/lib/currency-utils';
import { formatErrorMessage, getErrorFromGraphqlException } from '@/lib/errors';
import { RICH_ERROR_MESSAGES } from '@/lib/form-utils';
import type { OrganizationSignupMutation } from '@/lib/graphql/types/v2/graphql';
import { CountryIso, Currency } from '@/lib/graphql/types/v2/graphql';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';
import { i18nCountryName } from '@/lib/i18n';
import { getCountryCodeFromLocalBrowserLanguage, getFlagEmoji } from '@/lib/i18n/countries';
import { cn, parseToBoolean } from '@/lib/utils';

import Captcha, { isCaptchaEnabled } from '../Captcha';
import { FormField } from '../FormField';
import { FormikZod, generateInitialValuesFromSchema } from '../FormikZod';
import I18nAddressFields, { NewSimpleLocationFieldRenderer } from '../I18nAddressFields';
import I18nFormatters, { getI18nLink } from '../I18nFormatters';
import Image from '../Image';
import { Button } from '../ui/Button';
import { Card, CardContent } from '../ui/Card';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '../ui/Command';
import { InputGroup } from '../ui/Input';
import { Select, SelectContent, SelectTrigger } from '../ui/Select';
import { toast } from '../ui/useToast';

import { type SignupStepProps } from './common';

const createOrganizationMutation = gql`
  mutation OrganizationSignup(
    $individual: IndividualCreateInput
    $organization: OrganizationCreateInput!
    $captcha: CaptchaInputType
    $roleDescription: String
    $hasMoneyManagement: Boolean
    $hasHosting: Boolean
  ) {
    createOrganization(
      individual: $individual
      organization: $organization
      captcha: $captcha
      roleDescription: $roleDescription
      hasMoneyManagement: $hasMoneyManagement
      hasHosting: $hasHosting
    ) {
      id
      name
      slug
      description
      website
      legacyId
      type
    }
  }
`;

const organizationSchema = z.object({
  countryISO: z.string().min(2).max(2),
  name: z.string().min(5).max(255),
  slug: z.string().min(5).max(255),
  legalName: z.string().min(5).max(255),
  description: z.preprocess(val => (val === '' ? undefined : val), z.string().max(255).optional()),
  website: z.preprocess(val => (val === '' ? undefined : val), z.string().url().optional()),
  currency: z.string().length(3),
  // The country of the address is `countryISO`; the fields that are required depend on it (see below)
  location: z.object({
    structured: z.record(z.string(), z.string().nullish()).nullish(),
  }),
});

const getCreateOrganizationSchema = (intl: IntlShape) =>
  z.object({
    organization: organizationSchema.superRefine((organization, ctx) => {
      // The address is required, as it is used on the receipts and invoices issued by the organization
      if (!organization.countryISO) {
        return; // The country is required, and the address fields depend on it
      }

      const structured = organization.location?.structured || {};
      for (const field of getRequiredAddressFields(organization.countryISO)) {
        if (!structured[field]?.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['location', 'structured', field],
            message: intl.formatMessage(RICH_ERROR_MESSAGES.requiredValue),
          });
        }
      }
    }),
    individual: z.object({ id: z.number() }),
    roleDescription: z.string().max(255).optional(),
  });

type CreateOrganizationSchema = ReturnType<typeof getCreateOrganizationSchema>;
type CreateOrganizationValuesSchema = z.infer<CreateOrganizationSchema>;

/** Keeps the hidden `individual.id` field in sync once the session is available. */
function SyncLoggedInIndividual({
  loggedInUser,
}: {
  loggedInUser: ReturnType<typeof useLoggedInUser>['LoggedInUser'];
}) {
  const { setFieldValue, values } = useFormikContext<CreateOrganizationValuesSchema>();
  useEffect(() => {
    if (loggedInUser?.id && !values.individual?.id) {
      setFieldValue('individual', pick(loggedInUser, ['id']));
    }
  }, [loggedInUser, setFieldValue, values.individual?.id]);
  return null;
}

export function OrganizationForm({ nextStep, setCreatedAccount }: SignupStepProps) {
  const intl = useIntl();
  const createOrganizationSchema = useMemo(() => getCreateOrganizationSchema(intl), [intl]);
  const formikRef = useRef<FormikProps<CreateOrganizationValuesSchema> | null>(null);
  const countryInputRef = useRef<HTMLInputElement>(null);
  const currencyInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const { LoggedInUser, refetchLoggedInUser } = useLoggedInUser();
  const [createOrganization] = useMutation<OrganizationSignupMutation>(createOrganizationMutation);
  const [showCountrySelect, setShowCountrySelect] = useState(false);
  const [showCurrencySelect, setShowCurrencySelect] = useState(false);
  const [captchaResult, setCaptchaResult] =
    useState<Parameters<React.ComponentProps<typeof Captcha>['onVerify']>[0]>(null);
  const getCountryLabel = (countryISO: string) => `${getFlagEmoji(countryISO)} ${i18nCountryName(intl, countryISO)}`;

  const countryOptions = useMemo(() => {
    const entries = Object.keys(CountryIso).map(code => ({
      code,
      emoji: getFlagEmoji(code),
      name: i18nCountryName(intl, code),
    }));

    return orderBy(entries, ['name'], ['asc']).map(({ code, emoji, name }) => ({
      value: code,
      label: `${emoji} ${name}`,
    }));
  }, [intl]);

  const currencyOptions = useMemo(
    () =>
      Object.keys(Currency).map(code => ({
        value: code,
        label: code,
      })),
    [],
  );
  const initialValues = useMemo(
    () => ({
      ...generateInitialValuesFromSchema(createOrganizationSchema),
      ...(LoggedInUser?.id ? { individual: { id: LoggedInUser.id } } : {}),
    }),
    [LoggedInUser?.id, createOrganizationSchema],
  );
  const handleOpenCountrySelect = useCallback(
    (open: boolean) => {
      setShowCountrySelect(open);
      if (open) {
        setTimeout(() => {
          countryInputRef.current?.focus();
        }, 100);
      }
    },
    [countryInputRef],
  );
  const openCurrencySelect = useCallback(
    (open: boolean) => {
      setShowCurrencySelect(open);
      if (open) {
        setTimeout(() => {
          currencyInputRef.current?.focus();
        }, 100);
      }
    },
    [currencyInputRef],
  );

  useEffect(() => {
    if (formikRef.current) {
      const formik = formikRef.current;
      if (!formik.values.organization?.countryISO) {
        const countryCode = getCountryCodeFromLocalBrowserLanguage();
        const countryISO = countryCode && CountryIso[countryCode as keyof typeof CountryIso];
        if (countryISO) {
          formik.setFieldValue('organization.countryISO', countryISO);
          formik.setFieldValue('organization.currency', getCurrencyForCountry(countryISO));
        }
      }
    }
  }, [formikRef]);

  const onSubmit = async (values: z.input<CreateOrganizationSchema>) => {
    const { individual, roleDescription, organization } = createOrganizationSchema.parse(values);
    try {
      setLoading(true);
      const structuredAddress = pickBy(organization.location.structured, value => Boolean(value?.trim()));
      const result = await createOrganization({
        variables: {
          individual: 'id' in individual ? null : omit(individual, ['passwordConfirmation']),
          organization: {
            ...omit(organization, ['location']),
            location: isEmpty(structuredAddress)
              ? null
              : { country: organization.countryISO, structured: structuredAddress },
          },
          captcha: captchaResult,
          roleDescription,
          hasMoneyManagement: parseToBoolean(router.query?.active) || parseToBoolean(router.query?.hasMoneyManagement),
          hasHosting: parseToBoolean(router.query?.host) || parseToBoolean(router.query?.hasHosting),
        },
      });

      setCreatedAccount!(result.data!.createOrganization);
      toast({
        variant: 'success',
        message: intl.formatMessage({
          id: 'createOrganization.form.success',
          defaultMessage: 'Organization created successfully!',
        }),
      });
      // We refetch the logged in user to update their memberships
      await refetchLoggedInUser();
      nextStep();
    } catch (error) {
      setLoading(false);
      const gqlError = getErrorFromGraphqlException(error);
      if (gqlError?.payload?.code?.includes('SLUG')) {
        formikRef.current?.setFieldError('organization.slug', formatErrorMessage(intl, gqlError) as string | undefined);
      }
      toast({
        variant: 'error',
        message: formatErrorMessage(intl, gqlError) || 'An error occurred while creating the organization',
      });
    }
  };

  return (
    <FormikZod<CreateOrganizationValuesSchema>
      schema={createOrganizationSchema}
      onSubmit={onSubmit}
      initialValues={initialValues}
      innerRef={formikRef}
    >
      {({ touched, errors, submitCount, values, setFieldValue, setFieldTouched }) => (
        <Form
          className="mb-6 flex w-full max-w-xl grow flex-col items-center gap-8 px-6 sm:mb-20 sm:px-0"
          data-cy="create-organization-form"
          noValidate
        >
          <SyncLoggedInIndividual loggedInUser={LoggedInUser} />
          <Image width={100} height={104} src="/static/images/signup/org.png" alt="Organization" />
          <div className="flex flex-col gap-2 px-3 text-center">
            <React.Fragment>
              <h1 className="text-xl font-bold sm:text-3xl sm:leading-10">
                <FormattedMessage defaultMessage="Create an organization" id="signup.createOrganization.title" />
              </h1>
              <p className="text-sm break-words text-slate-700 sm:text-base">
                <FormattedMessage defaultMessage="Tell us about your organization" id="GliZXP" />
              </p>
            </React.Fragment>
          </div>
          <Card className="w-full max-w-lg">
            <CardContent className="flex flex-col gap-4">
              <FormField
                name="organization.countryISO"
                label={
                  <FormattedMessage id="createCollective.form.country" defaultMessage="Country of Incorporation" />
                }
              >
                {({ field }) => (
                  <Select value={field.value ?? ''} open={showCountrySelect} onOpenChange={handleOpenCountrySelect}>
                    <SelectTrigger
                      className={cn(!field.value && 'text-muted-foreground')}
                      data-cy="organization-country-trigger"
                    >
                      {field.value ? getCountryLabel(field.value) : 'Select Country'}
                    </SelectTrigger>
                    <SelectContent className="max-h-[50vh]">
                      <Command>
                        <CommandInput
                          placeholder={intl.formatMessage({ defaultMessage: 'Search countries...', id: '37zpJw' })}
                          data-cy="organization-country-search"
                          ref={countryInputRef}
                        />
                        <CommandList data-cy="organization-country-list">
                          <CommandEmpty>
                            <FormattedMessage defaultMessage="No country found." id="OotY1c" />
                          </CommandEmpty>
                          <CommandGroup>
                            {countryOptions.map(({ value, label }) => (
                              <CommandItem
                                key={value}
                                data-cy={`organization-country-${value}`}
                                onSelect={() => {
                                  setFieldValue(field.name, value as CountryIso);
                                  if (!touched.organization?.currency) {
                                    setFieldValue('organization.currency', getCurrencyForCountry(value as CountryIso));
                                  }
                                  setShowCountrySelect(false);
                                }}
                              >
                                <span>{label}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField
                name="organization.currency"
                label={<FormattedMessage id="Currency" defaultMessage="Currency" />}
                hint={
                  <FormattedMessage
                    defaultMessage="Select the main currency for your organization's financial transactions and reporting."
                    id="currency.hint"
                  />
                }
              >
                {({ field }) => (
                  <Select
                    value={field.value ?? ''}
                    open={showCurrencySelect}
                    onOpenChange={openCurrencySelect}
                    disabled={field.disabled}
                  >
                    <SelectTrigger
                      className={cn(!field.value && 'text-muted-foreground')}
                      data-cy="organization-currency-trigger"
                    >
                      {field.value ? (
                        field.value
                      ) : (
                        <FormattedMessage defaultMessage="Select currency" id="collective.curency.placeholder" />
                      )}
                    </SelectTrigger>
                    <SelectContent className="max-h-[50vh]">
                      <Command>
                        <CommandInput
                          placeholder={intl.formatMessage({ defaultMessage: 'Search currencies...', id: 'fDMc8k' })}
                          data-cy="organization-currency-search"
                          ref={currencyInputRef}
                        />
                        <CommandList data-cy="organization-currency-list">
                          <CommandEmpty>
                            <FormattedMessage defaultMessage="No currency found." id="moOGSq" />
                          </CommandEmpty>
                          <CommandGroup>
                            {currencyOptions.map(({ value, label }) => (
                              <CommandItem
                                key={value}
                                data-cy={`organization-country-${value}`}
                                onSelect={() => {
                                  setFieldValue(field.name, value as Currency);
                                  setShowCurrencySelect(false);
                                }}
                              >
                                <span>{label}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </SelectContent>
                  </Select>
                )}
              </FormField>
              <FormField
                name="organization.legalName"
                label={<FormattedMessage defaultMessage="Legal name" id="OozR1Y" />}
                hint={
                  <FormattedMessage defaultMessage="Official name as registered with legal authorities." id="jQOxmT" />
                }
                placeholder="e.g. Green Horizon Foundation, Inc."
                autoComplete="organization"
              />
              {values.organization?.countryISO && (
                <fieldset data-cy="organization-address">
                  <legend className="text-sm leading-normal font-medium">
                    <FormattedMessage defaultMessage="Legal address" id="kje5uE" />
                  </legend>
                  <p className="mt-1 text-sm text-muted-foreground">
                    <FormattedMessage
                      defaultMessage="The address where your organization is registered. It is used on the receipts and invoices your organization issues."
                      id="signup.organization.address.hint"
                    />
                  </p>
                  <div className="mt-3 flex flex-col gap-3">
                    <I18nAddressFields
                      selectedCountry={values.organization.countryISO}
                      value={values.organization.location?.structured || {}}
                      prefix="organization.location.structured"
                      requiredFields={getRequiredAddressFields(values.organization.countryISO)}
                      Component={NewSimpleLocationFieldRenderer}
                      fieldProps={{
                        onBlur: (e: React.FocusEvent<HTMLInputElement>) =>
                          setFieldTouched(`organization.location.structured.${e.target.name}`, true, false),
                      }}
                      onCountryChange={structured => setFieldValue('organization.location.structured', structured)}
                      errors={pickBy(
                        mapValues(
                          errors.organization?.location?.structured as unknown as Record<string, string>,
                          String,
                        ),
                        (_, field) =>
                          Boolean(submitCount) ||
                          Boolean(
                            (touched.organization?.location?.structured as unknown as Record<string, boolean>)?.[field],
                          ),
                      )}
                    />
                  </div>
                </fieldset>
              )}
              <FormField
                name="organization.name"
                label={<FormattedMessage id="PublicName" defaultMessage="Public name" />}
                hint={
                  <FormattedMessage
                    defaultMessage="Displayed publicly. Can be different from legal name."
                    id="publicName.hint"
                  />
                }
                placeholder="e.g. Green Horizon"
                autoComplete="organization"
                onChange={e => {
                  setFieldValue('organization.name', e.target.value);
                  if (!touched.organization?.slug) {
                    setFieldValue('organization.slug', suggestSlug(e.target.value));
                  }
                }}
              />
              <FormField
                name="roleDescription"
                label={<FormattedMessage id="RoleDescription" defaultMessage="Your role in the Organization" />}
                placeholder="General Manager, Founder, etc."
                autoComplete="organization-title organization"
              />
              <FormField
                name="organization.slug"
                label={<FormattedMessage id="createCollective.form.slugLabel" defaultMessage="Set your profile URL" />}
              >
                {({ field }) => (
                  <InputGroup
                    className="w-full"
                    prepend="opencollective.com/"
                    {...field}
                    onChange={e => setFieldValue(field.name, stripPlatformUrlFromSlug(e.target.value))}
                  />
                )}
              </FormField>
              <FormField
                name="organization.description"
                label={
                  <FormattedMessage
                    id="ExpenseForm.inviteeOrgDescriptionLabel"
                    defaultMessage="What does your organization do?"
                  />
                }
              />
              <FormField
                name="organization.website"
                label={<FormattedMessage id="Fields.website" defaultMessage="Website" />}
                autoComplete="organization url"
              />
              {isCaptchaEnabled() && (
                <FormField name="captcha" className="flex items-center">
                  {() => <Captcha onVerify={setCaptchaResult} />}
                </FormField>
              )}
            </CardContent>
          </Card>
          <div className="grow sm:hidden" />
          <div className="flex w-full max-w-lg flex-col gap-4">
            <Button type="submit" disabled={isCaptchaEnabled() && !captchaResult} loading={loading}>
              <FormattedMessage defaultMessage="Create Organization" id="organization.create" />
            </Button>
          </div>
          <div className="grow text-center text-sm text-muted-foreground sm:order-none sm:flex sm:items-end sm:justify-center">
            <p>
              <FormattedMessage
                defaultMessage="By creating an account, you agree to our{newLine}<TOSLink>Terms of Service</TOSLink> and <PrivacyPolicyLink>Privacy Policy</PrivacyPolicyLink>."
                id="signup.individual.tosAgreement"
                values={{
                  ...I18nFormatters,
                  TOSLink: getI18nLink({
                    href: '/tos',
                    openInNewTab: true,
                    className: 'underline',
                  }),
                  PrivacyPolicyLink: getI18nLink({
                    href: '/privacypolicy',
                    openInNewTab: true,
                    className: 'underline',
                  }),
                }}
              />
            </p>
          </div>
        </Form>
      )}
    </FormikZod>
  );
}
