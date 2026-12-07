import React, { useEffect } from 'react';
import { useLazyQuery, useMutation, useQuery } from '@apollo/client';
import { FormikProvider, useFormik } from 'formik';
import { debounce } from 'lodash-es';
import { CreditCard } from 'lucide-react';
import { FormattedMessage } from 'react-intl';
import MaskedInput from 'react-text-mask';

import { gql } from '../../lib/graphql/helpers';
import type {
  AssignNewVirtualCardMutation,
  AssignNewVirtualCardMutationVariables,
  CollectiveMembersQuery,
  CollectiveMembersQueryVariables,
  VirtualCardsAssignedToCollectiveQuery,
  VirtualCardsAssignedToCollectiveQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { VirtualCardProvider } from '@/lib/graphql/types/v2/graphql';

import CollectivePicker, { FLAG_COLLECTIVE_PICKER_COLLECTIVE } from '../CollectivePicker';
import CollectivePickerAsync from '../CollectivePickerAsync';
import { FormField } from '../FormField';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/Dialog';
import { Input, InputGroup } from '../ui/Input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/Select';
import { Separator } from '../ui/Separator';
import { useToast } from '../ui/useToast';
import { StripeVirtualCardComplianceStatement } from '../virtual-cards/StripeVirtualCardComplianceStatement';

import {
  type CollectiveMember,
  collectiveMembersQuery,
  ExistingCardsWarning,
  virtualCardsAssignedToCollectiveQuery,
} from './EditVirtualCardModal';

const initialValues = {
  cardNumber: undefined,
  collective: undefined,
  expiryDate: undefined,
  cvv: undefined,
  assignee: undefined,
  provider: VirtualCardProvider.STRIPE,
  cardName: undefined,
};

type AssignFormValues = {
  cardNumber?: string;
  collective?: { id?: number | string; slug?: string; [key: string]: unknown };
  expiryDate?: string;
  cvv?: string;
  assignee?: CollectiveMember;
  provider: VirtualCardProvider;
  cardName?: string;
};

const assignNewVirtualCardMutation = gql`
  mutation AssignNewVirtualCard(
    $virtualCard: VirtualCardInput!
    $account: AccountReferenceInput!
    $assignee: AccountReferenceInput!
  ) {
    assignNewVirtualCard(virtualCard: $virtualCard, account: $account, assignee: $assignee) {
      id
      name
      last4
      data
    }
  }
`;

const throttledCall = debounce((searchFunc, variables) => {
  return searchFunc({ variables });
}, 750);

const CARD_NUMBER_MASK = [
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  ' ',
  ' ',
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  ' ',
  ' ',
  /\d/,
  /\d/,
  /\d/,
  /\d/,
  ' ',
  ' ',
  /\d/,
  /\d/,
  /\d/,
  /\d/,
];

const EXPIRY_DATE_MASK = [/[01]/, /\d/, '/', '2', '0', /\d/, /\d/];

const CVV_MASK = [/\d/, /\d/, /\d/];

type AssignVirtualCardModalProps = {
  collective?: AssignFormValues['collective'];
  host: { slug: string; legacyId: number; name?: string | null };
  /** Called without a message, the caller displays its default one */
  onSuccess?: (message?: React.ReactNode) => void;
  onClose?: () => void;
};

// `MaskedInput` types its ref callback with `HTMLElement`, it receives the input rendered by `render`: hence the casts
const AssignVirtualCardModal = ({ collective = undefined, host, onSuccess, onClose }: AssignVirtualCardModalProps) => {
  const { toast } = useToast();
  const [assignNewVirtualCard, { loading: isBusy }] = useMutation<
    AssignNewVirtualCardMutation,
    AssignNewVirtualCardMutationVariables
  >(assignNewVirtualCardMutation);
  const [getCollectiveUsers, { loading: isLoadingUsers, data: users }] = useLazyQuery<
    CollectiveMembersQuery,
    CollectiveMembersQueryVariables
  >(collectiveMembersQuery);

  const formik = useFormik({
    initialValues: {
      ...initialValues,
      collective,
    },
    async onSubmit(values: AssignFormValues) {
      // `validate` ensures that all the fields are set
      const { collective, assignee, provider, cardName } = values;
      const privateData = {
        cardNumber: values.cardNumber!.replace(/\s+/g, ''),
        cvv: values.cvv,
        expiryDate: values.expiryDate,
      };

      try {
        await assignNewVirtualCard({
          variables: {
            virtualCard: {
              privateData,
              provider,
              name: cardName,
            },
            assignee: { id: assignee!.id },
            account: typeof collective!.id === 'string' ? { id: collective!.id } : { legacyId: collective!.id },
          },
        });
      } catch (e) {
        toast({
          variant: 'error',
          message: (
            <FormattedMessage
              id="Host.VirtualCards.AssignCard.Error"
              defaultMessage="Error assigning card: {error}"
              values={{
                error: (e as Error).message,
              }}
            />
          ),
        });
        return;
      }
      onSuccess?.();
      handleClose();
    },
    validate(values: AssignFormValues) {
      const errors: Record<string, string> = {};
      if (!values.cardNumber) {
        errors.cardNumber = 'Required';
      } else if (values.cardNumber.length < 16 + 6) {
        errors.cardNumber = 'Card Number must have 16 digits';
      }
      if (!values.collective) {
        errors.collective = 'Required';
      }
      if (!values.provider) {
        errors.provider = 'Required';
      }
      if (!values.cardName) {
        errors.cardName = 'Required';
      }
      if (!values.assignee) {
        errors.assignee = 'Required';
      }
      if (!values.expiryDate) {
        errors.expiryDate = 'Required';
      }
      if (!values.cvv) {
        errors.cvv = 'Required';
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

  useEffect(() => {
    if (formik.values.collective?.slug) {
      throttledCall(getCollectiveUsers, { slug: formik.values.collective.slug });
    }
  }, [formik.values.collective]);

  const handleClose = () => {
    formik.resetForm();
    formik.setErrors({});
    onClose?.();
  };
  const handleCollectivePick = async (option: { value: { slug?: string } }) => {
    formik.setFieldValue('collective', option.value);
    formik.setFieldValue('assignee', null);
  };

  const collectiveUsers = users?.account?.members.nodes!.map(node => node!.account!);

  const allCardsCount = virtualCardsAssignedToCollectiveData?.host?.allCards?.totalCount ?? 0;

  return (
    <Dialog open onOpenChange={open => !open && handleClose()}>
      <DialogContent className="sm:max-w-lg">
        <FormikProvider value={formik}>
          <form onSubmit={formik.handleSubmit} className="flex flex-col gap-4">
            <DialogHeader>
              <DialogTitle>
                <FormattedMessage id="Host.VirtualCards.AssignCard" defaultMessage="Assign Card" />
              </DialogTitle>
              <DialogDescription>
                <FormattedMessage
                  id="Host.VirtualCards.AssignCard.Description"
                  defaultMessage="Assign existing card to a collective sharing the private information below."
                />
              </DialogDescription>
            </DialogHeader>
            <Separator />
            <div className="grid grid-cols-2 gap-4">
              <FormField
                className="col-span-2"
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
                    onChange={handleCollectivePick}
                    filterResults={(collectives: { isActive?: boolean }[]) => collectives.filter(c => c.isActive)}
                  />
                )}
              </FormField>
              {allCardsCount > 0 && (
                <div className="col-span-2">
                  <ExistingCardsWarning
                    hostSlug={host.slug}
                    // Cards are only counted once a collective is picked
                    collectiveSlug={formik.values.collective?.slug as string}
                    allCardsCount={allCardsCount}
                    missingReceiptsCardsCount={
                      virtualCardsAssignedToCollectiveData!.host!.cardsMissingReceipts.totalCount!
                    }
                  />
                </div>
              )}
              <FormField
                className="col-span-2"
                name="assignee"
                label={<FormattedMessage defaultMessage="Which user will be responsible for this card?" id="vwk9m4" />}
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
                    onChange={(option: { value: AssignFormValues['assignee'] }) =>
                      formik.setFieldValue('assignee', option.value)
                    }
                  />
                )}
              </FormField>

              <FormField
                className="col-span-2"
                name="provider"
                label={
                  <FormattedMessage defaultMessage="What payment provider do you use for this card?" id="vUQOq4" />
                }
              >
                {({ field }) => (
                  <Select
                    value={formik.values.provider}
                    disabled
                    onValueChange={value => formik.setFieldValue('provider', value)}
                  >
                    <SelectTrigger id={field.id}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="STRIPE">Stripe</SelectItem>
                    </SelectContent>
                  </Select>
                )}
              </FormField>

              <FormField
                className="col-span-2"
                name="cardName"
                label={<FormattedMessage defaultMessage="Card name" id="8oufoc" />}
                disabled={isBusy}
              >
                {({ field }) => <Input {...field} value={field.value ?? ''} />}
              </FormField>

              <FormField
                className="col-span-2"
                name="cardNumber"
                label={<FormattedMessage defaultMessage="Card number" id="qBST+n" />}
                disabled={isBusy}
              >
                {({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ?? ''}
                    mask={CARD_NUMBER_MASK}
                    guide={false}
                    render={(ref, props) => (
                      <InputGroup
                        {...props}
                        ref={ref as React.Ref<HTMLInputElement>}
                        className="w-full"
                        prependClassName="flex items-center bg-transparent pr-0"
                        prepend={<CreditCard size={18} className="text-muted-foreground" />}
                        inputMode="numeric"
                        autoComplete="cc-number"
                      />
                    )}
                  />
                )}
              </FormField>
              <FormField
                name="expiryDate"
                label={<FormattedMessage defaultMessage="Expiry date" id="x/oJ17" />}
                placeholder="MM/YYYY"
                disabled={isBusy}
              >
                {({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ?? ''}
                    mask={EXPIRY_DATE_MASK}
                    guide={false}
                    render={(ref, props) => (
                      <Input
                        {...props}
                        ref={ref as React.Ref<HTMLInputElement>}
                        inputMode="numeric"
                        autoComplete="cc-exp"
                      />
                    )}
                  />
                )}
              </FormField>
              <FormField
                name="cvv"
                label={<FormattedMessage defaultMessage="CVV/CVC" id="Q0lxqm" />}
                placeholder="123"
                disabled={isBusy}
              >
                {({ field }) => (
                  <MaskedInput
                    {...field}
                    value={field.value ?? ''}
                    mask={CVV_MASK}
                    guide={false}
                    render={(ref, props) => (
                      <Input
                        {...props}
                        ref={ref as React.Ref<HTMLInputElement>}
                        inputMode="numeric"
                        autoComplete="cc-csc"
                      />
                    )}
                  />
                )}
              </FormField>
              <div className="col-span-2">
                <StripeVirtualCardComplianceStatement />
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button type="button" variant="outline" onClick={handleClose} disabled={isBusy}>
                <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
              </Button>
              <Button
                type="submit"
                data-cy="confirmation-modal-continue"
                loading={isBusy}
                disabled={isLoadingVirtualCardsAssignedToCollective}
              >
                <FormattedMessage id="SaveCard" defaultMessage="Save Card" />
              </Button>
            </DialogFooter>
          </form>
        </FormikProvider>
      </DialogContent>
    </Dialog>
  );
};

/** @component */
export default AssignVirtualCardModal;
