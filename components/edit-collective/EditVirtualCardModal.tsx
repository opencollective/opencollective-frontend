import React, { useEffect } from 'react';
import { useLazyQuery, useMutation, useQuery } from '@apollo/client';
import { FormikProvider, useFormik } from 'formik';
import { debounce, isNil } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';

import roles from '../../lib/constants/roles';
import { formatCurrency, graphqlAmountValueInCents } from '../../lib/currency-utils';
import { gql } from '../../lib/graphql/helpers';
import type {
  Account,
  CollectiveMembersQuery,
  CollectiveMembersQueryVariables,
  CreateVirtualCardMutation,
  CreateVirtualCardMutationVariables,
  EditVirtualCardMutation,
  EditVirtualCardMutationVariables,
  VirtualCard,
  VirtualCardPoliciesQuery,
  VirtualCardPoliciesQueryVariables,
  VirtualCardRequest,
  VirtualCardsAssignedToCollectiveQuery,
  VirtualCardsAssignedToCollectiveQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import { Currency, VirtualCardLimitInterval } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import {
  VirtualCardLimitIntervalDescriptionsI18n,
  VirtualCardLimitIntervalI18n,
} from '../../lib/virtual-cards/constants';

import CollectivePicker, { FLAG_COLLECTIVE_PICKER_COLLECTIVE } from '../CollectivePicker';
import CollectivePickerAsync from '../CollectivePickerAsync';
import { FormField } from '../FormField';
import { getI18nLink } from '../I18nFormatters';
import InputAmount from '../InputAmount';
import Link from '../Link';
import { Alert, AlertDescription } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Input } from '../ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/Select';
import { Separator } from '../ui/Separator';
import { useToast } from '../ui/useToast';
import { StripeVirtualCardComplianceStatement } from '../virtual-cards/StripeVirtualCardComplianceStatement';

const editVirtualCardMutation = gql`
  mutation EditVirtualCard(
    $virtualCard: VirtualCardReferenceInput!
    $name: String!
    $limitAmount: AmountInput
    $limitInterval: VirtualCardLimitInterval
    $assignee: AccountReferenceInput!
  ) {
    editVirtualCard(
      virtualCard: $virtualCard
      name: $name
      limitAmount: $limitAmount
      limitInterval: $limitInterval
      assignee: $assignee
    ) {
      id
      name
      spendingLimitAmount
      spendingLimitInterval
      assignee {
        id
        name
        slug
        imageUrl
      }
    }
  }
`;

const createVirtualCardMutation = gql`
  mutation CreateVirtualCard(
    $name: String!
    $limitAmount: AmountInput!
    $limitInterval: VirtualCardLimitInterval!
    $account: AccountReferenceInput!
    $assignee: AccountReferenceInput!
    $virtualCardRequest: VirtualCardRequestReferenceInput
  ) {
    createVirtualCard(
      name: $name
      limitAmount: $limitAmount
      limitInterval: $limitInterval
      account: $account
      assignee: $assignee
      virtualCardRequest: $virtualCardRequest
    ) {
      id
      name
      last4
      data
      virtualCardRequest {
        id
        status
      }
    }
  }
`;

// TODO : refactor this mutation
export const collectiveMembersQuery = gql`
  query CollectiveMembers($slug: String!) {
    account(slug: $slug) {
      id
      members(role: ADMIN) {
        nodes {
          id
          account {
            id
            name
            imageUrl
            slug
          }
        }
      }
    }
  }
`;

export const virtualCardsAssignedToCollectiveQuery = gql`
  query VirtualCardsAssignedToCollective($hostSlug: String!, $collectiveSlug: String!) {
    host(slug: $hostSlug) {
      id
      allCards: hostedVirtualCards(collectiveAccountIds: [{ slug: $collectiveSlug }], status: [ACTIVE, INACTIVE]) {
        totalCount
      }
      cardsMissingReceipts: hostedVirtualCards(
        collectiveAccountIds: [{ slug: $collectiveSlug }]
        status: [ACTIVE, INACTIVE]
        hasMissingReceipts: true
      ) {
        totalCount
      }
    }
  }
`;

export type CollectiveMember = NonNullable<
  NonNullable<NonNullable<NonNullable<CollectiveMembersQuery['account']>['members']['nodes']>[number]>['account']
>;

const virtualCardPoliciesQuery = gql`
  query VirtualCardPolicies($slug: String) {
    account(slug: $slug) {
      id
      policies {
        id
        MAXIMUM_VIRTUAL_CARD_LIMIT_AMOUNT_FOR_INTERVAL {
          ALL_TIME {
            valueInCents
          }
          DAILY {
            valueInCents
          }
          MONTHLY {
            valueInCents
          }
          PER_AUTHORIZATION {
            valueInCents
          }
          WEEKLY {
            valueInCents
          }
          YEARLY {
            valueInCents
          }
        }
      }
    }
  }
`;

const throttledCall = debounce((searchFunc, variables) => {
  return searchFunc({ variables });
}, 750);

type ExistingCardsWarningProps = {
  hostSlug: string;
  collectiveSlug: string;
  allCardsCount: number;
  missingReceiptsCardsCount: number;
};

/**
 * Warns host admins when the selected collective already has virtual cards assigned to it.
 */
export function ExistingCardsWarning({
  hostSlug,
  collectiveSlug,
  allCardsCount,
  missingReceiptsCardsCount,
}: ExistingCardsWarningProps) {
  return (
    <Alert
      variant={missingReceiptsCardsCount > 0 ? 'destructive' : 'default'}
      className={missingReceiptsCardsCount > 0 ? 'bg-destructive/5' : 'border-yellow-300 bg-yellow-50 text-yellow-900'}
    >
      <AlertDescription>
        <FormattedMessage
          defaultMessage="This collective already has {allCardsCount} other cards assigned to it. {missingReceiptsCardsCount, plural, =0 {} other {# of the {allCardsCount} cards have missing receipts.}}"
          id="Ox+jio"
          values={{ allCardsCount, missingReceiptsCardsCount }}
        />
        <div className="mt-2">
          <Link
            className="font-medium underline underline-offset-2"
            href={`/dashboard/${hostSlug}/host-virtual-cards?collective=${collectiveSlug}`}
          >
            <FormattedMessage defaultMessage="View Assigned Cards" id="PO4Kx4" />
          </Link>
        </div>
      </AlertDescription>
    </Alert>
  );
}

type EditVirtualCardModalProps = {
  host: Account;
  collective?: Account;
  virtualCard?: Omit<VirtualCard, 'publicId'>;
  virtualCardRequest?: VirtualCardRequest;
  onSuccess: (el: React.ReactNode) => void;
  onClose: () => void;
};

export default function EditVirtualCardModal({
  host,
  collective,
  virtualCard,
  onSuccess,
  onClose,
  virtualCardRequest,
}: EditVirtualCardModalProps) {
  const intl = useIntl();
  const { toast } = useToast();

  const { data: policyData, loading: isLoadingPolicy } = useQuery<
    VirtualCardPoliciesQuery,
    VirtualCardPoliciesQueryVariables
  >(virtualCardPoliciesQuery, {
    variables: {
      slug: host.slug,
    },
  });

  const MAXIMUM_VIRTUAL_CARD_LIMIT_AMOUNT_FOR_INTERVAL =
    policyData?.account?.policies?.MAXIMUM_VIRTUAL_CARD_LIMIT_AMOUNT_FOR_INTERVAL;

  const isEditing = virtualCard?.id ? true : false;
  const formMutation = isEditing ? editVirtualCardMutation : createVirtualCardMutation;

  const [submitForm, { loading: isBusy }] = useMutation<
    EditVirtualCardMutation | CreateVirtualCardMutation,
    EditVirtualCardMutationVariables | CreateVirtualCardMutationVariables
  >(formMutation);
  const [getCollectiveUsers, { loading: isLoadingUsers, data: users }] = useLazyQuery<
    CollectiveMembersQuery,
    CollectiveMembersQueryVariables
  >(collectiveMembersQuery);

  const { LoggedInUser } = useLoggedInUser();
  const isHostAdmin = LoggedInUser?.hasRole(roles.ADMIN, host);

  const canEditLimit = isHostAdmin && (!isEditing || virtualCard!.provider === 'STRIPE');
  const currency = virtualCard?.currency ?? host.currency ?? Currency.USD;

  const formik = useFormik({
    initialValues: {
      collective: isEditing ? undefined : collective,
      cardName: virtualCard?.name,
      assignee: virtualCard?.assignee,
      limitAmount: canEditLimit ? virtualCard?.spendingLimitAmount : undefined,
      limitInterval: canEditLimit
        ? (virtualCard?.spendingLimitInterval ?? VirtualCardLimitInterval.MONTHLY)
        : undefined,
    },
    async onSubmit(values) {
      // `validate` ensures that the collective, assignee and, when it can be edited, the limit are set
      const { assignee, cardName, limitAmount, limitInterval, collective } = values;

      try {
        const variables: Partial<EditVirtualCardMutationVariables> & Partial<CreateVirtualCardMutationVariables> = {
          virtualCard: isEditing ? { id: virtualCard!.id } : undefined,
          account: isEditing
            ? undefined
            : typeof collective!.id === 'string'
              ? { id: collective!.id }
              : { legacyId: collective!.id },
          name: cardName!,
          assignee: { id: assignee!.id },
          limitAmount: undefined,
          limitInterval: undefined,
          virtualCardRequest: virtualCardRequest ? { id: virtualCardRequest.id } : undefined,
        };

        if (canEditLimit) {
          variables.limitAmount = {
            currency,
            valueInCents: limitAmount,
            value: limitAmount! / 100,
          };

          variables.limitInterval = limitInterval;
        }

        // Has the variables of the operation being sent, `validate` ensures that the required ones are set
        await submitForm({
          variables: variables as EditVirtualCardMutationVariables | CreateVirtualCardMutationVariables,
        });
      } catch (e) {
        toast({
          variant: 'error',
          message: (
            <FormattedMessage
              defaultMessage="Error submiting form: {error}"
              id="FAV3Ng"
              values={{
                error: (e as Error).message,
              }}
            />
          ),
        });
        return;
      }

      onSuccess?.(<FormattedMessage defaultMessage="Card successfully updated" id="Nd9ioQ" />);
      handleClose();
    },
    validate(values: any) {
      const errors: any = {};
      if (!isEditing && !values.collective) {
        errors.collective = 'Required';
      }

      if (!values.assignee) {
        errors.assignee = 'Required';
      }
      if (!values.cardName) {
        errors.cardName = 'Required';
      }
      if (canEditLimit && !values.limitAmount) {
        errors.limitAmount = 'Required';
      }
      if (values.limitInterval) {
        const maximumLimitForIntervalInCents = graphqlAmountValueInCents(
          // The select only offers the values of the enum. A missing limit is handled like `null`
          MAXIMUM_VIRTUAL_CARD_LIMIT_AMOUNT_FOR_INTERVAL?.[
            values.limitInterval as VirtualCardLimitInterval
          ] as Parameters<typeof graphqlAmountValueInCents>[0],
        );
        if (!isNil(maximumLimitForIntervalInCents) && values.limitAmount > maximumLimitForIntervalInCents) {
          errors.limitAmount = `Limit for this interval should not exceed ${formatCurrency(maximumLimitForIntervalInCents, currency, { locale: intl.locale })}`;
        }
      }
      return errors;
    },
  });

  const { data: virtualCardsAssignedToCollectiveData, loading: isLoadingVirtualCardsAssignedToCollective } = useQuery<
    VirtualCardsAssignedToCollectiveQuery,
    VirtualCardsAssignedToCollectiveQueryVariables
  >(virtualCardsAssignedToCollectiveQuery, {
    variables: {
      // The query is skipped without a slug
      collectiveSlug: formik.values?.collective?.slug as string,
      hostSlug: host.slug,
    },
    skip: !formik.values?.collective?.slug,
  });

  const cardCollective = isEditing ? virtualCard!.account : formik.values.collective;

  useEffect(() => {
    if (cardCollective?.slug) {
      throttledCall(getCollectiveUsers, { slug: cardCollective.slug });
    }
  }, [cardCollective]);

  const handleClose = () => {
    onClose?.();
  };

  const virtualCardLimitOptions = Object.keys(VirtualCardLimitInterval).map(interval => ({
    value: interval,
    label: intl.formatMessage(VirtualCardLimitIntervalI18n[interval as VirtualCardLimitInterval]),
  }));

  const collectiveUsers = users?.account?.members.nodes!.map(node => node!.account!);

  const allCardsCount = virtualCardsAssignedToCollectiveData?.host?.allCards?.totalCount ?? 0;

  return (
    <Dialog open onOpenChange={open => !open && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <FormikProvider value={formik}>
          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>
                {isEditing ? (
                  <FormattedMessage defaultMessage="Edit virtual card" id="TtzWuE" />
                ) : (
                  <FormattedMessage defaultMessage="Create virtual card" id="FRM4fb" />
                )}
              </DialogTitle>
              <DialogDescription>
                {isEditing ? (
                  <FormattedMessage
                    defaultMessage="Edit virtual card for a collective with the information below."
                    id="9nfFQ7"
                  />
                ) : (
                  <FormattedMessage
                    defaultMessage="Create virtual card for a collective with the information below."
                    id="NW8fj9"
                  />
                )}
              </DialogDescription>
            </DialogHeader>
            <Separator />
            <div className="flex flex-col gap-4">
              {!isEditing && (
                <React.Fragment>
                  <FormField
                    name="collective"
                    label={
                      <FormattedMessage defaultMessage="Which collective will be assigned to this card?" id="goAEwY" />
                    }
                  >
                    {({ field }) => (
                      <CollectivePickerAsync
                        inputId={field.id}
                        name="collective"
                        error={field.error}
                        hostCollectiveIds={[host.legacyId]}
                        collective={formik.values.collective}
                        isDisabled={!!collective || isBusy}
                        customOptions={[
                          {
                            value: host,
                            label: host.name,
                            [FLAG_COLLECTIVE_PICKER_COLLECTIVE]: true,
                          },
                        ]}
                        onChange={(option: { value: Account }) => {
                          formik.setFieldValue('collective', option.value);
                          formik.setFieldValue('assignee', null);
                        }}
                        filterResults={(collectives: { isActive?: boolean }[]) => collectives.filter(c => c.isActive)}
                      />
                    )}
                  </FormField>
                  {allCardsCount > 0 && (
                    <ExistingCardsWarning
                      hostSlug={host.slug}
                      // Cards are only counted once a collective is picked and the query has returned
                      collectiveSlug={formik.values.collective?.slug as string}
                      allCardsCount={allCardsCount}
                      missingReceiptsCardsCount={
                        virtualCardsAssignedToCollectiveData!.host!.cardsMissingReceipts.totalCount!
                      }
                    />
                  )}
                </React.Fragment>
              )}

              <FormField
                name="assignee"
                label={<FormattedMessage defaultMessage="Who is this card assigned to?" id="agYvVC" />}
              >
                {({ field }) => (
                  <CollectivePicker
                    inputId={field.id}
                    name="assignee"
                    error={field.error}
                    groupByType={false}
                    collectives={collectiveUsers}
                    collective={formik.values.assignee}
                    isDisabled={isLoadingUsers || isBusy}
                    onChange={(option: { value: Account }) => formik.setFieldValue('assignee', option.value)}
                  />
                )}
              </FormField>

              <FormField
                name="cardName"
                label={<FormattedMessage defaultMessage="Card name" id="8oufoc" />}
                placeholder={intl.formatMessage({ defaultMessage: 'e.g Card for Subscription', id: 'vREsbj' })}
                disabled={isBusy}
              >
                {({ field }) => <Input {...field} value={field.value ?? ''} />}
              </FormField>

              {canEditLimit && (
                <div className="flex flex-col gap-2">
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField
                      name="limitInterval"
                      showError={false}
                      label={
                        <FormattedMessage
                          defaultMessage="Limit Interval <link>(Read More)</link>"
                          id="vV7hmB"
                          values={{
                            link: getI18nLink({
                              as: Link,
                              openInNewTab: true,
                              href: 'https://documentation.opencollective.com/fiscal-hosts/virtual-cards',
                            }),
                          }}
                        />
                      }
                    >
                      {({ field }) => (
                        <Select
                          value={formik.values.limitInterval}
                          disabled={isBusy}
                          onValueChange={value => formik.setFieldValue('limitInterval', value)}
                        >
                          <SelectTrigger
                            id={field.id}
                            data-cy="limitInterval"
                            onBlur={() => formik.setFieldTouched('limitInterval', true)}
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {virtualCardLimitOptions.map(option => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      )}
                    </FormField>
                    <FormField
                      name="limitAmount"
                      showError={false}
                      label={<FormattedMessage defaultMessage="Card Limit" id="ehbxf1" />}
                    >
                      {({ field }) => (
                        <InputAmount
                          id={field.id}
                          error={field.error}
                          currency={currency}
                          onChange={value => formik.setFieldValue('limitAmount', value)}
                          onBlur={() => formik.setFieldTouched('limitAmount', true)}
                          value={formik.values.limitAmount}
                          disabled={isBusy}
                        />
                      )}
                    </FormField>
                  </div>
                  {formik.values.limitInterval && (
                    <p className="text-sm text-muted-foreground">
                      {intl.formatMessage(VirtualCardLimitIntervalDescriptionsI18n[formik.values.limitInterval!])}
                    </p>
                  )}
                  {(formik.touched.limitAmount || formik.submitCount > 0) &&
                    typeof formik.errors.limitAmount === 'string' && (
                      <p className="text-sm text-red-600">{formik.errors.limitAmount}</p>
                    )}
                </div>
              )}
              <StripeVirtualCardComplianceStatement />
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={handleClose} disabled={isBusy}>
                <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
              </Button>
              <Button
                type="submit"
                data-cy="confirmation-modal-continue"
                loading={isBusy}
                disabled={isLoadingPolicy || isLoadingVirtualCardsAssignedToCollective}
              >
                {isEditing ? (
                  <FormattedMessage id="actions.update" defaultMessage="Update" />
                ) : (
                  <FormattedMessage defaultMessage="Create virtual card" id="FRM4fb" />
                )}
              </Button>
            </DialogFooter>
          </form>
        </FormikProvider>
      </DialogContent>
    </Dialog>
  );
}
