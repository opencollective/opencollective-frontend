import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { getApplicableTaxesForCountry, TaxType } from '@opencollective/taxes';
import type { FormikProps } from 'formik';
import { Form } from 'formik';
import { compact, get, isEqual, isNil, isPlainObject, isUndefined, pick } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { i18nGraphqlException } from '../../../lib/errors';
import { RICH_ERROR_MESSAGES } from '../../../lib/form-utils';
import { API_V1_CONTEXT, gql } from '../../../lib/graphql/helpers';
import { getStructuredAddressErrors, normalizeStructuredAddress, type StructuredAddress } from '@/lib/address';
import { Currency as CurrencyOptions } from '@/lib/constants/currency';
import { VAT_OPTIONS } from '@/lib/constants/vat';
import dayjs from '@/lib/dayjs';
import { loadGoogleMaps } from '@/lib/google-maps';
import type {
  Account,
  Currency,
  EditAccountMutation,
  EditAccountMutationVariables,
  InfoSettingsDashboardQuery,
  InfoSettingsDashboardQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { AccountType } from '@/lib/graphql/types/v2/graphql';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';
import formatCollectiveType from '@/lib/i18n/collective-type';
import { getDashboardRoute } from '@/lib/url-helpers';
import { cn, omitDeepBy } from '@/lib/utils';

import { EditAvatar } from '@/components/Avatar';
import { collectivePageQuery, getCollectivePageQueryVariables } from '@/components/collective-page/graphql/queries';
import CurrencyPicker from '@/components/CurrencyPicker';
import EditTags from '@/components/EditTags';
import { FormField } from '@/components/FormField';
import { FormikZod } from '@/components/FormikZod';
import { I18nSupportLink } from '@/components/I18nFormatters';
import { useModal } from '@/components/ModalContext';
import RichTextEditor from '@/components/RichTextEditor';
import { TimezonePicker } from '@/components/TimezonePicker';
import { InputGroup } from '@/components/ui/Input';
import LocationInput, { UserLocationInput } from '@/components/ui/LocationInput';
import { Select, SelectContent, SelectItem, SelectTrigger } from '@/components/ui/Select';
import { Separator } from '@/components/ui/Separator';
import { Skeleton } from '@/components/ui/Skeleton';
import { Switch } from '@/components/ui/Switch';
import { Textarea } from '@/components/ui/Textarea';

import { Button } from '../../ui/Button';
import { useToast } from '../../ui/useToast';
import SocialLinksFormField from '../SocialLinksFormField';

const { COLLECTIVE, FUND, PROJECT, EVENT, ORGANIZATION, INDIVIDUAL } = AccountType;

const editAccountFragment = gql`
  fragment EditAccount on Account {
    id
    legacyId
    name
    slug
    legalName
    image: imageUrl
    description
    longDescription
    isActive
    isPrivate
    isHost
    tags
    hasPublicProfile
    features {
      id
      PUBLIC_PROFILE
    }
    location {
      name
      address
      country
      lat
      long
      structured
    }
    currency
    socialLinks {
      type
      url
    }
    type
    settings
    ... on Individual {
      company
    }
    ... on Event {
      startsAt
      endsAt
      timezone
      privateInstructions
    }
    ... on AccountWithHost {
      host {
        id
        slug
        location {
          country
        }
      }
    }
  }
`;

const editAccountMutation = gql`
  mutation EditAccount($account: AccountUpdateInput!) {
    editAccount(account: $account) {
      id
      ...EditAccount
    }
  }
  ${editAccountFragment}
`;

export const infoSettingsDashboardQuery = gql`
  query InfoSettingsDashboard($id: String!) {
    account(id: $id) {
      id
      ...EditAccount
    }
  }
  ${editAccountFragment}
`;

const baseInfo = z.object({
  name: z.string().max(255),
  slug: z.string().max(255),
  legalName: z.string().min(5).max(255).nullable(),
  description: z.string().max(255).nullable(),
  longDescription: z.string().max(30000).nullable(),
  currency: z.string().max(3).nullable(),
  tags: z.array(z.string()).nullable(),
  image: z.string().url().nullable().optional(),
  location: z
    .object({
      name: z.string().optional().nullable(),
      address: z.string().max(255).optional().nullable(),
      country: z.string().length(2).optional().nullable(),
      lat: z.number().optional().nullable(),
      long: z.number().optional().nullable(),
      structured: z.object({}).passthrough().optional().nullable(),
    })
    .optional()
    .nullable(),
  socialLinks: z
    .array(
      z.object({
        type: z.string().max(255),
        url: z.string().url().optional(),
      }),
    )
    .optional(),
  settings: z
    .object({
      VAT: z
        .object({
          type: z.string().max(255).optional().nullable(),
          number: z.string().max(255).optional().nullable(),
          disabled: z.boolean().optional().nullable(),
        })
        .optional(),
      GST: z
        .object({
          number: z.string().max(255).optional(),
        })
        .optional(),
      features: z
        .object({
          publicProfile: z.boolean().optional().nullable(),
        })
        .optional(),
    })
    .optional()
    .nullable(),
});

const eventShape = z.object({
  type: z.literal(EVENT),
  ...baseInfo.shape,
  startsAt: z.string().datetime({ local: true }).nullable().optional(),
  endsAt: z.string().datetime({ local: true }).nullable().optional(),
  timezone: z.string().optional().nullable(),
  privateInstructions: z.string().max(10000).optional().nullable(),
});

const individualShape = z.object({
  type: z.literal(INDIVIDUAL),
  ...baseInfo.shape,
  company: z.string().max(255).optional().nullable(),
});

const formSchema = z.union([
  eventShape,
  individualShape,
  z.object({
    type: z.enum([COLLECTIVE, FUND, PROJECT, ORGANIZATION]),
    ...baseInfo.shape,
  }),
]);

type FormValuesSchema = z.infer<typeof formSchema>;

// The address fields normalize the saved address when they load (state names to codes, unused fields removed)
const getComparableAddress = (
  location: { country?: string | null; structured?: object | null } | null | undefined,
) => ({
  country: location?.country || null,
  structured: location?.country
    ? normalizeStructuredAddress(location.country, (location.structured || {}) as StructuredAddress)
    : null,
});

const Info = ({ account: accountFromParent }: { account: Pick<Account, 'id' | 'slug'> }) => {
  const intl = useIntl();
  const { showConfirmationModal } = useModal();
  const { refetchLoggedInUser } = useLoggedInUser();
  const formikRef = useRef<FormikProps<FormValuesSchema>>(null);
  const [isLoadingGoogleMaps, setIsLoadingGoogleMaps] = useState(true);
  const { toast } = useToast();
  const { data, loading } = useQuery<InfoSettingsDashboardQuery, InfoSettingsDashboardQueryVariables>(
    infoSettingsDashboardQuery,
    {
      variables: { id: accountFromParent.id },
    },
  );
  const [updateAccount, { loading: submitting }] = useMutation<EditAccountMutation, EditAccountMutationVariables>(
    editAccountMutation,
    {
      refetchQueries: [
        {
          query: collectivePageQuery,
          context: API_V1_CONTEXT,
          variables: getCollectivePageQueryVariables(accountFromParent.slug),
        },
      ],
    },
  );

  // Undefined while loading and when the query fails. The form is only rendered once loaded, and throws without it.
  const account = data?.account as NonNullable<InfoSettingsDashboardQuery['account']>;
  const exampleBaseUrl = account?.isPrivate ? `${process.env.WEBSITE_URL}/dashboard` : process.env.WEBSITE_URL;

  // Load Google Maps for address autocomplete. Individuals use a simplified location input.
  useEffect(() => {
    if (account && account.type !== INDIVIDUAL) {
      loadGoogleMaps().finally(() => setIsLoadingGoogleMaps(false));
    }
  }, [account]);

  const initialValues = useMemo(
    () =>
      !account
        ? {}
        : {
            ...pick(account, [
              'type',
              'image',
              ...Object.keys(baseInfo.shape),
              ...Object.keys(eventShape.shape),
              ...Object.keys(individualShape.shape),
            ]),
            privateInstructions: get(account, 'data.privateInstructions'),
            // Only events have these dates
            endsAt:
              'endsAt' in account ? account.endsAt && dayjs(account.endsAt).format('YYYY-MM-DDTHH:mm:ss') : undefined,
            startsAt:
              'startsAt' in account
                ? account.startsAt && dayjs(account.startsAt).format('YYYY-MM-DDTHH:mm:ss')
                : undefined,
          },
    [account],
  );

  // Individuals fill a structured address: check it against their country's format, so that a missing state
  // (required in India, Canada...) or a badly formatted postal code is reported inline before submitting
  const schema = useMemo(
    () =>
      formSchema.superRefine((values, ctx) => {
        const { location } = values;
        if (
          values.type !== INDIVIDUAL ||
          !location?.country ||
          !location.structured ||
          // Do not block other edits on an address saved before this check existed
          isEqual(getComparableAddress(location), getComparableAddress(get(initialValues, 'location'))) ||
          !Object.values(location.structured).some(value => typeof value === 'string' && value.trim())
        ) {
          return;
        }

        const errors = getStructuredAddressErrors(location.country, location.structured as StructuredAddress);
        for (const [field, code] of Object.entries(errors)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['location', 'structured', field],
            message: intl.formatMessage(
              code === 'required' ? RICH_ERROR_MESSAGES.requiredValue : RICH_ERROR_MESSAGES.format,
            ),
          });
        }
      }),
    [initialValues, intl],
  );

  const onSubmit = async (values: FormValuesSchema) => {
    const diff = omitDeepBy(
      values,
      (value: unknown, key: string) => isEqual(value, get(account, key)) || isUndefined(value),
    );
    if (diff.settings) {
      diff.settings = pick(diff.settings, ['VAT', 'GST', 'features.publicProfile']);
    }

    try {
      const parseLocalDateTime = (date: string | null) =>
        isNil(date)
          ? null
          : dayjs
              // Only events have a timezone
              .tz(date, (values as z.infer<typeof eventShape>)['timezone'] || 'UTC')
              .utc()
              .toISOString();
      const variables: EditAccountMutationVariables = {
        account: {
          id: account.id,
          ...diff,
        },
      };
      if ('endsAt' in values && values.endsAt) {
        variables.account.endsAt = parseLocalDateTime(values.endsAt);
      }
      if ('startsAt' in values && values.startsAt) {
        variables.account.startsAt = parseLocalDateTime(values.startsAt);
      }

      const update = async () => {
        await updateAccount({
          variables,
        });
        await refetchLoggedInUser();
        toast({
          variant: 'success',
          message: <FormattedMessage id="Account.Updated" defaultMessage="Account updated." />,
        });
      };

      if (variables.account.slug) {
        showConfirmationModal({
          title: <FormattedMessage defaultMessage="Are you sure you want to change your account handle?" id="cXyqh/" />,
          description: (
            <FormattedMessage
              id="F0ZA/r"
              defaultMessage="Changing the handle from @{previousHandle} to @{newHandle} will break all the links that you previously shared for this profile (i.e., {exampleUrl}). Do you really want to continue?"
              values={{
                previousHandle: account.slug,
                newHandle: variables.account.slug,
                exampleUrl: `${exampleBaseUrl}/${variables.account.slug}`,
              }}
            />
          ),
          onConfirm: async () => {
            await update();
            window.location.href = process.env.WEBSITE_URL + getDashboardRoute(variables.account, 'info');
          },
        });
      } else {
        await update();
      }
    } catch (error) {
      toast({
        variant: 'error',
        title: <FormattedMessage id="Settings.Updated.Fail" defaultMessage="Update failed." />,
        message: i18nGraphqlException(intl, error),
      });
    }
  };

  if (loading) {
    return (
      <div className="mt-6 flex flex-col gap-6">
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
        <Skeleton className="h-10 w-full" />
      </div>
    );
  }

  return (
    <FormikZod<FormValuesSchema>
      schema={schema}
      onSubmit={onSubmit}
      // Empty without an account, as while loading, when the form isn't rendered
      initialValues={initialValues as FormValuesSchema}
      innerRef={formikRef}
    >
      {({ setFieldValue, values, dirty, errors }) => {
        const taxes = getApplicableTaxesForCountry(
          // Without any country there are no applicable taxes
          (values.location?.country || get(account, 'location.country') || get(account, 'host.location.country'))!,
        );
        const isPublicProfileEnabled = values.settings?.features?.publicProfile !== false;
        return (
          <Form className="flex flex-col gap-4">
            <div className="flex w-full items-center gap-2 text-lg font-semibold">
              <div className="shrink-0">
                <FormattedMessage
                  defaultMessage="{accountType} Details"
                  id="mYx8sv"
                  values={{
                    accountType: formatCollectiveType(intl, account.type),
                  }}
                />
              </div>
              <Separator className="shrink" />
            </div>
            <FormField
              name="image"
              label={
                account.type === INDIVIDUAL ? (
                  <FormattedMessage defaultMessage="Avatar" id="Avatar" />
                ) : (
                  <FormattedMessage defaultMessage="Logo" id="Logo" />
                )
              }
            >
              {({ field, form }) => (
                <EditAvatar
                  size={120}
                  name={values.name}
                  type={account.type}
                  value={field.value}
                  onSuccess={({ url }) => form.setFieldValue(field.name, url)}
                  maxSize={5e3 * 1024}
                />
              )}
            </FormField>
            <FormField
              name="name"
              label={<FormattedMessage defaultMessage="Display name" id="Fields.displayName" />}
              placeholder={
                account.type === INDIVIDUAL ? 'e.g. Miles, John, Ella' : 'e.g. OFiCo, Open Collective, Sentry'
              }
              hint={
                account.isPrivate ? null : (
                  <FormattedMessage
                    defaultMessage="Display names are public and used wherever this profile appears publicly, like contributions, comments on updates, public info on expenses, etc."
                    id="Fields.name.description"
                  />
                )
              }
            />
            {([ORGANIZATION, INDIVIDUAL].includes(account.type) || account.isHost) && (
              <FormField
                name="legalName"
                label={<FormattedMessage defaultMessage="Legal name" id="OozR1Y" />}
                placeholder={
                  account.type === INDIVIDUAL
                    ? 'e.g. Miles Davis, John Coltrane, Ella Fitzgerald'
                    : 'e.g. Open Finance Consortium Inc., Functional Software, Inc.'
                }
                hint={
                  <FormattedMessage
                    defaultMessage="Legal names are private and used in receipts, tax forms, payment details on expenses, and other non-public contexts. Legal names are only visible to admins."
                    id="editCollective.legalName.description"
                  />
                }
              />
            )}
            {account.type === INDIVIDUAL && (
              <FormField
                name="company"
                label={<FormattedMessage id="collective.company.label" defaultMessage="Company" />}
                hint={
                  <FormattedMessage
                    id="collective.company.description"
                    defaultMessage="Use this field to publicly display your affiliations. Start with @ to mention an organization registered on Open Collective, e.g., @airbnb."
                  />
                }
              />
            )}
            {(!account.isPrivate || !account.isHost) && (
              <FormField
                name="description"
                label={<FormattedMessage defaultMessage="Short description" id="collective.description.label" />}
              />
            )}
            <FormField
              name="location"
              // Errors on nested fields (e.g. each structured address field) are shown below these fields
              showError={!isPlainObject(get(errors, 'location'))}
              label={
                account.type !== INDIVIDUAL ? (
                  <FormattedMessage defaultMessage="Location" id="SectionLocation.Title" />
                ) : null
              }
            >
              {({ field, form, meta }) =>
                account.type !== INDIVIDUAL ? (
                  isLoadingGoogleMaps ? (
                    <Skeleton className="h-10 w-full" />
                  ) : (
                    <LocationInput
                      className="w-full"
                      {...field}
                      onChange={(location: object | null) => setFieldValue(field.name, location)}
                    />
                  )
                ) : (
                  <React.Fragment>
                    <UserLocationInput
                      {...field}
                      location={field.value}
                      errors={isPlainObject(meta.error) && (meta.touched || form.submitCount) ? meta.error : undefined}
                      onChange={(location: object | null) => setFieldValue(field.name, location)}
                    />
                    {isPlainObject(meta.error) &&
                      Boolean(meta.touched || form.submitCount) &&
                      Object.entries(meta.error)
                        .filter(([key, message]) => key !== 'structured' && typeof message === 'string')
                        .map(([key, message]) => (
                          <p key={key} className="text-sm text-red-600">
                            {message as string}
                          </p>
                        ))}
                  </React.Fragment>
                )
              }
            </FormField>
            {account.type === EVENT && (
              <React.Fragment>
                <FormField
                  type="datetime-local"
                  name="startsAt"
                  label={<FormattedMessage defaultMessage="Start date" id="n5QvJy" />}
                />
                <FormField
                  type="datetime-local"
                  name="endsAt"
                  label={<FormattedMessage defaultMessage="End date" id="Humfno" />}
                  onChange={e => setFieldValue('endsAt', e.target.value === '' ? null : e.target.value)}
                />
                <FormField
                  name="timezone"
                  label={<FormattedMessage defaultMessage="Timezone" id="7nUCu9" />}
                  hint={
                    <FormattedMessage
                      defaultMessage="The timezone of the event. This is used to display the start and end times in the correct timezone."
                      id="collective.timezone.hint"
                    />
                  }
                >
                  {({ field }) => (
                    <TimezonePicker
                      data-cy="organization-timezone-trigger"
                      value={field.value}
                      disabled={field.disabled}
                      onChange={value => setFieldValue(field.name, value)}
                    />
                  )}
                </FormField>
                <FormField
                  name="privateInstructions"
                  label={
                    <FormattedMessage id="event.privateInstructions.label" defaultMessage="Private instructions" />
                  }
                  hint={
                    <FormattedMessage
                      id="event.privateInstructions.description"
                      defaultMessage="These instructions will be provided by email to the participants."
                    />
                  }
                >
                  {({ field }) => <Textarea maxLength={10000} className="min-h-20" {...field} />}
                </FormField>
              </React.Fragment>
            )}
            {taxes.includes(TaxType.VAT) && (
              <React.Fragment>
                <FormField
                  name="settings.VAT"
                  label={<FormattedMessage defaultMessage="VAT settings" id="EditCollective.VAT" />}
                  hint={
                    account.type !== ORGANIZATION &&
                    values.settings?.VAT?.disabled && (
                      <FormattedMessage
                        id="EditCollective.VAT.Disabled.Warning"
                        defaultMessage="Caution: Disabling VAT requires approval from your fiscal host. Please ensure you have discussed this with your host before saving."
                      />
                    )
                  }
                >
                  {({ field }) => {
                    const isDisabled = field.value?.disabled;
                    const currentType = isDisabled ? 'DISABLED' : field.value?.type;
                    const displayType =
                      currentType ?? (account.type === ORGANIZATION ? VAT_OPTIONS.DISABLED : VAT_OPTIONS.HOST);

                    const options = compact([
                      account.type !== ORGANIZATION && {
                        value: VAT_OPTIONS.HOST,
                        label: (
                          <FormattedMessage defaultMessage="Use the host VAT settings" id="EditCollective.VAT.Host" />
                        ),
                      },
                      {
                        value: VAT_OPTIONS.OWN,
                        label:
                          account.type === ORGANIZATION ? (
                            <FormattedMessage defaultMessage="Enable VAT" id="EditCollective.VAT.Enabled" />
                          ) : (
                            <FormattedMessage
                              defaultMessage="Use my own VAT number"
                              id="EditCollective.VAT.OwnSettings"
                            />
                          ),
                      },
                      {
                        value: 'DISABLED',
                        label: <FormattedMessage defaultMessage="Disable VAT" id="EditCollective.VAT.Disabled" />,
                      },
                    ]);

                    return (
                      <Select
                        name="settings.VAT.type"
                        value={displayType}
                        onValueChange={value => {
                          if (value === 'DISABLED') {
                            setFieldValue('settings.VAT.type', VAT_OPTIONS.OWN);
                            setFieldValue('settings.VAT.disabled', true);
                          } else if (value === 'HOST') {
                            setFieldValue('settings.VAT.type', VAT_OPTIONS.HOST);
                            setFieldValue('settings.VAT.disabled', false);
                          } else {
                            setFieldValue('settings.VAT.type', value);
                            setFieldValue('settings.VAT.disabled', false);
                          }
                        }}
                      >
                        <SelectTrigger
                          id={field.name}
                          data-cy="VAT"
                          className={cn('truncate', { 'border-red-500': field.error })}
                        >
                          {options.find(opt => opt.value === displayType)?.label || <span>&nbsp;</span>}
                        </SelectTrigger>
                        <SelectContent>
                          {options.map(opt => (
                            <SelectItem key={opt.value} value={opt.value} data-cy="select-option">
                              {opt.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    );
                  }}
                </FormField>
                {values.settings?.VAT?.type === VAT_OPTIONS.OWN && !values.settings?.VAT?.disabled && (
                  <FormField
                    name="settings.VAT.number"
                    label={<FormattedMessage defaultMessage="VAT number" id="EditCollective.VATNumber" />}
                    required
                    hint={
                      <FormattedMessage
                        id="EditCollective.VATNumber.Description"
                        defaultMessage="Your European Value Added Tax (VAT) number"
                      />
                    }
                  />
                )}
              </React.Fragment>
            )}{' '}
            {taxes.includes(TaxType.GST) && account.isHost && (
              <FormField
                name="settings.GST.number"
                label={<FormattedMessage defaultMessage="GST number" id="EditCollective.GSTNumber" />}
                placeholder="9429037631147"
              />
            )}
            <div className="mt-2 flex w-full items-center gap-2 text-lg font-semibold">
              <div className="shrink-0">
                <FormattedMessage defaultMessage="Profile Details" id="xKCHPI" />
              </div>
              <Separator className="shrink" />
            </div>
            {account.type === INDIVIDUAL && (
              <FormField
                name="settings.features.publicProfile"
                label={<FormattedMessage defaultMessage="Public profile" id="Info.PublicProfile" />}
              >
                {() => (
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs text-muted-foreground">
                      <FormattedMessage
                        id="Info.PublicProfile.description"
                        defaultMessage="The public profile is a public page that showcases your activity on the platform. Disabling it will hide this page, but your activity will still be visible throughout the platform as a contributor of collectives or as a core member of an organization."
                      />
                    </p>
                    <Switch
                      name="publicProfile"
                      data-cy="toggle-public-profile"
                      checked={values.settings?.features?.publicProfile !== false}
                      onCheckedChange={checked => {
                        setFieldValue('settings.features.publicProfile', checked);
                      }}
                    />
                  </div>
                )}
              </FormField>
            )}
            {account.type !== EVENT && isPublicProfileEnabled && (
              <FormField name="slug" label={<FormattedMessage id="account.slug.label" defaultMessage="Handle" />}>
                {({ field }) => <InputGroup className="w-full" prepend={`${exampleBaseUrl}/`} {...field} />}
              </FormField>
            )}
            {![EVENT, PROJECT].includes(account.type) && isPublicProfileEnabled && (
              <FormField
                name="currency"
                disabled={
                  ([COLLECTIVE, FUND].includes(account.type) && account.isActive) || account.isHost ? true : false
                }
                label={<FormattedMessage id="Currency" defaultMessage="Currency" />}
                hint={
                  ([COLLECTIVE, FUND].includes(account.type) && account.isActive) || account.isHost ? (
                    <FormattedMessage
                      id="collective.currency.warning"
                      defaultMessage="Active Collectives, Funds and Fiscal Hosts can't edit their currency. Contact <SupportLink>support</SupportLink> if this is an issue."
                      values={{ SupportLink: I18nSupportLink }}
                    />
                  ) : (
                    <FormattedMessage
                      id="collective.currency.info"
                      defaultMessage="Select the preferred currency used in your profile page."
                    />
                  )
                }
              >
                {({ field }) => (
                  <CurrencyPicker
                    data-cy="organization-currency-trigger"
                    disabled={field.disabled}
                    availableCurrencies={CurrencyOptions}
                    value={field.value}
                    // deepscan-disable-next-line
                    onChange={value => {
                      setFieldValue(field.name, value as Currency);
                    }}
                  />
                )}
              </FormField>
            )}
            {!account.isPrivate && isPublicProfileEnabled && (
              <FormField
                name="tags"
                label={<FormattedMessage defaultMessage="Tags" id="Tags" />}
                hint={
                  <FormattedMessage
                    defaultMessage="Tags help you improve your group’s discoverability and connect with similar initiatives across the world."
                    id="collective.tags.info"
                  />
                }
              >
                {({ field }) => (
                  <EditTags
                    {...field}
                    onChange={entries =>
                      setFieldValue(
                        field.name,
                        entries.map(e => e.value),
                      )
                    }
                  />
                )}
              </FormField>
            )}
            {!account.isPrivate && isPublicProfileEnabled && (
              <FormField
                name="longDescription"
                label={<FormattedMessage id="collective.about.title" defaultMessage="About" />}
              >
                {({ field }) => (
                  <RichTextEditor
                    kind="ACCOUNT_LONG_DESCRIPTION"
                    {...field}
                    withStickyToolbar
                    toolbarOffsetY={0}
                    defaultValue={field.value}
                    onChange={e => setFieldValue('longDescription', e.target.value)}
                    videoEmbedEnabled
                    withBorders
                    placeholder={intl.formatMessage({
                      defaultMessage: 'Tell your story and explain your purpose.',
                      id: 'SectionAbout.Why',
                    })}
                  />
                )}
              </FormField>
            )}
            {!account.isPrivate && isPublicProfileEnabled && (
              <FormField
                name="socialLinks"
                label={<FormattedMessage defaultMessage="Social Links" id="3bLmoU" />}
                showError={false} // We can hide errors here because SocialLinksFormField proactively validates the URLs
              >
                {({ field }) => (
                  <SocialLinksFormField
                    value={field.value || field.defaultValue}
                    onChange={event => setFieldValue(field.name, event)}
                    touched={field.formModified}
                    useLegacyInput={false}
                  />
                )}
              </FormField>
            )}
            <div className="mt-4 flex flex-col gap-2 sm:justify-stretch">
              <Button data-cy="save" className="grow" type="submit" loading={submitting} disabled={!dirty}>
                <FormattedMessage id="save" defaultMessage="Save" />
              </Button>
            </div>
          </Form>
        );
      }}
    </FormikZod>
  );
};

export default Info;
