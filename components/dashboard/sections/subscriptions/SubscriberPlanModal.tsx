import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { Form } from 'formik';
import { compact, flatten, get, isNil, isPlainObject, omitBy, set, startCase } from 'lodash-es';
import type { MessageDescriptor } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { i18nGraphqlException } from '@/lib/errors';
import type {
  PlansQuery,
  PlansQueryVariables,
  SubscriberFieldsFragment,
  UpdateAccountPlatformSubscriptionMutation,
  UpdateAccountPlatformSubscriptionMutationVariables,
} from '@/lib/graphql/types/v2/graphql';
import { omitDeep } from '@/lib/utils';

import Avatar from '@/components/Avatar';
import { FormField } from '@/components/FormField';
import { FormikZod } from '@/components/FormikZod';
import InputAmount from '@/components/InputAmount';
import MessageBox from '@/components/MessageBox';
import { PlatformSubscriptionFeatureTitles } from '@/components/platform-subscriptions/constants';
import { Alert, AlertDescription } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Checkbox } from '@/components/ui/Checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { Label } from '@/components/ui/Label';
import { DefaultSelect } from '@/components/ui/Select';
import { useToast } from '@/components/ui/useToast';

import { AVAILABLE_FEATURES } from './common';
import { availablePlansQuery, updateAccountPlatformSubscriptionMutation } from './queries';

// Some features have no title
const featureTitles: Partial<Record<(typeof AVAILABLE_FEATURES)[number], MessageDescriptor>> =
  PlatformSubscriptionFeatureTitles;

type SubscriberFormProps = {
  account: SubscriberFieldsFragment;
  isLegacy?: boolean;
  onUpdate?: () => void;
};

const schema = z.object({
  account: z.object({
    id: z.string(),
  }),
  plan: z.object({
    basePlanId: z.string().optional(),
    title: z.string(),
    type: z.string(),
    pricing: z.object({
      pricePerMonth: z.object({ valueInCents: z.number().min(0) }),
      pricePerAdditionalCollective: z.object({ valueInCents: z.number().min(0) }),
      pricePerAdditionalExpense: z.object({ valueInCents: z.number().min(0) }),
      includedCollectives: z.number().min(0),
      includedExpensesPerMonth: z.number().min(0),
    }),
    features: z.partialRecord(z.enum(AVAILABLE_FEATURES), z.boolean()),
  }),
});

type FormValuesSchema = z.infer<typeof schema>;

const keysDeep = (obj: object, prefix?: string, omit?: string[]): string[] =>
  compact(
    flatten(
      Object.keys(obj).map(key => {
        const path = [prefix, key].filter(x => x !== undefined).join('.');
        if (omit?.includes(key)) {
          return null;
        } else if (isPlainObject(get(obj, key))) {
          return flatten(keysDeep((obj as Record<string, object>)[key], path, omit)); // Checked to be an object above
        } else {
          return path;
        }
      }),
    ),
  );

const SubscriberForm = (props: SubscriberFormProps) => {
  const intl = useIntl();
  const { toast } = useToast();
  const { data, loading } = useQuery<PlansQuery, PlansQueryVariables>(availablePlansQuery);
  const [updateSubscription, { loading: updating }] = useMutation<
    UpdateAccountPlatformSubscriptionMutation,
    UpdateAccountPlatformSubscriptionMutationVariables
  >(updateAccountPlatformSubscriptionMutation);
  const [disclaimerChecked, setDisclaimerChecked] = React.useState(false);
  // The tiers are a fixed list, each with an ID and a title
  const planOptions = data?.platformSubscriptionTiers!.map(plan => ({
    value: plan!.id!,
    label: plan!.title!,
    data: plan,
  }));
  const initialValues = React.useMemo(
    () =>
      omitBy(
        {
          account: { id: props.account.id },
          plan:
            'platformSubscription' in props.account
              ? omitDeep(props.account.platformSubscription?.plan, ['__typename'])
              : undefined,
        },
        isNil,
      ),
    [props.account],
  );

  if (loading || !data) {
    return <div>Loading...</div>;
  }

  const handleSubmit = async (values: FormValuesSchema) => {
    set(values, 'plan.pricing.pricePerMonth.currency', 'USD');
    set(values, 'plan.pricing.pricePerAdditionalCollective.currency', 'USD');
    set(values, 'plan.pricing.pricePerAdditionalExpense.currency', 'USD');
    try {
      const result = await updateSubscription({
        variables: {
          account: values.account,
          subscription: { plan: values.plan },
          // The form schema validates the fields of the input
        } as UpdateAccountPlatformSubscriptionMutationVariables,
      });
      toast({
        variant: 'success',
        message: `${result.data!.updateAccountPlatformSubscription.name} plan updated successfully`,
      });
      props.onUpdate?.();
    } catch (e) {
      toast({
        variant: 'error',
        message: i18nGraphqlException(intl, e),
      });
    }
  };

  return (
    <FormikZod<FormValuesSchema>
      schema={schema}
      onSubmit={handleSubmit} // The form starts without a plan for accounts that have none
      initialValues={initialValues as FormValuesSchema}
    >
      {({ setFieldValue, submitForm, dirty }) => (
        <Form className="flex flex-col gap-2" onSubmit={submitForm}>
          <div className="flex flex-col gap-1">
            <label className="text-sm leading-normal font-medium peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Account
            </label>
            <div className="flex h-10 w-full flex-1 flex-row items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background outline-hidden">
              <Avatar collective={props.account} radius={20} />
              {props.account.name}
            </div>
          </div>
          <FormField name="plan.basePlanId" label="Base Tier">
            {({ field }) => (
              <DefaultSelect
                name={field.name}
                placeholder="Select Plan"
                options={planOptions || []}
                value={field.value}
                setValue={value => {
                  // The value is picked from these options
                  const plan = planOptions!.find(option => option.value === value)!;
                  setFieldValue(field.name, plan.value);
                  const fields = keysDeep(plan.data!, undefined, ['__typename', 'id']);
                  fields.forEach(f => {
                    const value = get(plan.data, f);
                    setFieldValue(`plan.${f}`, value);
                  });
                }}
              />
            )}
          </FormField>
          <FormField name="plan.title" label="Custom Tier Name" />
          <FormField name="plan.pricing.pricePerMonth.valueInCents" label="Base Monthly Price">
            {({ field }) => (
              <InputAmount
                name={field.name}
                currency="USD"
                value={field.value}
                onChange={value => setFieldValue(field.name, value)}
              />
            )}
          </FormField>
          <div className="flex flex-col gap-2 sm:flex-row">
            <FormField name="plan.pricing.includedCollectives" label="Included Active Collectives" type="number" />
            <FormField
              name="plan.pricing.pricePerAdditionalCollective.valueInCents"
              label={'Price per additional active collective'}
              placeholder="Enter price"
            >
              {({ field }) => (
                <InputAmount
                  name={field.name}
                  currency="USD"
                  value={field.value}
                  onChange={value => setFieldValue(field.name, value)}
                />
              )}
            </FormField>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <FormField
              name="plan.pricing.includedExpensesPerMonth"
              label="Included Expenses"
              type="number"
              placeholder="Enter limit"
            />
            <FormField
              name="plan.pricing.pricePerAdditionalExpense.valueInCents"
              label={'Price per additional Expense'}
              placeholder="Enter price"
            >
              {({ field }) => (
                <InputAmount
                  name={field.name}
                  currency="USD"
                  value={field.value}
                  onChange={value => setFieldValue(field.name, value)}
                />
              )}
            </FormField>
          </div>
          <div>
            <Label>Features</Label>
            <div className="mt-2 grid grid-flow-row grid-cols-2 gap-2">
              {AVAILABLE_FEATURES.map(feature => (
                <div key={feature}>
                  <FormField name={`plan.features.${feature}`} type="checkbox">
                    {({ field }) => (
                      <div className="flex items-center gap-2">
                        <Checkbox checked={field.value} onCheckedChange={value => setFieldValue(field.name, value)} />
                        <Label className="text-sm font-normal">
                          {featureTitles[feature] ? (
                            <FormattedMessage {...featureTitles[feature]} />
                          ) : (
                            startCase(feature.toLowerCase())
                          )}
                        </Label>
                      </div>
                    )}
                  </FormField>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-2 flex w-full flex-col justify-stretch gap-2">
            {props.isLegacy && (
              <Alert
                className="relative flex flex-col items-center gap-2 bg-destructive/5 fade-in"
                variant="destructive"
              >
                <AlertDescription>
                  This account is currently subscribed to a legacy plan, upgrading it to a new subscription plan is
                  irreversible.
                </AlertDescription>
              </Alert>
            )}
            {!props.isLegacy && (
              <React.Fragment>
                <MessageBox fontSize="14px" type="warning" my={2} withIcon>
                  Saving will cancel the existing subscription, create a new one, and notify the organization's admins.
                  <div className="mt-2 flex items-center gap-2">
                    <Checkbox
                      checked={disclaimerChecked}
                      onCheckedChange={value => setDisclaimerChecked(value === true)}
                      id="subscription-disclaimer-checkbox"
                    />
                    <Label htmlFor="subscription-disclaimer-checkbox" className="cursor-pointer text-sm font-normal">
                      I understand the consequences.
                    </Label>
                  </div>
                </MessageBox>
              </React.Fragment>
            )}
            <Button
              type="button"
              onClick={submitForm}
              className="grow"
              loading={updating}
              disabled={!dirty || (!props.isLegacy && !disclaimerChecked)}
            >
              {props.isLegacy ? 'Upgrade Subscription' : 'Apply new subscription'}
            </Button>
          </div>
        </Form>
      )}
    </FormikZod>
  );
};

export default function SubscriberPlanModal({
  open,
  setOpen,
  ...formProps
}: { open: boolean; setOpen: (open: boolean) => void } & SubscriberFormProps) {
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">Update Subscription</DialogTitle>
        </DialogHeader>
        <SubscriberForm {...formProps} onUpdate={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}
