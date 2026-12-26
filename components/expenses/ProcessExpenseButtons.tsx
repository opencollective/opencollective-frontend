// @deprecated: Use `useGetExpenseActions` instead
import React from 'react';
import { useLazyQuery, useMutation } from '@apollo/client';
import { InfoCircle } from '@styled-icons/boxicons-regular/InfoCircle';
import { Ban as UnapproveIcon } from '@styled-icons/fa-solid/Ban';
import { Check as ApproveIcon } from '@styled-icons/fa-solid/Check';
import { Times as RejectIcon } from '@styled-icons/fa-solid/Times';
import { isNil, pick } from 'lodash-es';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { defineMessages, FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';

import PERMISSION_CODES, { ReasonMessage } from '../../lib/constants/permissions';
import { i18nGraphqlException } from '../../lib/errors';
import { gql } from '../../lib/graphql/helpers';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import { collectiveAdminsMustConfirmAccountingCategory } from './lib/accounting-categories';
import type { ExpenseProcessAction, ProcessExpensePaymentParams } from '@/lib/graphql/types/v2/graphql';
import { ExpenseStatus } from '@/lib/graphql/types/v2/graphql';

import { ALL_SECTIONS } from '../dashboard/constants';
import {
  getExpensePipelineOverviewRefetchQueries,
  shouldRefetchExpensePipeline,
} from '../dashboard/sections/expenses/ExpensePipelineOverview';
import {
  getScheduledExpensesQueryVariables,
  scheduledExpensesQuery,
} from '../dashboard/sections/expenses/ScheduledExpensesBanner';
import Link from '../Link';
import StyledTooltip from '../StyledTooltip';
import { Button } from '../ui/Button';
import { useToast } from '../ui/useToast';

import { expensePageExpenseFieldsFragment } from './graphql/fragments';
import ApproveExpenseModal from './ApproveExpenseModal';
import ConfirmProcessExpenseModal, { type ConfirmProcessExpenseModalType } from './ConfirmProcessExpenseModal';
import DeleteExpenseButton from './DeleteExpenseButton';
import MarkExpenseAsUnpaidButton from './MarkExpenseAsUnpaidButton';
import PayExpenseButton from './PayExpenseButton';
import { SecurityChecksButton } from './SecurityChecksModal';

const processExpenseButtonsMutation = gql`
  mutation ProcessExpenseButtons(
    $id: String
    $legacyId: Int
    $action: ExpenseProcessAction!
    $paymentParams: ProcessExpensePaymentParams
  ) {
    processExpense(expense: { id: $id, legacyId: $legacyId }, action: $action, paymentParams: $paymentParams) {
      id
      ...ExpensePageExpenseFields
    }
  }

  ${expensePageExpenseFieldsFragment}
`;

export const ButtonLabel = styled.span({ marginLeft: 6 });

type ProcessPermissions = {
  approve?: { allowed?: boolean; reason?: string | null; reasonDetails?: Record<string, string | number> };
  canApprove?: boolean;
  canUnapprove?: boolean;
  canReject?: boolean;
  canPay?: boolean;
  canMarkAsPaid?: boolean;
  canMarkAsUnpaid?: boolean;
  canMarkAsSpam?: boolean;
  canDelete?: boolean;
  canUnschedulePayment?: boolean;
};

/**
 * A small helper to know if expense process buttons should be displayed
 */
export const hasProcessButtons = (permissions: ProcessPermissions) => {
  if (!permissions) {
    return false;
  }

  return (
    permissions.canApprove ||
    permissions.canUnapprove ||
    permissions.canReject ||
    permissions.canPay ||
    permissions.canMarkAsPaid ||
    permissions.canMarkAsUnpaid ||
    permissions.canMarkAsSpam ||
    permissions.canDelete ||
    permissions.canUnschedulePayment
  );
};

const messages = defineMessages({
  markAsSpamWarning: {
    id: 'Expense.MarkAsSpamWarning',
    defaultMessage: 'This will prevent the submitter account to post new expenses.',
  },
});

const getErrorContent = (intl: IntlShape, error: Error, host: { slug?: string }) => {
  // TODO: The proper way to check for error types is with error.type, not the message
  const message = error?.message;
  if (message) {
    if (message.startsWith('Insufficient Paypal balance')) {
      return {
        title: intl.formatMessage({ defaultMessage: 'Insufficient Paypal balance', id: 'BmZrOu' }),
        message: (
          <React.Fragment>
            <Link href={`/dashboard/${host.slug}/${ALL_SECTIONS.PAY_DISBURSEMENTS}`}>
              <FormattedMessage
                id="PayExpenseModal.RefillBalanceError"
                defaultMessage="Refill your balance from the Host dashboard"
              />
            </Link>
          </React.Fragment>
        ),
      };
    }
  }

  return { message: i18nGraphqlException(intl, error) };
};

/** The enum's values, as the buttons pass them */
type ProcessAction = `${ExpenseProcessAction}`;

type PermissionButtonProps = React.ComponentProps<typeof Button> & {
  icon: React.ReactNode;
  label: React.ReactNode;
  permission: NonNullable<ProcessPermissions['approve']>;
  buttonStyle?: string;
};

const PermissionButton = ({ icon, label, permission, ...props }: PermissionButtonProps) => {
  const intl = useIntl();
  let button = (
    <Button {...props} disabled={!permission.allowed}>
      {permission.reason ? <InfoCircle size={14} /> : icon}
      {label}
    </Button>
  );
  // `descriptor` is only used when there is a reason, which is also when it is looked up
  // Widened so that react-intl doesn't expect the values of one specific message
  const descriptor: MessageDescriptor | undefined = permission.reason ? ReasonMessage[permission.reason] : undefined;
  const message = permission.reason && intl.formatMessage(descriptor!, permission.reasonDetails);
  if (message) {
    button = <StyledTooltip content={message}>{button}</StyledTooltip>;
  }

  return button;
};

type ApproveModalProps = React.ComponentProps<typeof ApproveExpenseModal>;

/** The fields read here and by the buttons and modals rendered below */
type ProcessedExpense = ApproveModalProps['expense'] &
  React.ComponentProps<typeof MarkExpenseAsUnpaidButton>['expense'] &
  React.ComponentProps<typeof ConfirmProcessExpenseModal>['expense'] &
  React.ComponentProps<typeof PayExpenseButton>['expense'] & {
    createdByAccount?: { legacyId?: number | null } | null;
    securityChecks?: React.ComponentProps<typeof SecurityChecksButton>['expense']['securityChecks'];
  };

type ProcessExpenseButtonsProps = {
  expense: ProcessedExpense;
  collective: ApproveModalProps['account'] &
    Parameters<typeof collectiveAdminsMustConfirmAccountingCategory>[0] &
    React.ComponentProps<typeof PayExpenseButton>['collective'];
  host: ApproveModalProps['host'] &
    React.ComponentProps<typeof PayExpenseButton>['host'] &
    Parameters<typeof collectiveAdminsMustConfirmAccountingCategory>[1] &
    Parameters<typeof getExpensePipelineOverviewRefetchQueries>[0] & { slug?: string };
  permissions: ProcessPermissions;
  buttonProps?: Record<string, unknown>;
  onSuccess?: (action: ProcessAction | ConfirmProcessExpenseModalType) => void;
  enableKeyboardShortcuts?: boolean;
  onModalToggle?: (isOpen: boolean) => void;
  onDelete?: (expense: ProcessedExpense) => void;
  isMoreActions?: boolean;
  displaySecurityChecks?: boolean;
  isViewingExpenseInHostContext?: boolean;
  disabled?: boolean;
};

/**
 * All the buttons to process an expense, displayed in a React.Fragment to let the parent
 * in charge of the layout.
 */
const ProcessExpenseButtons = ({
  expense,
  collective,
  host,
  permissions,
  buttonProps = DEFAULT_PROCESS_EXPENSE_BTN_PROPS as Record<string, unknown>,
  onSuccess = undefined,
  enableKeyboardShortcuts = false,
  onModalToggle = undefined,
  onDelete = undefined,
  isMoreActions = undefined,
  displaySecurityChecks = true,
  isViewingExpenseInHostContext = false,
  disabled = undefined,
}: ProcessExpenseButtonsProps) => {
  const [confirmProcessExpenseAction, setConfirmProcessExpenseAction] =
    React.useState<ConfirmProcessExpenseModalType | null>(null);
  const [showApproveExpenseModal, setShowApproveExpenseModal] = React.useState(false);
  const [selectedAction, setSelectedAction] = React.useState<ProcessAction | null>(null);
  const [processExpense, { loading, error }] = useMutation(processExpenseButtonsMutation);
  const intl = useIntl();
  const { toast } = useToast();
  const { LoggedInUser } = useLoggedInUser();

  const [getExpenseStatus] = useLazyQuery(
    gql`
      query ProcessExpenseButtonsExpenseStatus($expense: ExpenseReferenceInput!) {
        expense(expense: $expense) {
          id
          legacyId
          status
          ...ExpensePageExpenseFields
        }
      }

      ${expensePageExpenseFieldsFragment}
    `,
    {},
  );

  const waitExpenseStatus = React.useCallback(async () => {
    let maxAttempts = 10;
    while (true) {
      if (maxAttempts-- <= 0) {
        return;
      }

      await new Promise(resolve => setTimeout(resolve, 3000));

      const result = await getExpenseStatus({
        variables: {
          expense: pick(expense, ['id', 'legacyId']),
        },
      });

      if (result.error) {
        continue;
      }

      const updatedExpense = result.data.expense;

      if (updatedExpense.status === ExpenseStatus.PAID || updatedExpense.status === ExpenseStatus.PROCESSING) {
        return;
      }
    }
  }, [getExpenseStatus, expense]);

  React.useEffect(() => {
    onModalToggle?.(!!confirmProcessExpenseAction);
    return () => onModalToggle?.(false);
  }, [confirmProcessExpenseAction, onModalToggle]);

  const triggerAction = async (action: ProcessAction, paymentParams?: ProcessExpensePaymentParams) => {
    // Prevent submitting the action if another one is being submitted at the same time
    if (loading) {
      return;
    }

    setSelectedAction(action);

    try {
      const variables = { id: expense.id, legacyId: expense.legacyId, action, paymentParams };
      const refetchQueries = [];
      if (action === 'SCHEDULE_FOR_PAYMENT' || action === 'UNSCHEDULE_PAYMENT') {
        refetchQueries.push({
          query: scheduledExpensesQuery,

          variables: getScheduledExpensesQueryVariables(host.slug),
        });
      }
      if (shouldRefetchExpensePipeline(action)) {
        refetchQueries.push(...getExpensePipelineOverviewRefetchQueries(host));
      }

      await processExpense({ variables, refetchQueries });

      if (action === 'MARK_AS_PAID_WITH_STRIPE') {
        await waitExpenseStatus();
      }
    } catch (e) {
      toast({ variant: 'error', ...getErrorContent(intl, e as Error /* Apollo mutations reject with errors */, host) });
      return false;
    }

    // Notify the parent after the mutation has resolved, and outside the try/catch:
    // - calling it from the mutation `update` callback would trigger refetches while the
    //   mutation result is still being written to the cache, preventing the updated expense
    //   (e.g. its new status) from being broadcast to the list before the refetch completes;
    // - calling it inside the try/catch would surface consumer errors (e.g. refetch logic)
    //   as misleading "processing failed" toasts.
    onSuccess?.(action);

    return true;
  };

  const getButtonProps = (action?: ProcessAction) => {
    const isSelectedAction = selectedAction === action;
    return {
      ...buttonProps,
      disabled: disabled || (loading && !isSelectedAction),
      loading: loading && isSelectedAction,
    };
  };

  const hasSubmitter = !isNil(expense.createdByAccount?.legacyId);
  // Fail closed: without the `approve` permission, the approve button is not displayed
  const approvePermission = permissions.approve;
  return (
    <React.Fragment>
      {!isViewingExpenseInHostContext &&
        approvePermission &&
        (approvePermission.allowed || approvePermission.reason === PERMISSION_CODES.AUTHOR_CANNOT_APPROVE) && (
          <PermissionButton
            {...getButtonProps('APPROVE')}
            onClick={() => {
              if (collectiveAdminsMustConfirmAccountingCategory(collective, host)) {
                setShowApproveExpenseModal(true);
              } else {
                triggerAction('APPROVE');
              }
            }}
            buttonStyle="secondary"
            data-cy="approve-button"
            icon={<ApproveIcon size={12} />}
            permission={approvePermission}
            label={
              <ButtonLabel>
                <FormattedMessage id="actions.approve" defaultMessage="Approve" />
              </ButtonLabel>
            }
          />
        )}
      {(permissions.canPay || permissions.canMarkAsPaid) && (
        <PayExpenseButton
          {...getButtonProps('PAY')}
          // The pay modal only submits the actions and the payment params of the expense process mutation
          onSubmit={(action, paymentParams) =>
            triggerAction(action as ProcessAction, paymentParams as ProcessExpensePaymentParams)
          }
          expense={expense}
          collective={collective}
          host={host}
          error={error}
          enableKeyboardShortcuts={enableKeyboardShortcuts}
          canPayWithAutomaticPayment={permissions.canPay}
        />
      )}
      {permissions.canReject && !isViewingExpenseInHostContext && (
        <Button
          {...getButtonProps('REJECT')}
          onClick={() => setConfirmProcessExpenseAction('REJECT')}
          variant="outlineDestructive"
          data-cy="reject-button"
        >
          <RejectIcon size={14} />
          <ButtonLabel>
            <FormattedMessage id="actions.reject" defaultMessage="Reject" />
          </ButtonLabel>
        </Button>
      )}
      {permissions.canMarkAsSpam && !isMoreActions && (
        <Button
          {...getButtonProps('MARK_AS_SPAM')}
          // Fail closed: the submitter is unknown, so we can't tell if the user is marking their own expense
          disabled={getButtonProps('MARK_AS_SPAM').disabled || !hasSubmitter}
          variant="outlineDestructive"
          data-cy="spam-button"
          onClick={() => {
            const isSubmitter = expense.createdByAccount?.legacyId === LoggedInUser?.CollectiveId;

            if (isSubmitter) {
              toast({
                variant: 'error',
                message: intl.formatMessage({
                  id: 'expense.spam.notAllowed',
                  defaultMessage: "You can't mark your own expenses as spam",
                }),
              });

              return;
            }

            if (confirm(intl.formatMessage(messages.markAsSpamWarning))) {
              triggerAction('MARK_AS_SPAM');
            }
          }}
        >
          <RejectIcon size={14} />
          <ButtonLabel>
            <FormattedMessage id="actions.spam" defaultMessage="Mark as Spam" />
          </ButtonLabel>
        </Button>
      )}

      {permissions.canUnapprove && !isViewingExpenseInHostContext && (
        <Button
          {...getButtonProps('UNAPPROVE')}
          onClick={() => setConfirmProcessExpenseAction('UNAPPROVE')}
          variant="outlineDestructive"
          data-cy="unapprove-button"
        >
          <UnapproveIcon size={12} />
          <ButtonLabel>
            <FormattedMessage id="expense.unapprove.btn" defaultMessage="Unapprove" />
          </ButtonLabel>
        </Button>
      )}

      {permissions.canUnapprove && isViewingExpenseInHostContext && (
        <Button
          {...getButtonProps('UNAPPROVE')}
          onClick={() => setConfirmProcessExpenseAction('REQUEST_RE_APPROVAL')}
          variant="outlineDestructive"
          data-cy="request-re-approval-button"
          className="text-nowrap"
        >
          <UnapproveIcon size={12} />
          <ButtonLabel>
            <FormattedMessage id="expense.requestReApproval.btn" defaultMessage="Request re-approval" />
          </ButtonLabel>
        </Button>
      )}
      {permissions.canUnschedulePayment && (
        <Button
          {...getButtonProps('UNSCHEDULE_PAYMENT')}
          onClick={() => triggerAction('UNSCHEDULE_PAYMENT')}
          variant="outlineDestructive"
          data-cy="unapprove-button"
        >
          <UnapproveIcon size={12} />
          <ButtonLabel>
            <FormattedMessage id="expense.unschedulePayment.btn" defaultMessage="Unschedule Payment" />
          </ButtonLabel>
        </Button>
      )}
      {permissions.canMarkAsUnpaid && (
        <MarkExpenseAsUnpaidButton
          data-cy="mark-as-unpaid-button"
          expense={expense}
          {...getButtonProps('MARK_AS_UNPAID')}
        />
      )}
      {permissions.canDelete && !isMoreActions && (
        <DeleteExpenseButton
          buttonProps={getButtonProps()}
          expense={expense}
          onModalToggle={onModalToggle}
          onDelete={onDelete}
        />
      )}
      {displaySecurityChecks && (expense?.securityChecks?.length ?? 0) > 0 && (
        <SecurityChecksButton
          {...buttonProps}
          minWidth={0}
          expense={expense}
          enableKeyboardShortcuts={enableKeyboardShortcuts}
        />
      )}

      {confirmProcessExpenseAction && (
        <ConfirmProcessExpenseModal
          type={confirmProcessExpenseAction}
          open={!!confirmProcessExpenseAction}
          setOpen={open => {
            if (!open) {
              setConfirmProcessExpenseAction(null);
              onModalToggle?.(false);
            }
          }}
          expense={expense}
          onSuccess={action => onSuccess?.(action)}
        />
      )}
      {showApproveExpenseModal && (
        <ApproveExpenseModal
          expense={expense}
          host={host}
          account={collective}
          onConfirm={async () => {
            await triggerAction('APPROVE');
          }}
          onClose={() => {
            setShowApproveExpenseModal(false);
            onModalToggle?.(false);
          }}
        />
      )}
    </React.Fragment>
  );
};

export const DEFAULT_PROCESS_EXPENSE_BTN_PROPS = {
  buttonSize: 'small',
  minWidth: 130,
};

export default ProcessExpenseButtons;
