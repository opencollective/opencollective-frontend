import React, { useState } from 'react';
import { useMutation } from '@apollo/client';
import { Add } from '@styled-icons/material/Add';
import { partition, pick } from 'lodash-es';
import { FormattedMessage, useIntl } from 'react-intl';

import { getAccountReferenceInput } from '@/lib/collective';
import { i18nGraphqlException } from '@/lib/errors';
import type {
  Account,
  CreateManualPaymentProviderMutation,
  CreateManualPaymentProviderMutationVariables,
  DeleteManualPaymentProviderMutation,
  DeleteManualPaymentProviderMutationVariables,
  ManualPaymentProviderFieldsFragment,
  ReorderManualPaymentProvidersMutation,
  ReorderManualPaymentProvidersMutationVariables,
  UpdateManualPaymentProviderMutation,
  UpdateManualPaymentProviderMutationVariables,
} from '@/lib/graphql/types/v2/graphql';
import { ManualPaymentProviderType } from '@/lib/graphql/types/v2/graphql';

import { useModal } from '@/components/ModalContext';

import { CustomPaymentMethodsList } from '../../../manual-payment-provider/CustomPaymentMethodsList';
import { EditCustomPaymentMethodDialog } from '../../../manual-payment-provider/EditCustomPaymentMethodDialog';
import { Button } from '../../../ui/Button';
import { useToast } from '../../../ui/useToast';

import {
  createManualPaymentProviderMutation,
  deleteManualPaymentProviderMutation,
  reorderManualPaymentProvidersMutation,
  updateManualPaymentProviderMutation,
} from './gql';

type CustomPaymentMethodsProps = {
  manualPaymentProviders: ManualPaymentProviderFieldsFragment[];
  canEdit?: boolean | null;
  account: Pick<Account, 'slug' | 'currency'>;
  onRefetch: () => void;
};

const CustomPaymentMethods = ({ account, manualPaymentProviders, canEdit, onRefetch }: CustomPaymentMethodsProps) => {
  const { toast } = useToast();
  const intl = useIntl();
  const { showConfirmationModal } = useModal();
  const [editingId, setEditingId] = useState<string | null>(null);

  const [createProvider] = useMutation<
    CreateManualPaymentProviderMutation,
    CreateManualPaymentProviderMutationVariables
  >(createManualPaymentProviderMutation);
  const [updateProvider] = useMutation<
    UpdateManualPaymentProviderMutation,
    UpdateManualPaymentProviderMutationVariables
  >(updateManualPaymentProviderMutation);
  const [deleteProvider] = useMutation<
    DeleteManualPaymentProviderMutation,
    DeleteManualPaymentProviderMutationVariables
  >(deleteManualPaymentProviderMutation);
  const [reorderProviders] = useMutation<
    ReorderManualPaymentProvidersMutation,
    ReorderManualPaymentProvidersMutationVariables
  >(reorderManualPaymentProvidersMutation);

  const [customProviders, otherProviders] = partition(manualPaymentProviders, p => p.type === 'OTHER');

  const handleSave = React.useCallback(
    async (
      values: {
        name: string;
        instructions: string;
        icon?: string;
        referenceTemplate: string;
        balanceAccountingCategory?: { value: string; label: string } | null;
      },
      editingProvider?: ManualPaymentProviderFieldsFragment,
    ) => {
      try {
        if (editingProvider) {
          // Update existing
          await updateProvider({
            variables: {
              manualPaymentProvider: { id: editingProvider.id },
              input: {
                name: values.name,
                instructions: values.instructions,
                icon: values.icon,
                referenceTemplate: values.referenceTemplate,
                balanceAccountingCategory: values.balanceAccountingCategory
                  ? { id: values.balanceAccountingCategory.value }
                  : null,
              },
            },
          });
        } else {
          // Create new
          await createProvider({
            variables: {
              host: getAccountReferenceInput(account)!,
              manualPaymentProvider: {
                type: ManualPaymentProviderType.OTHER,
                name: values.name,
                instructions: values.instructions,
                icon: values.icon,
                referenceTemplate: values.referenceTemplate,
                balanceAccountingCategory: values.balanceAccountingCategory
                  ? { id: values.balanceAccountingCategory.value }
                  : null,
              },
            },
          });
        }

        toast({
          variant: 'success',
          message: (
            <FormattedMessage
              defaultMessage="Custom payment methods updated successfully"
              id="CustomPaymentMethod.Updated"
            />
          ),
        });
        setEditingId(null);
        onRefetch();
      } catch (error: unknown) {
        toast({
          variant: 'error',
          message: i18nGraphqlException(intl, error),
        });
      }
    },
    [createProvider, updateProvider, account, intl, toast, onRefetch],
  );

  const onClickRemove = React.useCallback(
    (id: string) => {
      showConfirmationModal({
        variant: 'destructive',
        title: <FormattedMessage defaultMessage="Delete custom payment method" id="CustomPaymentMethod.DeleteTitle" />,
        description: (
          <FormattedMessage
            defaultMessage="Any incomplete contributions using these payment instructions will stay in pending status until you confirm or reject them."
            id="CustomPaymentMethod.DeleteDescription"
          />
        ),
        onConfirm: async () => {
          await deleteProvider({
            variables: { manualPaymentProvider: { id } },
          });
          onRefetch();
        },
      });
    },
    [deleteProvider, showConfirmationModal, onRefetch],
  );

  const handleReorder = React.useCallback(
    async (updatedProviders: ManualPaymentProviderFieldsFragment[]) => {
      try {
        await reorderProviders({
          variables: {
            host: getAccountReferenceInput(account)!,
            type: ManualPaymentProviderType.OTHER,
            // For now, keep bank accounts first
            providers: [...otherProviders, ...updatedProviders].map(p => pick(p, 'id')),
          },
        });
        onRefetch();
      } catch (error: unknown) {
        toast({
          variant: 'error',
          message: i18nGraphqlException(intl, error),
        });
      }
    },
    [reorderProviders, account, intl, toast, onRefetch, otherProviders],
  );

  return (
    <div className="flex flex-col">
      <CustomPaymentMethodsList
        customPaymentProviders={customProviders.filter(p => !p.isArchived)}
        onClickEdit={setEditingId}
        onClickRemove={onClickRemove}
        onReorder={handleReorder}
        canEdit={canEdit}
        account={account}
      />

      {canEdit && (
        <div>
          <Button size="sm" variant="outline" onClick={() => setEditingId('new')}>
            <Add size="1em" className="mr-1" />
            <FormattedMessage defaultMessage="Add Custom Payment Method" id="//3qi9" />
          </Button>
        </div>
      )}

      {editingId && (
        <EditCustomPaymentMethodDialog
          provider={editingId !== 'new' ? customProviders.find(p => p.id === editingId) : undefined}
          onSave={handleSave}
          onClose={() => setEditingId(null)}
          defaultCurrency={account.currency}
          hostSlug={account.slug}
        />
      )}
    </div>
  );
};

export default CustomPaymentMethods;
