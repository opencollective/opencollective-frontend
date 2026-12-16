import React, { Fragment, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { formatCurrency } from '../../lib/currency-utils';
import type { Currency } from '../../lib/graphql/types/v2/graphql';
import type LoggedInUserType from '../../lib/LoggedInUser';

import SendMoneyToCollectiveBtn from '../SendMoneyToCollectiveBtn';
import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../StyledModal';
import { P } from '../Text';
import { Button } from '../ui/Button';

type TransferCollective = Parameters<LoggedInUserType['isAdminOfCollectiveOrHost']>[0] & {
  name?: string | null;
};

type SendFundsToCollectiveSectionProps = {
  collective: TransferCollective & {
    legacyId: number;
    currency: Currency;
    stats?: { balance: { valueInCents?: number | null } } | null;
  };
  toCollective: TransferCollective;
  LoggedInUser: LoggedInUserType;
};

const SendFundsToCollectiveSection = ({
  collective,
  toCollective,
  LoggedInUser,
}: SendFundsToCollectiveSectionProps) => {
  const { locale } = useIntl();
  const balance = collective.stats?.balance.valueInCents ?? 0;
  const [modal, setModal] = useState({ type: 'Transfer', show: false, isApproved: false });

  const confirmTransfer = () => {
    setModal({ ...modal, show: true, isApproved: false });
  };

  const closeModal = () => setModal({ ...modal, show: false, isApproved: false });

  return (
    <Fragment>
      {balance > 0 && (
        <SendMoneyToCollectiveBtn
          // The button reads the numeric id, which also keys the GraphQL v1 balance it updates
          fromCollective={{ ...collective, id: collective.legacyId }}
          toCollective={toCollective}
          LoggedInUser={LoggedInUser}
          amount={balance}
          currency={collective.currency}
          confirmTransfer={confirmTransfer}
          isTransferApproved={modal.isApproved}
        />
      )}
      {balance === 0 && (
        <Button variant="outline" disabled={true}>
          <FormattedMessage
            id="SendMoneyToCollective.btn"
            defaultMessage="Send {amount} to {collective}"
            values={{
              amount: formatCurrency(0, collective.currency, { locale }),
              collective: toCollective.name,
            }}
          />
        </Button>
      )}
      {modal.show && (
        <StyledModal onClose={closeModal}>
          <ModalHeader onClose={closeModal}>
            <FormattedMessage
              id="collective.emptyBalance.header"
              values={{ action: modal.type }}
              defaultMessage="{action} Balance"
            />
          </ModalHeader>
          <ModalBody>
            <P>
              <FormattedMessage
                id="collective.emptyBalance.body"
                values={{ collective: toCollective.name, action: modal.type.toLowerCase() }}
                defaultMessage="Are you sure you want to {action} to {collective}?"
              />
            </P>
          </ModalBody>
          <ModalFooter showDivider={false}>
            <div className="flex justify-between gap-2">
              <Button variant="outline" onClick={() => setModal({ ...modal, show: false, isApproved: false })}>
                <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
              </Button>
              <Button data-cy="action" onClick={() => setModal({ ...modal, show: false, isApproved: true })}>
                <FormattedMessage id="confirm" defaultMessage="Confirm" />
              </Button>
            </div>
          </ModalFooter>
        </StyledModal>
      )}
    </Fragment>
  );
};

export default SendFundsToCollectiveSection;
