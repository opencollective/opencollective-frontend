import React from 'react';
import { CheckCircle as CheckIcon } from '@styled-icons/boxicons-regular/CheckCircle';
import { Ban as RejectedIcon } from '@styled-icons/fa-solid/Ban';
import { Cogs as CogsIcon } from '@styled-icons/fa-solid/Cogs';
import { AlertOctagon as ErrorIcon } from '@styled-icons/feather/AlertOctagon';
import { Edit as EditIcon } from '@styled-icons/feather/Edit';
import { FileText as InvitedIcon } from '@styled-icons/feather/FileText';
import { Pause as PauseIcon } from '@styled-icons/feather/Pause';
import { Play as PlayIcon } from '@styled-icons/feather/Play';
import { Plus as PlusIcon } from '@styled-icons/feather/Plus';
import { UserCheck as ApprovedIcon } from '@styled-icons/feather/UserCheck';
import { UserMinus as UnapprovedIcon } from '@styled-icons/feather/UserMinus';
import { SyncAlt as MoveIcon } from '@styled-icons/material/SyncAlt';
import { Update as UpdateIcon } from '@styled-icons/material/Update';
import { AlertCircleIcon, AlertOctagonIcon, InfoIcon, Lock as LockIcon } from 'lucide-react';
import type { MessageDescriptor } from 'react-intl';
import { defineMessage, FormattedMessage, useIntl } from 'react-intl';
import type { DefaultTheme } from 'styled-components';

import { renderDetailsString } from '../../lib/transactions';
import { type Activity, ExpenseStatus } from '@/lib/graphql/types/v2/graphql';

import type { ExpensePageExpense } from '../expenses/types/ExpensePage';

import {
  getExpenseUpdatedIcon,
  getExpenseUpdatedMessage,
  isSystemExpenseUpdate,
  renderExpenseUpdatedActivityDetails,
} from './ExpenseUpdatedActivity';

/** The `data` of an activity, a JSON object whose content depends on the activity type */
type ActivityData = Activity['data'];

/** The transaction of an activity, as the expense page query selects it */
export type ActivityTransaction = NonNullable<NonNullable<ExpensePageExpense['activities']>[number]>['transaction'];

type ExpenseTransactionRendererProps = {
  activity?: { transaction?: ActivityTransaction | null };
};

type ActivityInfo = {
  type: 'info' | 'success' | 'error' | 'warning';
  icon: React.ComponentType<{ size?: number | string; color?: string }>;
  message: MessageDescriptor;
  // Declared as methods so that callbacks can narrow the type of `data`
  getMessage?(data: ActivityData): MessageDescriptor | null;
  getIcon?(data: ActivityData): React.ComponentType<{ size?: number | string; color?: string }> | null;
  renderDetails?(data: ActivityData): React.ReactNode;
  DataRenderer?: React.ComponentType<ExpenseTransactionRendererProps>;
};

/**
 * Defines activities display metadata.
 */
export const ACTIVITIES_INFO: Record<string, ActivityInfo> = {
  COLLECTIVE_EXPENSE_CREATED: {
    type: 'info',
    icon: PlusIcon,
    message: defineMessage({
      id: 'Expense.Activity.Created',
      defaultMessage: 'Expense created',
    }),
  },
  COLLECTIVE_EXPENSE_APPROVED: {
    type: 'info',
    icon: ApprovedIcon,
    message: defineMessage({
      id: 'Expense.Activity.Approved',
      defaultMessage: 'Expense approved',
    }),
  },
  COLLECTIVE_EXPENSE_MOVED: {
    type: 'info',
    icon: MoveIcon,
    message: defineMessage({
      defaultMessage: 'Expense moved from {movedFromCollective}',
      id: '6EnwoZ',
    }),
  },
  COLLECTIVE_EXPENSE_UNAPPROVED: {
    type: 'warning',
    icon: UnapprovedIcon,
    message: defineMessage({
      id: 'Expense.Activity.Unapproved',
      defaultMessage: 'Expense unapproved',
    }),
  },
  COLLECTIVE_EXPENSE_RE_APPROVAL_REQUESTED: {
    type: 'warning',
    icon: UnapprovedIcon,
    message: defineMessage({
      id: 'Expense.Activity.ReApprovalRequested',
      defaultMessage: 'Re-approval requested',
    }),
  },
  COLLECTIVE_EXPENSE_UPDATED: {
    type: 'info',
    icon: EditIcon,
    message: defineMessage({
      id: 'Expense.Activity.Updated',
      defaultMessage: 'Expense updated',
    }),
    getMessage: getExpenseUpdatedMessage,
    getIcon: getExpenseUpdatedIcon,
    renderDetails: (data: ActivityData) => {
      const { previousData, expense } = data || {};
      if (isSystemExpenseUpdate(data)) {
        // Tax form and payout method changes don't modify the expense itself
        return renderExpenseUpdatedActivityDetails(data);
      } else if (previousData?.status !== ExpenseStatus.PENDING && expense?.status === ExpenseStatus.PENDING) {
        return (
          <FormattedMessage
            defaultMessage="The expense has been modified and re-submitted for approval by the collective."
            id="JORJ1B"
          />
        );
      }

      return null;
    },
  },
  COLLECTIVE_EXPENSE_MARKED_AS_UNPAID: {
    type: 'info',
    icon: UpdateIcon,
    message: defineMessage({
      id: 'Expense.Activity.MarkedAsUnpaid',
      defaultMessage: 'Expense marked as unpaid',
    }),
  },
  COLLECTIVE_EXPENSE_REJECTED: {
    type: 'error',
    icon: RejectedIcon,
    message: defineMessage({
      id: 'Expense.Activity.Rejected',
      defaultMessage: 'Expense rejected',
    }),
  },
  COLLECTIVE_EXPENSE_INVITE_DRAFTED: {
    type: 'info',
    icon: InvitedIcon,
    message: defineMessage({
      id: 'Expense.Activity.Invite.Drafted',
      defaultMessage: 'Expense invited',
    }),
  },
  COLLECTIVE_EXPENSE_PAID: {
    type: 'success',
    icon: CheckIcon,
    message: defineMessage({
      id: 'Expense.Activity.Paid',
      defaultMessage: 'Expense paid',
    }),
    DataRenderer: ExpenseTransactionRenderer,
  },
  COLLECTIVE_EXPENSE_PROCESSING: {
    type: 'info',
    icon: CogsIcon,
    message: defineMessage({
      id: 'Expense.Activity.Processing',
      defaultMessage: 'Expense processing',
    }),
    renderDetails: ({
      estimatedDelivery,
      reference,
      payoutResponse,
    }: {
      estimatedDelivery?: string;
      reference?: string;
      payoutResponse?: { payout_batch_id?: string };
    }) => {
      const batchId = payoutResponse?.payout_batch_id;
      if (!estimatedDelivery && !reference && !batchId) {
        return null;
      }
      return (
        <React.Fragment>
          {estimatedDelivery && reference && (
            <p>
              <FormattedMessage
                defaultMessage="Estimated delivery: {estimatedDelivery, date, medium} {estimatedDelivery, time, short}. Reference: {reference}."
                id="xqDu0y"
                values={{ estimatedDelivery: new Date(estimatedDelivery), reference }}
              />
            </p>
          )}
          {batchId && (
            <p>
              <FormattedMessage
                defaultMessage="PayPal payout batch ID: {batchId}"
                id="Expense.Activity.PaypalBatchId"
                values={{ batchId }}
              />
            </p>
          )}
        </React.Fragment>
      );
    },
  },
  COLLECTIVE_EXPENSE_SCHEDULED_FOR_PAYMENT: {
    type: 'info',
    icon: CogsIcon,
    message: defineMessage({
      id: 'Expense.Activity.ScheduledForPayment',
      defaultMessage: 'Expense scheduled for payment',
    }),
  },
  COLLECTIVE_EXPENSE_ERROR: {
    type: 'error',
    icon: ErrorIcon,
    message: defineMessage({
      id: 'Expense.Activity.Error',
      defaultMessage: 'Expense error',
    }),
    renderDetails: ({ error }: { error?: { name?: string; message?: string; details?: { issue: string }[] } }) => {
      // `error` holds the API-sanitized summary (see `sanitizeActivityData`); newer rows written by
      // provider webhooks may only carry an error name.
      const message = error?.message || error?.name || (
        <FormattedMessage defaultMessage="An unknown error occurred" id="Error.Unknown" />
      );
      let details = null;
      if (error?.details && Array.isArray(error.details)) {
        details = (
          <ul>
            {error.details.map((detail, idx) => (
              // eslint-disable-next-line react/no-array-index-key
              <li key={idx}>{detail.issue}</li>
            ))}
          </ul>
        );
      }
      return (
        <React.Fragment>
          <p>{message}</p>
          {details}
        </React.Fragment>
      );
    },
  },
  COLLECTIVE_EXPENSE_PAYMENT_ERROR: {
    type: 'error',
    icon: ErrorIcon,
    message: defineMessage({
      id: 'Expense.Activity.PaymentError',
      defaultMessage: 'Expense payment error',
    }),
    renderDetails: ({ error }: { error?: { message?: string } } = {}) => (
      <div className="mt-1 flex flex-col gap-2 text-sm">
        {error?.message && <p>{error.message}</p>}
        <div className="flex items-center gap-1 text-xs text-muted-foreground">
          <LockIcon size={12} />
          <FormattedMessage
            defaultMessage="Only visible to host admins"
            id="Expense.Activity.PaymentError.PrivateNotice"
          />
        </div>
      </div>
    ),
  },
  COLLECTIVE_EXPENSE_MARKED_AS_SPAM: {
    type: 'error',
    icon: RejectedIcon,
    message: defineMessage({
      id: 'Expense.Activity.MarkedAsSpam',
      defaultMessage: 'Expense marked as spam',
    }),
  },
  COLLECTIVE_EXPENSE_MARKED_AS_INCOMPLETE: {
    type: 'warning',
    icon: UnapprovedIcon,
    message: defineMessage({
      id: 'Expense.Activity.MarkedAsIncomplete',
      defaultMessage: 'Expense marked as incomplete',
    }),
  },
  COLLECTIVE_EXPENSE_PUT_ON_HOLD: {
    type: 'error',
    icon: PauseIcon,
    message: defineMessage({
      id: 'Expense.Activity.PutOnHold',
      defaultMessage: 'Expense was put on hold',
    }),
  },
  COLLECTIVE_EXPENSE_RELEASED_FROM_HOLD: {
    type: 'info',
    icon: PlayIcon,
    message: defineMessage({
      id: 'Expense.Activity.ReleasedFromHold',
      defaultMessage: 'Expense was released from hold',
    }),
  },
  COLLECTIVE_EXPENSE_INVITE_DECLINED: {
    type: 'error',
    icon: RejectedIcon,
    message: defineMessage({
      id: 'Expense.Activity.Invite.Declined',
      defaultMessage: 'Expense invite declined',
    }),
  },
  COLLECTIVE_EXPENSE_KYC_REQUESTED: {
    type: 'info',
    icon: InfoIcon,
    message: defineMessage({
      id: 'Expense.Activity.KYCRequested',
      defaultMessage: 'Payee KYC requested',
    }),
  },
  COLLECTIVE_EXPENSE_KYC_VERIFIED: {
    type: 'success',
    icon: CheckIcon,
    message: defineMessage({
      id: 'Expense.Activity.KYCVerified',
      defaultMessage: 'Payee KYC verified',
    }),
  },
  COLLECTIVE_EXPENSE_KYC_REVOKED: {
    type: 'warning',
    icon: AlertOctagonIcon,
    message: defineMessage({
      id: 'Expense.Activity.KYCRevoked',
      defaultMessage: 'Payee KYC revoked',
    }),
  },
  COLLECTIVE_EXPENSE_KYC_PAYOUT_METHOD_CHANGED: {
    type: 'warning',
    icon: AlertCircleIcon,
    message: defineMessage({
      id: 'Expense.Activity.KYCPayoutMethodChanged',
      defaultMessage: 'Payee KYC payout method changed',
    }),
  },
};

export const getActivityColors = (activityType: string | undefined, theme: DefaultTheme) => {
  switch (activityType ? ACTIVITIES_INFO[activityType]?.type : undefined) {
    case 'info':
      return { text: theme.colors.blue[500], border: theme.colors.blue[500] };
    case 'success':
      return { text: theme.colors.green[500], border: theme.colors.green[500] };
    case 'error':
      return { text: theme.colors.red[500], border: theme.colors.red[500] };
    default:
      return { text: theme.colors.black[700], border: theme.colors.black[400] };
  }
};

export const getActivityIcon = (activity: Partial<Pick<Activity, 'type' | 'data'>>, theme: DefaultTheme, size = 18) => {
  const activityInfo = activity.type ? ACTIVITIES_INFO[activity.type] : undefined;
  const IconComponent = activityInfo?.getIcon?.(activity.data) || activityInfo?.icon || UpdateIcon;
  const colors = getActivityColors(activity.type, theme);
  return <IconComponent size={size} color={colors.border} />;
};

/** The title of the activity, which can depend on its data (e.g. tax form or payout method changes) */
export const getActivityMessage = (
  activity: Partial<Pick<Activity, 'type' | 'data'>> | undefined,
): MessageDescriptor | undefined => {
  const activityInfo = activity?.type ? ACTIVITIES_INFO[activity.type] : undefined;
  return activityInfo?.getMessage?.(activity!.data) || activityInfo?.message;
};

export const isSupportedActivity = (activity: Partial<Pick<Activity, 'type'>>) => {
  return Object.prototype.hasOwnProperty.call(ACTIVITIES_INFO, activity.type!);
};

function ExpenseTransactionRenderer({ activity }: ExpenseTransactionRendererProps) {
  const intl = useIntl();
  if (!activity?.transaction) {
    return null;
  }

  return (
    <div className="mt-1 flex flex-col gap-1 text-xs">
      {renderDetailsString({
        // The activities queries select the fields of the transaction that are needed to render the details
        ...(activity.transaction as Omit<Parameters<typeof renderDetailsString>[0], 'intl' | 'isCredit'>),
        isCredit: activity.transaction.type === 'CREDIT',
        intl,
      })}
    </div>
  );
}
