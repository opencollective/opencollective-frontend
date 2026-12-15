import React from 'react';
import { useMutation } from '@apollo/client';
import { cloneDeep, pick, uniq, update } from 'lodash-es';
import { ArchiveRestore, Banknote, Merge, PauseCircle, Receipt, SquareSlashIcon, Unlink } from 'lucide-react';
import { useIntl } from 'react-intl';

import type { Action, GetActions } from '../../../../../lib/actions/types';
import { i18nGraphqlException } from '../../../../../lib/errors';
import type {
  TransactionsImportRow,
  TransactionsImportRowFieldsFragment,
  UpdateTransactionsImportRowMutation,
  UpdateTransactionsImportRowMutationVariables,
} from '../../../../../lib/graphql/types/v2/graphql';
import { TransactionsImportRowAction, TransactionsImportRowStatus } from '../../../../../lib/graphql/types/v2/graphql';

import { useModal } from '../../../../ModalContext';
import { useToast } from '../../../../ui/useToast';
import { HostCreateExpenseModal } from '../../expenses/HostCreateExpenseModal';
import { AddFundsModalFromImportRow } from '../AddFundsModalFromTransactionsImportRow';
import { MatchCreditDialog } from '../MatchCreditDialog';
import { MatchDebitDialog } from '../MatchDebitDialog';
import { UnlinkTransactionImportRowDialog } from '../UnlinkTransactionImportRowDialog';

import { updateTransactionsImportRowsMutation } from './graphql';

type ReturnedHost = NonNullable<UpdateTransactionsImportRowMutation['updateTransactionsImportRows']['host']>;
type ReturnedRow = UpdateTransactionsImportRowMutation['updateTransactionsImportRows']['rows'][number];
type AddFundsHost = NonNullable<React.ComponentProps<typeof AddFundsModalFromImportRow>['host']>;

type ImportActionsHost = React.ComponentProps<typeof MatchCreditDialog>['host'] &
  React.ComponentProps<typeof MatchDebitDialog>['host'] &
  Omit<AddFundsHost, 'policies'> &
  Partial<Pick<ReturnedHost, '__typename' | 'offPlatformTransactionsStats'>>;

const getOptimisticResponse = (
  host: ImportActionsHost | null | undefined,
  rowIds: string[],
  status: TransactionsImportRowStatus,
): UpdateTransactionsImportRowMutation => {
  const optimisticResult = {
    __typename: 'TransactionsImportEditResponse',
    // Partial rows on purpose: Apollo only merges the fields given here into the cache
    rows: rowIds.map(id => ({ id, status, __typename: 'TransactionsImportRow' }) as ReturnedRow),
    // Optimistic responses are only enabled where the host is loaded with its off-platform stats
    host: cloneDeep(
      pick(host as ImportActionsHost & ReturnedHost, ['id', 'offPlatformTransactionsStats', '__typename']),
    ),
  } as const;

  // Update stats
  if (status === TransactionsImportRowStatus.IGNORED) {
    update(optimisticResult, 'host.offPlatformTransactionsStats.ignored', ignored => ignored + rowIds.length);
    update(optimisticResult, 'host.offPlatformTransactionsStats.processed', processed => processed + rowIds.length);
  } else if (status === TransactionsImportRowStatus.PENDING) {
    update(optimisticResult, 'host.offPlatformTransactionsStats.ignored', ignored => ignored - rowIds.length);
    update(optimisticResult, 'host.offPlatformTransactionsStats.processed', processed => processed - rowIds.length);
  }

  return {
    updateTransactionsImportRows: optimisticResult,
  };
};

export const useTransactionsImportActions = ({
  host,
  getAllRowsIds,
  onUpdateSuccess,
  skipOptimisticResponse,
}: {
  /** Not set while loading. The actions are only built for rows, which come with their host */
  host: ImportActionsHost | null | undefined;
  /** A function to get all rows IDs regardless of pagination, to work with the `includeAllPages` option */
  getAllRowsIds: () => Promise<string[] | undefined>;
  onUpdateSuccess?: () => void;
  skipOptimisticResponse?: boolean;
}): {
  getActions: GetActions<TransactionsImportRowFieldsFragment>;
  setRowsStatus: (
    rowIds: string[],
    newStatus: TransactionsImportRowStatus,
    options?: { includeAllPages?: boolean },
  ) => Promise<boolean>;
} => {
  const { toast } = useToast();
  const intl = useIntl();
  const [updatingRows, setUpdatingRows] = React.useState<Array<string>>([]);
  const [updateRows] = useMutation<UpdateTransactionsImportRowMutation, UpdateTransactionsImportRowMutationVariables>(
    updateTransactionsImportRowsMutation,
  );
  const { showModal, hideModal } = useModal();

  const setRowsStatus = async (
    rowIds: string[],
    newStatus: TransactionsImportRowStatus,
    { includeAllPages = false } = {},
  ): Promise<boolean> => {
    setUpdatingRows(uniq([...updatingRows, ...rowIds]));
    try {
      let action: TransactionsImportRowAction;
      let allRowsIds = rowIds;
      if (includeAllPages) {
        // `undefined` only if the query returned an error; reading it below then throws, which is caught
        allRowsIds = (await getAllRowsIds())!;
        if (newStatus === TransactionsImportRowStatus.IGNORED) {
          action = TransactionsImportRowAction.DISMISS_ALL;
        } else if (newStatus === TransactionsImportRowStatus.PENDING) {
          action = TransactionsImportRowAction.RESTORE_ALL;
        } else if (newStatus === TransactionsImportRowStatus.ON_HOLD) {
          action = TransactionsImportRowAction.PUT_ON_HOLD_ALL;
        } else {
          action = TransactionsImportRowAction.UPDATE_ROWS;
        }
      } else {
        action = TransactionsImportRowAction.UPDATE_ROWS;
      }

      await updateRows({
        variables: {
          action,
          rows: allRowsIds.map(id => ({ id, status: newStatus })),
        },
        optimisticResponse: !skipOptimisticResponse ? getOptimisticResponse(host, rowIds, newStatus) : undefined,
      });

      onUpdateSuccess?.();

      return true;
    } catch (error) {
      toast({ variant: 'error', message: i18nGraphqlException(intl, error) });
      return false;
    } finally {
      setUpdatingRows(updatingRows.filter(rowId => !rowIds.includes(rowId)));
    }
  };

  const getActions: GetActions<TransactionsImportRowFieldsFragment> = (
    rowFields: TransactionsImportRowFieldsFragment,
    onCloseFocusRef?: React.MutableRefObject<HTMLElement>,
  ) => {
    // The tables pass rows loaded with `TransactionsImportRowFields`, but the dialogs below are typed with the full schema type
    const row = rowFields as TransactionsImportRow;
    const actions: { primary: Action[]; secondary: Action[] } = { primary: [], secondary: [] };
    const isImported = Boolean(row.expense || row.order);
    const isUpdatingRow = updatingRows.includes(row.id);
    // Collection entries are database rows, never `null`
    const assignedAccounts = (rowFields.assignedAccounts?.length ? rowFields.assignedAccounts : null) as
      NonNullable<NonNullable<typeof rowFields.assignedAccounts>[number]>[] | null;
    const transactionsImport = row.transactionsImport!; // Selected by all the queries listing import rows
    const showAddFundsModal = () => {
      showModal(
        AddFundsModalFromImportRow,
        {
          // CSV imports don't select `host.policies`, which `AddFundsModal` doesn't read
          host: host as ImportActionsHost & AddFundsHost,
          collective: assignedAccounts,
          transactionsImport,
          row,
          onCloseFocusRef,
        },
        'add-funds-modal',
      );
    };

    if (isImported) {
      const handleRevert = async () => {
        hideModal('unlink-transaction-import-row-modal');
        setUpdatingRows(uniq([...updatingRows, row.id]));
        try {
          const action = TransactionsImportRowAction.UNLINK;
          await updateRows({
            variables: {
              action,
              rows: [{ id: row.id }],
            },
            optimisticResponse: !skipOptimisticResponse
              ? getOptimisticResponse(host, [row.id], TransactionsImportRowStatus.PENDING)
              : undefined,
          });

          onUpdateSuccess?.();
          toast({
            variant: 'success',
            message: intl.formatMessage({
              defaultMessage: 'Transaction import row unlinked successfully',
              id: 'UnlinkTransactionImportRowSuccess',
            }),
          });
        } catch (error) {
          toast({ variant: 'error', message: i18nGraphqlException(intl, error) });
        } finally {
          setUpdatingRows(updatingRows.filter(rowId => rowId !== row.id));
        }
      };

      actions.primary.push({
        key: 'revert',
        Icon: Unlink,
        label: intl.formatMessage({ defaultMessage: 'Unlink', id: 'Transaction.Unlink' }),
        disabled: isUpdatingRow,
        onClick: () => {
          showModal(
            UnlinkTransactionImportRowDialog,
            {
              row,
              onConfirm: handleRevert,
            },
            'unlink-transaction-import-row-modal',
          );
        },
      });
      return actions;
    } else if (row.status !== TransactionsImportRowStatus.IGNORED) {
      if (row.amount.valueInCents! > 0) {
        actions.primary.push({
          key: 'match',
          Icon: Merge,
          label: intl.formatMessage({ defaultMessage: 'Match', id: 'Qr9R5O' }),
          disabled: isUpdatingRow,
          onClick: () =>
            showModal(
              MatchCreditDialog,
              {
                host: host!,
                row,
                transactionsImport,
                onCloseFocusRef,
                accounts: assignedAccounts,
                onAddFundsClick: () => {
                  hideModal('match-contribution-modal');
                  showAddFundsModal();
                },
              },
              'match-contribution-modal',
            ),
        });
        actions.primary.push({
          key: 'add-funds',
          Icon: Banknote,
          label: intl.formatMessage({ defaultMessage: 'Add funds', id: 'sx0aSl' }),
          disabled: isUpdatingRow,
          onClick: showAddFundsModal,
        });
      } else if (row.amount.valueInCents! < 0) {
        actions.primary.push({
          key: 'match',
          Icon: Merge,
          label: intl.formatMessage({ defaultMessage: 'Match', id: 'Qr9R5O' }),
          disabled: isUpdatingRow,
          onClick: () => {
            showModal(
              MatchDebitDialog,
              { host: host!, row, transactionsImport, onCloseFocusRef, accounts: assignedAccounts },
              'host-match-expense-modal',
            );
          },
        });
        actions.primary.push({
          key: 'create-expense',
          Icon: Receipt,
          label: intl.formatMessage({ defaultMessage: 'Create expense', id: 'YUK+rq' }),
          disabled: isUpdatingRow,
          onClick: () => {
            showModal(
              HostCreateExpenseModal,
              {
                host: host!,
                onCloseFocusRef,
                transactionsImport,
                transactionsImportRow: row,
                account: assignedAccounts,
              },
              'host-create-expense-modal',
            );
          },
        });
      }
    }

    if (row.status !== TransactionsImportRowStatus.IGNORED && row.status !== TransactionsImportRowStatus.ON_HOLD) {
      actions.primary.push({
        key: 'on-hold',
        Icon: PauseCircle,
        onClick: () => setRowsStatus([row.id], TransactionsImportRowStatus.ON_HOLD),
        disabled: isUpdatingRow,
        isLoading: isUpdatingRow,
        label: intl.formatMessage({ defaultMessage: 'Put on Hold', id: '+pCc8I' }),
      });
    } else {
      actions.primary.push({
        key: 'restore',
        Icon: ArchiveRestore,
        onClick: () => setRowsStatus([row.id], TransactionsImportRowStatus.PENDING),
        disabled: isUpdatingRow,
        isLoading: isUpdatingRow,
        label: intl.formatMessage({ defaultMessage: 'Restore', id: 'zz6ObK' }),
      });
    }

    if (row.status !== TransactionsImportRowStatus.IGNORED) {
      actions.primary.push({
        key: 'ignore',
        Icon: SquareSlashIcon,
        onClick: () => setRowsStatus([row.id], TransactionsImportRowStatus.IGNORED),
        disabled: isUpdatingRow,
        isLoading: isUpdatingRow,
        label: intl.formatMessage({ defaultMessage: 'No action', id: 'zue9QR' }),
      });
    }

    return actions;
  };

  return { getActions, setRowsStatus };
};
