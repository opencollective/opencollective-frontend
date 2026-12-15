import React, { useState } from 'react';
import { Ban, Check, Info } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import type LoggedInUser from '../../../../lib/LoggedInUser';

import { Flex } from '../../../Grid';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../../../StyledModal';
import StyledTooltip from '../../../StyledTooltip';
import { P, Span } from '../../../Text';
import { Button } from '../../../ui/Button';

import ApplicationRejectionReasonModal from './ApplicationRejectionReasonModal';

type AcceptRejectButtonsProps = {
  // API v1 collectives and API v2 accounts: only what the logged in user permissions checks and the modal read
  collective: NonNullable<Parameters<LoggedInUser['isHostAdmin']>[0]> &
    NonNullable<Parameters<LoggedInUser['isAdminOfCollective']>[0]> & { name?: string | null };
  isLoading?: boolean;
  onApprove: () => void;
  onReject: (message: string) => void;
  disabled?: boolean;
  disabledMessage?: React.ReactNode;
  blockActions?: boolean;
  customButton?: (props: {
    onClick: () => void;
    disabled?: boolean;
    loading?: boolean;
    children: React.ReactNode;
  }) => React.ReactNode;
  onWithdraw?: () => Promise<void>;
};

const AcceptRejectButtons = ({
  collective,
  isLoading = false,
  onApprove,
  onReject,
  disabled = false,
  disabledMessage = undefined,
  blockActions = false,
  customButton = undefined,
  onWithdraw = undefined,
}: AcceptRejectButtonsProps) => {
  const { LoggedInUser } = useLoggedInUser();
  const isHostAdmin = LoggedInUser?.isHostAdmin(collective);
  const isCollectiveAdmin = LoggedInUser?.isAdminOfCollective(collective);

  const [isConfirmingWithdraw, setIsConfirmingWithdraw] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [action, setAction] = useState<'APPROVE' | 'REJECT' | null>(null);

  const [isWithdrawing, setIsWithdrawing] = useState(false);

  const withdrawApplication = React.useCallback(async () => {
    setIsWithdrawing(true);
    try {
      // The withdraw button is only rendered when `onWithdraw` is set
      await onWithdraw!();
      setIsConfirmingWithdraw(false);
    } catch {
      // The error is shown by `onWithdraw`. The modal stays open to retry.
    } finally {
      setIsWithdrawing(false);
    }
  }, [onWithdraw]);

  return (
    <Flex alignItems="baseline" gap="10px">
      {disabledMessage && (
        <StyledTooltip content={disabledMessage}>
          <Span color="black.600">
            <Info size={24} />
          </Span>
        </StyledTooltip>
      )}
      {isHostAdmin && (
        <React.Fragment>
          {customButton ? (
            customButton({
              onClick: () => {
                setAction('APPROVE');
                onApprove();
              },
              disabled: disabled || blockActions || isLoading,
              loading: isLoading && action === 'APPROVE',
              children: <FormattedMessage id="actions.approve" defaultMessage="Approve" />,
            })
          ) : (
            <Button
              {...({ minWidth: 100 } as Record<string, unknown>)}
              variant="outline"
              disabled={disabled || blockActions || isLoading}
              loading={isLoading && action === 'APPROVE'}
              data-cy={`${collective.slug}-approve`}
              onClick={() => {
                setAction('APPROVE');
                onApprove();
              }}
              className="border-[#51E094] text-[#256643] hover:bg-[#51E094] hover:text-white"
            >
              <Check size={14} className="inline-block" />
              &nbsp; <FormattedMessage id="actions.approve" defaultMessage="Approve" />
            </Button>
          )}

          {customButton ? (
            customButton({
              onClick: () => setShowRejectModal(true),
              disabled: blockActions || isLoading,
              loading: isLoading && action === 'REJECT',
              children: <FormattedMessage id="actions.reject" defaultMessage="Reject" />,
            })
          ) : (
            <Button
              {...({ minWidth: 100 } as Record<string, unknown>)}
              variant="outlineDestructive"
              onClick={() => setShowRejectModal(true)}
              disabled={blockActions || isLoading}
              loading={isLoading && action === 'REJECT'}
              data-cy={`${collective.slug}-reject`}
            >
              <Ban size={14} className="inline-block" />
              &nbsp; <FormattedMessage id="actions.reject" defaultMessage="Reject" />
            </Button>
          )}
        </React.Fragment>
      )}
      {isCollectiveAdmin && onWithdraw && (
        <Button
          {...({ minWidth: 100 } as Record<string, unknown>)}
          variant="outlineDestructive"
          onClick={() => setIsConfirmingWithdraw(true)}
          disabled={isLoading || isWithdrawing}
          loading={isWithdrawing}
          data-cy={`${collective.slug}-withdraw`}
        >
          <Ban size={14} className="inline-block" />
          &nbsp; <FormattedMessage defaultMessage="Withdraw" id="PXAur5" />
        </Button>
      )}
      {showRejectModal && (
        <ApplicationRejectionReasonModal
          // The modal also reads the optional `admins` (API v2) or `coreContributors` (API v1) of the collective
          collective={collective as React.ComponentProps<typeof ApplicationRejectionReasonModal>['collective']}
          onClose={() => setShowRejectModal(false)}
          onConfirm={message => {
            setAction('REJECT');
            setShowRejectModal(false);
            onReject(message);
          }}
        />
      )}
      {isConfirmingWithdraw && (
        <StyledModal onClose={() => setIsConfirmingWithdraw(false)}>
          <ModalHeader onClose={() => setIsConfirmingWithdraw(false)}>
            <FormattedMessage
              id="collective.editHost.header"
              values={{ name: collective.name }}
              defaultMessage="Withdraw application to {name}"
            />
          </ModalHeader>
          <ModalBody mb={0}>
            <P>
              <FormattedMessage
                id="collective.editHost.withdrawApp"
                values={{ name: collective.name }}
                defaultMessage="Are you sure you want to withdraw your application to {name}?"
              />
            </P>
          </ModalBody>
          <ModalFooter>
            <div className="flex justify-end gap-2">
              <div className="mx-5">
                <Button variant="outline" onClick={() => setIsConfirmingWithdraw(false)}>
                  <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
                </Button>
              </div>
              <Button variant="destructive" loading={isWithdrawing} onClick={withdrawApplication} data-cy="continue">
                <FormattedMessage
                  id="collective.editHost.header"
                  values={{ name: collective.name }}
                  defaultMessage="Withdraw application to {name}"
                />
              </Button>
            </div>
          </ModalFooter>
        </StyledModal>
      )}
    </Flex>
  );
};

export default AcceptRejectButtons;
