// @deprecated: Use `useGetExpenseActions` instead

import React from 'react';
import { Check } from '@styled-icons/feather/Check';
import { ChevronDown } from '@styled-icons/feather/ChevronDown/ChevronDown';
import { Download as IconDownload } from '@styled-icons/feather/Download';
import { Flag as FlagIcon } from '@styled-icons/feather/Flag';
import { Link as IconLink } from '@styled-icons/feather/Link';
import { MinusCircle } from '@styled-icons/feather/MinusCircle';
import { Pause as PauseIcon } from '@styled-icons/feather/Pause';
import { Play as PlayIcon } from '@styled-icons/feather/Play';
import { Trash2 as IconTrash } from '@styled-icons/feather/Trash2';
import { get } from 'lodash-es';
import { ArrowRightLeft, Copy, FileText } from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';
import { styled } from 'styled-components';
import { margin } from 'styled-system';

import expenseTypes from '../../lib/constants/expenseTypes';
import useProcessExpense from '../../lib/expenses/useProcessExpense';
import type { ExpensePermissions, LegalDocument } from '../../lib/graphql/types/v2/graphql';
import { ExpenseStatus, ExpenseType } from '../../lib/graphql/types/v2/graphql';
import useClipboard from '../../lib/hooks/useClipboard';
import useKeyboardKey, { H, I } from '../../lib/hooks/useKeyboardKey';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import type LoggedInUser from '../../lib/LoggedInUser';
import { getCollectivePageRoute, getDashboardRoute, getPermalinkUrl } from '../../lib/url-helpers';

import { DashboardContext } from '../dashboard/DashboardContext';
import { FullscreenFlowLoadingPlaceholder } from '../FullscreenFlowLoadingPlaceholder';
import { DownloadLegalDocument } from '../legal-documents/DownloadLegalDocument';
import PopupMenu from '../PopupMenu';
import StyledButton from '../StyledButton';
import { useToast } from '../ui/useToast';

import ConfirmProcessExpenseModal, { type ConfirmProcessExpenseModalType } from './ConfirmProcessExpenseModal';
import ExpenseConfirmDeletion from './ExpenseConfirmDeletionModal';
import ExpenseInvoiceDownloadHelper from './ExpenseInvoiceDownloadHelper';

// Lazy load the submit expense flow
const SubmitExpenseFlow = React.lazy(() =>
  import('../submit-expense/SubmitExpenseFlow').then(module => ({ default: module.SubmitExpenseFlow })),
);

const Action = styled.button<{ buttonStyle?: string; loading?: boolean }>`
  ${margin}
  padding: 16px;
  cursor: pointer;
  line-height: 16px;
  font-size: 14px;
  font-weight: 500;
  border: none;
  background: transparent;
  outline: none;
  text-align: inherit;
  text-transform: capitalize;

  color: ${props => props.theme.colors.black[900]};

  &:hover {
    color: ${props => props.theme.colors.black[700]};
  }

  &:focus {
    color: ${props => props.theme.colors.black[700]};
    text-decoration: underline;
  }

  &[disabled] {
    color: ${props => props.theme.colors.black[600]};
  }

  > svg {
    display: inline-block;
    margin-right: 14px;
  }
`;

type AdministeredAccount = Parameters<LoggedInUser['isAdminOfCollective']>[0];

type TransactionsExpense = {
  legacyId: number;
  host?: { id?: string; slug?: string } | null;
  account?: { slug?: string } | null;
};

const getTransactionsUrl = (
  dashboardAccount: { id?: string; slug?: string; isHost?: boolean },
  expense: TransactionsExpense,
) => {
  if (dashboardAccount?.isHost && expense?.host?.id === dashboardAccount.id) {
    return getDashboardRoute(expense.host, `host-transactions?expenseId=${expense.legacyId}`);
  } else if (dashboardAccount?.slug === expense?.account!.slug) {
    return getDashboardRoute(expense.account, `transactions?expenseId=${expense.legacyId}`);
  }
  return null;
};

type DuplicableExpense = {
  type?: `${ExpenseType}`;
  status?: `${ExpenseStatus}`;
  createdByAccount?: { legacyId?: number | null } | null;
  account?: AdministeredAccount;
  payee?: AdministeredAccount;
  host?: AdministeredAccount;
};

export const shouldShowDuplicateExpenseButton = (LoggedInUser: LoggedInUser | null, expense: DuplicableExpense) => {
  if (!LoggedInUser || !expense) {
    return false;
  }

  return (
    ([ExpenseType.INVOICE, ExpenseType.RECEIPT] as Array<string | undefined>).includes(expense.type) &&
    expense.status !== ExpenseStatus.DRAFT &&
    (LoggedInUser.CollectiveId === expense.createdByAccount?.legacyId ||
      LoggedInUser.isAdminOfCollective(expense.account) ||
      LoggedInUser.isAdminOfCollective(expense.payee) ||
      LoggedInUser.isAdminOfCollective(expense.host))
  );
};

/** The fields read here and by the modals rendered below */
type MoreActionsExpense = DuplicableExpense &
  TransactionsExpense &
  React.ComponentProps<typeof ConfirmProcessExpenseModal>['expense'] & {
    id: string;
    publicId: string;
    payee?: React.ComponentProps<typeof DownloadLegalDocument>['account'];
    permissions?: Partial<ExpensePermissions>;
  };

type ExpenseMoreActionsButtonProps = Omit<React.ComponentProps<typeof StyledButton>, 'onError'> & {
  expense: MoreActionsExpense;
  onError?: React.ComponentProps<typeof ExpenseInvoiceDownloadHelper>['onError'];
  isDisabled?: boolean;
  linkAction?: 'link' | 'copy';
  onModalToggle?: (isOpen: boolean) => void;
  onDelete?: React.ComponentProps<typeof ExpenseConfirmDeletion>['onDelete'];
  onExpenseUpdate?: () => void;
  isViewingExpenseInHostContext?: boolean;
  enableKeyboardShortcuts?: boolean;
  onCloneModalOpenChange?: (isOpen: boolean) => void;
  hasAttachedInvoiceFile?: boolean;
};

/**
 * Admin buttons for the expense, displayed in a React fragment to let parent
 * in control of the layout.
 */
const ExpenseMoreActionsButton = ({
  expense,
  onError = undefined,
  isDisabled = undefined,
  linkAction = 'copy',
  onModalToggle = undefined,
  onDelete,
  onExpenseUpdate = undefined,
  isViewingExpenseInHostContext = false,
  enableKeyboardShortcuts,
  onCloneModalOpenChange,
  ...props
}: ExpenseMoreActionsButtonProps) => {
  const [processModal, setProcessModal] = React.useState<ConfirmProcessExpenseModalType | null>();
  const [hasDeleteConfirm, setDeleteConfirm] = React.useState(false);
  const [isExpenseFlowOpen, setIsExpenseFlowOpen] = React.useState(false);
  const [duplicateExpenseId, setDuplicateExpenseId] = React.useState<number | null>(null);
  const { isCopied, copy } = useClipboard();
  const { account } = React.useContext(DashboardContext);
  const { toast } = useToast();
  const intl = useIntl();

  const router = useRouter();
  const permissions = expense?.permissions;

  const processExpense = useProcessExpense({
    expense,
  });

  useKeyboardKey({
    keyMatch: H,
    callback: e => {
      if (enableKeyboardShortcuts) {
        e.preventDefault();
        setProcessModal('HOLD');
      }
    },
  });
  useKeyboardKey({
    keyMatch: I,
    callback: e => {
      if (enableKeyboardShortcuts) {
        e.preventDefault();
        setProcessModal('MARK_AS_INCOMPLETE');
      }
    },
  });
  const { LoggedInUser } = useLoggedInUser();

  const showDeleteConfirmMoreActions = (isOpen: boolean) => {
    setDeleteConfirm(isOpen);
    onModalToggle?.(isOpen);
  };

  const viewTransactionsUrl = expense && getTransactionsUrl(account, expense);

  if (!permissions) {
    return null;
  }

  return (
    <React.Fragment>
      <PopupMenu
        placement="bottom-start"
        renderButton={({ onClick }) => (
          <StyledButton
            data-cy="more-actions"
            onClick={onClick}
            buttonSize="small"
            minWidth={140}
            flexGrow={1}
            {...props}
          >
            <FormattedMessage defaultMessage="More actions" id="S8/4ZI" />
            &nbsp;
            <ChevronDown size="20px" />
          </StyledButton>
        )}
      >
        {({ setOpen }) => (
          <div className="flex flex-col">
            {permissions.canMarkAsSpam && (
              <Action
                disabled={processExpense.loading || isDisabled}
                buttonStyle="dangerSecondary"
                data-cy="spam-button"
                onClick={async () => {
                  const isSubmitter = expense.createdByAccount!.legacyId === LoggedInUser?.CollectiveId;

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

                  setProcessModal('MARK_AS_SPAM');
                  setOpen(false);
                }}
              >
                <FlagIcon size={14} />
                <FormattedMessage id="actions.spam" defaultMessage="Mark as Spam" />
              </Action>
            )}
            {permissions.canApprove && isViewingExpenseInHostContext && (
              <Action
                loading={processExpense.loading && processExpense.currentAction === 'APPROVE'}
                disabled={processExpense.loading || isDisabled}
                onClick={async () => {
                  setOpen(false);
                  await processExpense.approve();
                }}
              >
                <Check size={12} />
                <FormattedMessage id="actions.approve" defaultMessage="Approve" />
              </Action>
            )}
            {permissions.canReject && isViewingExpenseInHostContext && (
              <Action
                loading={processExpense.loading && processExpense.currentAction === 'REJECT'}
                disabled={processExpense.loading || isDisabled}
                onClick={async () => {
                  setProcessModal('REJECT');
                  setOpen(false);
                }}
              >
                <MinusCircle size={12} />
                <FormattedMessage id="actions.reject" defaultMessage="Reject" />
              </Action>
            )}
            {permissions.canMarkAsIncomplete && (
              <Action
                disabled={processExpense.loading || isDisabled}
                onClick={() => {
                  setProcessModal('MARK_AS_INCOMPLETE');
                  setOpen(false);
                }}
              >
                <FlagIcon size={14} />
                <FormattedMessage id="actions.markAsIncomplete" defaultMessage="Mark as Incomplete" />
              </Action>
            )}
            {permissions.canHold && (
              <Action
                disabled={processExpense.loading || isDisabled}
                onClick={() => {
                  setProcessModal('HOLD');
                  setOpen(false);
                }}
              >
                <PauseIcon size={14} />
                <FormattedMessage id="actions.hold" defaultMessage="Put On Hold" />
              </Action>
            )}
            {permissions.canRelease && (
              <Action
                disabled={processExpense.loading || isDisabled}
                onClick={() => {
                  setProcessModal('RELEASE');
                  setOpen(false);
                }}
              >
                <PlayIcon size={14} />
                <FormattedMessage id="actions.release" defaultMessage="Release Hold" />
              </Action>
            )}
            {permissions.canDelete && (
              <Action
                data-cy="more-actions-delete-expense-btn"
                onClick={() => showDeleteConfirmMoreActions(true)}
                disabled={processExpense.loading || isDisabled}
              >
                <IconTrash size="16px" />
                <FormattedMessage id="actions.delete" defaultMessage="Delete" />
              </Action>
            )}
            {!props.hasAttachedInvoiceFile &&
              permissions.canSeeInvoiceInfo &&
              (
                [expenseTypes.INVOICE, expenseTypes.SETTLEMENT, expenseTypes.PLATFORM_BILLING] as Array<
                  string | undefined
                >
              ).includes(expense?.type) && (
                <ExpenseInvoiceDownloadHelper expense={expense} collective={expense.account} onError={onError}>
                  {({ isLoading, downloadInvoice }) => (
                    <Action
                      loading={isLoading}
                      // `downloadInvoice` is only null for the expense types excluded by the condition above
                      onClick={downloadInvoice!}
                      disabled={processExpense.loading || isDisabled}
                      data-cy="download-expense-invoice-btn"
                    >
                      <IconDownload size="16px" />
                      {isLoading ? (
                        <FormattedMessage id="loading" defaultMessage="loading" />
                      ) : (
                        <FormattedMessage id="Download" defaultMessage="Download" />
                      )}
                    </Action>
                  )}
                </ExpenseInvoiceDownloadHelper>
              )}
            {/* `canDownloadTaxForm` implies that the payee is set */}
            {permissions.canDownloadTaxForm &&
              (get(expense, 'receivedTaxForms.nodes', []) as LegalDocument[])
                .filter(doc => Boolean(doc.documentLink))
                .map(taxForm => (
                  <DownloadLegalDocument key={taxForm.id} legalDocument={taxForm} account={expense.payee!}>
                    {({ isDownloading, download }) => (
                      <Action
                        key={taxForm.id}
                        onClick={download}
                        disabled={isDownloading || processExpense.loading || isDisabled}
                      >
                        <FileText size="16px" color="#888" />
                        <FormattedMessage
                          defaultMessage="Tax Form ({year})"
                          id="+ylmVo"
                          values={{ year: taxForm.year }}
                        />
                      </Action>
                    )}
                  </DownloadLegalDocument>
                ))}
            <Action
              onClick={() =>
                linkAction === 'link'
                  ? router.push(`${getCollectivePageRoute(expense.account)}/expenses/${expense.legacyId}`)
                  : copy(getPermalinkUrl(expense.publicId))
              }
              disabled={processExpense.loading || isDisabled}
            >
              {isCopied ? <Check size="16px" /> : <IconLink size="16px" />}
              {isCopied ? (
                <FormattedMessage id="Clipboard.Copied" defaultMessage="Copied!" />
              ) : (
                <FormattedMessage id="CopyLink" defaultMessage="Copy link" />
              )}
            </Action>
            {shouldShowDuplicateExpenseButton(LoggedInUser, expense) && (
              <Action
                onClick={() => {
                  setDuplicateExpenseId(expense.legacyId);
                  setIsExpenseFlowOpen(true);
                  onCloneModalOpenChange?.(true);
                }}
                disabled={processExpense.loading || isDisabled}
                data-cy="duplicate-expense-btn"
              >
                <Copy size="16px" color="#888" />
                <FormattedMessage defaultMessage="Duplicate Expense" id="MXaO+R" />
              </Action>
            )}
            {viewTransactionsUrl && (
              <Action onClick={() => router.push(viewTransactionsUrl)} disabled={processExpense.loading || isDisabled}>
                <ArrowRightLeft size="16" color="#888" />
                <FormattedMessage defaultMessage="View Transactions" id="viewTransactions" />
              </Action>
            )}
          </div>
        )}
      </PopupMenu>
      {processModal && (
        <ConfirmProcessExpenseModal
          type={processModal}
          open={!!processModal}
          setOpen={open => {
            if (!open) {
              setProcessModal(null);
            }
          }}
          expense={expense}
        />
      )}
      {hasDeleteConfirm && (
        <ExpenseConfirmDeletion
          onDelete={onDelete}
          expense={expense}
          showDeleteConfirmMoreActions={showDeleteConfirmMoreActions}
        />
      )}
      {isExpenseFlowOpen && (
        <React.Suspense
          fallback={<FullscreenFlowLoadingPlaceholder handleOnClose={() => setIsExpenseFlowOpen(false)} />}
        >
          <SubmitExpenseFlow
            onClose={submittedExpense => {
              setDuplicateExpenseId(null);
              setIsExpenseFlowOpen(false);
              onCloneModalOpenChange?.(false);
              if (submittedExpense) {
                onExpenseUpdate?.();
              }
            }}
            // `null` (no expense to duplicate) is read as a missing id: the flow only tests it for truthiness
            expenseId={duplicateExpenseId as number | undefined}
            duplicateExpense={!!duplicateExpenseId}
          />
        </React.Suspense>
      )}
    </React.Fragment>
  );
};

export default ExpenseMoreActionsButton;
