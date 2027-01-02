import React, { useState } from 'react';
import { useMutation } from '@apollo/client';
import type { NextRouter } from 'next/router';
import { withRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { hasAccountMoneyManagement } from '@/lib/collective';
import { CollectiveType } from '@/lib/constants/collectives';
import { getErrorFromGraphqlException } from '@/lib/errors';
import { gql } from '@/lib/graphql/helpers';
import type { DeleteAccountMutation, DeleteAccountMutationVariables } from '@/lib/graphql/types/v2/graphql';

import MessageBox from '@/components/MessageBox';

import StyledModal, { ModalBody, ModalFooter, ModalHeader } from '../../StyledModal';
import { P } from '../../Text';
import { Button } from '../../ui/Button';
import { withUser } from '../../UserProvider';
import SettingsSectionTitle from '../sections/SettingsSectionTitle';

const deleteAccountMutation = gql`
  mutation DeleteAccount($account: AccountReferenceInput!) {
    deleteAccount(account: $account) {
      id
    }
  }
`;

const { PROJECT, EVENT } = CollectiveType;

type DeleteCollectiveProps = {
  collective: {
    id: string;
    name?: string | null;
    slug: string;
    type: string;
    isHost?: boolean | null;
    hasMoneyManagement?: boolean | null;
    permissions: { delete: { allowed: boolean } };
  };
  router: NextRouter;
  refetchLoggedInUser?: () => Promise<unknown>;
};

const DeleteCollective = ({ collective, ...props }: DeleteCollectiveProps) => {
  const [showModal, setShowModal] = useState(false);
  const [deleteStatus, setDeleteStatus] = useState<{ deleting: boolean; error: string | null }>({
    deleting: false,
    error: null,
  });
  const [deleteAccount] = useMutation<DeleteAccountMutation, DeleteAccountMutationVariables>(deleteAccountMutation);

  const handleDelete = async () => {
    try {
      setDeleteStatus({ ...deleteStatus, deleting: true });
      await deleteAccount({ variables: { account: { id: collective.id } } });
      if (collective.type !== 'INDIVIDUAL') {
        // Injected by `withUser`
        await props.refetchLoggedInUser!();
      }
      // The confirmation page expects the GraphQL v1 name of the type of individuals
      const type = collective.type === 'INDIVIDUAL' ? CollectiveType.USER : collective.type;
      await props.router.push(`/deleteCollective/confirmed?type=${type}`);
    } catch (err) {
      const errorMsg = getErrorFromGraphqlException(err).message;
      setDeleteStatus({ deleting: false, error: errorMsg });
    }
  };

  const { deleting, error } = deleteStatus;
  const hasMoneyManagement = hasAccountMoneyManagement(collective);
  const isDeletable = collective.permissions.delete.allowed;

  const closeModal = () => setShowModal(false);

  return (
    <div className="mb-8 flex flex-col items-start gap-2">
      <SettingsSectionTitle>
        <FormattedMessage
          id="collective.delete.title"
          defaultMessage="Delete {type, select, EVENT {this Event} PROJECT {this Project} FUND {this Fund} COLLECTIVE {this Collective} ORGANIZATION {this Organization} other {this account}}"
          values={{ type: collective.type }}
        />
      </SettingsSectionTitle>
      <p className="text-sm">
        <FormattedMessage
          id="collective.delete.description"
          defaultMessage="{type, select, EVENT {This Event} PROJECT {This Project} FUND {This Fund} COLLECTIVE {This Collective} ORGANIZATION {This Organization} other {This account}} will be deleted, along with all related data."
          values={{ type: collective.type }}
        />
      </p>
      {error && <MessageBox type="error">{error}</MessageBox>}
      {!isDeletable && ![EVENT, PROJECT].some(type => type === collective.type) ? (
        <MessageBox type="warning">
          <FormattedMessage
            id="collective.delete.isNotDeletable-message"
            defaultMessage="{type, select, EVENT {Events} PROJECT {Projects} FUND {Funds} COLLECTIVE {Collectives} ORGANIZATION {Organizations} other {Accounts}} with transactions, contributions, events or paid expenses cannot be deleted. Please archive it instead."
            values={{ type: collective.type }}
          />
        </MessageBox>
      ) : hasMoneyManagement ? (
        <MessageBox type="warning">
          <FormattedMessage
            id="collective.delete.balance.warning"
            defaultMessage="You can't delete {type, select, ORGANIZATION {your organization} other {your account}} while managing money on the platform. Please disable Money Management (and Fiscal Hosting if enabled) before archiving this account."
            values={{ type: collective.type }}
          />
        </MessageBox>
      ) : !isDeletable && [EVENT, PROJECT].some(type => type === collective.type) ? (
        <MessageBox type="warning">
          <FormattedMessage
            id="collective.event.delete.isNotDeletable-message"
            defaultMessage="{type, select, EVENT {Events} PROJECT {Projects} other {Accounts}} with transactions, contributions or paid expenses cannot be deleted. Please archive it instead."
            values={{ type: collective.type }}
          />
        </MessageBox>
      ) : null}
      <Button
        onClick={() => setShowModal(true)}
        loading={deleting}
        disabled={hasMoneyManagement || !isDeletable}
        variant="outline"
      >
        <FormattedMessage
          id="collective.delete.title"
          defaultMessage="Delete {type, select, EVENT {this Event} PROJECT {this Project} FUND {this Fund} COLLECTIVE {this Collective} ORGANIZATION {this Organization} other {this account}}"
          values={{ type: collective.type }}
        />
      </Button>
      {showModal && (
        <StyledModal onClose={closeModal}>
          <ModalHeader onClose={closeModal}>
            <FormattedMessage
              id="collective.delete.modal.header"
              defaultMessage="Delete {name}"
              values={{ name: collective.name }}
            />
          </ModalHeader>
          <ModalBody>
            <P>
              <FormattedMessage
                id="collective.delete.modal.body"
                defaultMessage="Are you sure you want to delete {type, select, EVENT {this Event} PROJECT {this Project} FUND {this Fund} COLLECTIVE {this Collective} ORGANIZATION {this Organization} other {this account}}?"
                values={{ type: collective.type }}
              />
            </P>
          </ModalBody>
          <ModalFooter showDivider={false}>
            <div className="flex justify-between gap-2">
              <Button variant="outline" onClick={() => setShowModal(false)}>
                <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
              </Button>
              <Button
                data-cy="delete"
                onClick={() => {
                  setShowModal(false);
                  handleDelete();
                }}
              >
                <FormattedMessage id="actions.delete" defaultMessage="Delete" />
              </Button>
            </div>
          </ModalFooter>
        </StyledModal>
      )}
    </div>
  );
};

export default withUser(withRouter(DeleteCollective));
