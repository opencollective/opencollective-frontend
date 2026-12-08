import React from 'react';
import { useMutation } from '@apollo/client';
import { get } from 'lodash-es';
import { Trash } from 'lucide-react';
import { useRouter } from 'next/router';
import type { IntlShape } from 'react-intl';
import { defineMessages, FormattedMessage } from 'react-intl';

import { getAccountReferenceInput } from '../../../../lib/collective';
import roles from '../../../../lib/constants/roles';
import { i18nGraphqlException } from '../../../../lib/errors';
import { gql } from '../../../../lib/graphql/helpers';
import useLoggedInUser from '../../../../lib/hooks/useLoggedInUser';
import type {
  CancelMemberInvitationMutation,
  CancelMemberInvitationMutationVariables,
  EditMemberInvitationMutation,
  EditMemberInvitationMutationVariables,
  EditMemberMutation,
  EditMemberMutationVariables,
  RemoveMemberMutation,
  RemoveMemberMutationVariables,
  TeamSectionQuery,
  TeamSectionQueryVariables,
} from '@/lib/graphql/types/v2/graphql';
import { ConnectedAccountService } from '@/lib/graphql/types/v2/graphql';
import { i18nConnectedAccountService } from '@/lib/i18n/connected-account-service';

import { Dialog, DialogContent, DialogHeader, DialogPortal, DialogTitle } from '@/components/ui/Dialog';

import ConfirmationModal from '../../../ConfirmationModal';
import { Button } from '../../../ui/Button';
import { Tooltip, TooltipContent, TooltipTrigger } from '../../../ui/Tooltip';
import { useToast } from '../../../ui/useToast';

import MemberForm, { type MemberFormValues, type TeamMember } from './MemberForm';
import { cancelMemberInvitationMutation, teamSectionQuery } from './queries';

const editMemberMutation = gql`
  mutation EditMember(
    $memberAccount: AccountReferenceInput!
    $account: AccountReferenceInput!
    $role: MemberRole
    $description: String
    $since: DateTime
  ) {
    editMember(
      memberAccount: $memberAccount
      account: $account
      role: $role
      description: $description
      since: $since
    ) {
      id
      role
      description
      since
    }
  }
`;

const editMemberInvitationMutation = gql`
  mutation EditMemberInvitation(
    $memberAccount: AccountReferenceInput!
    $account: AccountReferenceInput!
    $role: MemberRole
    $description: String
    $since: DateTime
  ) {
    editMemberInvitation(
      memberAccount: $memberAccount
      account: $account
      role: $role
      description: $description
      since: $since
    ) {
      id
      role
      description
      since
    }
  }
`;

const removeMemberMutation = gql`
  mutation RemoveMember(
    $memberAccount: AccountReferenceInput!
    $account: AccountReferenceInput!
    $role: MemberRole!
    $isInvitation: Boolean
  ) {
    removeMember(memberAccount: $memberAccount, account: $account, role: $role, isInvitation: $isInvitation)
  }
`;

type TeamAccount = NonNullable<TeamSectionQuery['account']>;

type EditMemberModalProps = {
  intl: IntlShape;
  member: Pick<TeamMember, 'id' | 'role' | 'description' | 'since'> & {
    /** Always set: invitations alias their `memberAccount` as `account` */
    account?: TeamMember['account'];
    memberAccount?: TeamMember['account'];
  };
  /** The account of `teamSectionQuery`, or one of its children */
  collective: Pick<TeamAccount, 'slug'> &
    Partial<Pick<TeamAccount, 'id' | 'name' | 'imageUrl' | 'isPrivate' | 'connectedAccounts'>>;
  canRemove?: boolean;
  isLastAdmin?: boolean;
  cancelHandler: () => void;
  onEdit?: () => void;
};

const EditMemberModal = ({
  intl,
  member,
  collective,
  canRemove = false,
  isLastAdmin,
  cancelHandler,
  onEdit,
}: EditMemberModalProps) => {
  const router = useRouter();
  const { LoggedInUser, refetchLoggedInUser } = useLoggedInUser();
  const { toast } = useToast();
  const connectedAccountsByMember =
    collective.connectedAccounts
      ?.filter(ca => [ConnectedAccountService.transferwise, ConnectedAccountService.paypal].includes(ca!.service))
      .filter(ca => ca?.createdByAccount?.id === member.account!.id) || [];
  const removedAccount = member.account || member.memberAccount;
  const isInvitation = get(member, '__typename') === 'MemberInvitation';

  const messages = defineMessages({
    cantRemoveLast: {
      id: 'members.remove.cantRemoveLast',
      defaultMessage: 'The last admin cannot be removed. Please add another admin first.',
    },
    removeConfirm: {
      id: 'members.remove.confirm',
      defaultMessage: `Do you really want to remove {name} @{slug} {hasEmail, select, 1 {({email})} other {}}?`,
    },
  });

  const [editMemberAccount, { loading: isEditingMember }] = useMutation<
    EditMemberMutation,
    EditMemberMutationVariables
  >(editMemberMutation);

  const [editMemberInvitationAccount, { loading: isEditingMemberInvitation }] = useMutation<
    EditMemberInvitationMutation,
    EditMemberInvitationMutationVariables
  >(editMemberInvitationMutation);

  const [removeMemberAccount, { loading: isRemovingMember }] = useMutation<
    RemoveMemberMutation,
    RemoveMemberMutationVariables
  >(removeMemberMutation, {
    refetchQueries: [
      {
        query: teamSectionQuery,

        variables: {
          collectiveSlug: get(collective, 'slug'),
          account: { slug: get(collective, 'slug') },
        } satisfies TeamSectionQueryVariables,
      },
    ],
    awaitRefetchQueries: true,
  });

  const [cancelMemberInvitationAccount, { loading: isCancellingInvitation }] = useMutation<
    CancelMemberInvitationMutation,
    CancelMemberInvitationMutationVariables
  >(cancelMemberInvitationMutation, {
    refetchQueries: [
      {
        query: teamSectionQuery,
        variables: {
          collectiveSlug: get(collective, 'slug'),
          account: { slug: get(collective, 'slug') },
        } satisfies TeamSectionQueryVariables,
      },
    ],
    awaitRefetchQueries: true,
  });

  const [showRemoveConfirmation, setShowRemoveConfirmation] = React.useState(false);

  let submitMemberForm: (() => Promise<unknown>) | null = null;

  const bindSubmitForm = (submitForm: () => Promise<unknown>) => {
    submitMemberForm = submitForm;
  };

  const handleEditMemberMutation = async (values: MemberFormValues) => {
    const { description, role, since } = values;

    try {
      await editMemberAccount({
        variables: {
          memberAccount: {
            slug: get(member.account, 'slug'),
          },
          account: { slug: get(collective, 'slug') },
          description,
          role,
          since,
        },
      });

      toast({
        variant: 'success',
        title: <FormattedMessage id="editTeam.member.edit.success" defaultMessage="Member updated successfully." />,
      });

      if (get(member, 'account.slug') === get(LoggedInUser, 'collective.slug')) {
        await refetchLoggedInUser();
      }

      onEdit?.();
      cancelHandler();
    } catch (error) {
      toast({
        variant: 'error',
        title: <FormattedMessage id="editTeam.member.edit.error" defaultMessage="Failed to update member." />,
        message: i18nGraphqlException(intl, error),
      });
    }
  };

  const handleEditMemberInvitationMutation = async (values: MemberFormValues) => {
    const { description, role, since } = values;

    try {
      await editMemberInvitationAccount({
        variables: {
          memberAccount: getAccountReferenceInput(member.account)!, // There is an alias on invitation.memberAccount, we should get rid of it https://github.com/opencollective/opencollective-frontend/blob/c7418dd99aa44da387c9c2a0e48525c415cc8566/components/edit-collective/sections/team/queries.ts#L87
          account: getAccountReferenceInput(collective)!,
          description,
          role,
          since,
        },
      });

      toast({
        variant: 'success',
        message: (
          <FormattedMessage
            id="editTeam.memberInvitation.edit.success"
            defaultMessage="Member invitation updated successfully."
          />
        ),
      });

      onEdit?.();
      cancelHandler();
    } catch (error) {
      toast({
        variant: 'error',
        title: (
          <FormattedMessage
            id="editTeam.memberInvitation.edit.error"
            defaultMessage="Failed to update member invitation."
          />
        ),
        message: i18nGraphqlException(intl, error),
      });
    }
  };

  const handleRemoveMemberMutation = async () => {
    try {
      if (isInvitation) {
        await cancelMemberInvitationAccount({
          variables: {
            invitation: { id: member.id },
          },
        });
      } else {
        await removeMemberAccount({
          variables: {
            memberAccount: {
              slug: get(member, 'account.slug'),
            },
            account: { slug: get(collective, 'slug') },
            role: get(member, 'role'),
          },
        });
      }

      toast({
        variant: 'success',
        message: isInvitation ? (
          <FormattedMessage
            id="editTeam.memberInvitation.remove.success"
            defaultMessage="Member invitation removed successfully."
          />
        ) : (
          <FormattedMessage id="editTeam.member.remove.success" defaultMessage="Member removed successfully." />
        ),
      });

      if (get(member, 'account.slug') === get(LoggedInUser, 'collective.slug')) {
        await router.push({ pathname: `/${get(collective, 'slug')}` });
        await refetchLoggedInUser();
      }

      setShowRemoveConfirmation(false);
      onEdit?.();
      cancelHandler();
    } catch (error) {
      toast({
        variant: 'error',
        title: isInvitation ? (
          <FormattedMessage
            id="editTeam.memberInvitation.remove.error"
            defaultMessage="Failed to remove member invitation."
          />
        ) : (
          <FormattedMessage id="editTeam.member.remove.error" defaultMessage="Failed to remove member." />
        ),
        message: i18nGraphqlException(intl, error),
      });
    }
  };

  const handleSubmitForm = () => {
    if (submitMemberForm) {
      submitMemberForm();
    }
  };

  return (
    <React.Fragment>
      <Dialog onOpenChange={show => !show && cancelHandler()} open={true}>
        <DialogPortal>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {isInvitation ? (
                  <FormattedMessage id="editTeam.member.invite" defaultMessage="Invite Team Member" />
                ) : (
                  <FormattedMessage id="editTeam.member.edit" defaultMessage="Edit Team Member" />
                )}
              </DialogTitle>
            </DialogHeader>

            <MemberForm
              intl={intl}
              collectiveImg={get(collective, 'imageUrl')}
              member={member}
              bindSubmitForm={bindSubmitForm}
              triggerSubmit={isInvitation ? handleEditMemberInvitationMutation : handleEditMemberMutation}
              isPrivateAccount={collective.isPrivate}
              showPrivateNote={false}
            />
            <div className="mt-4 flex justify-between gap-2">
              <Button
                autoFocus
                onClick={cancelHandler}
                disabled={isEditingMember || isEditingMemberInvitation || isRemovingMember || isCancellingInvitation}
                data-cy="confirmation-modal-cancel"
                variant="outline"
              >
                <FormattedMessage id="actions.cancel" defaultMessage="Cancel" />
              </Button>
              <div className="flex gap-2">
                {isLastAdmin && member.role === roles.ADMIN ? (
                  <Tooltip>
                    <TooltipTrigger>
                      <Button
                        disabled={true}
                        data-cy="remove-member"
                        variant="outlineDestructive"
                        onClick={() => setShowRemoveConfirmation(true)}
                      >
                        <Trash size="18px" />
                        <FormattedMessage id="Remove" defaultMessage="Remove" />
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>{intl.formatMessage(messages.cantRemoveLast)}</TooltipContent>
                  </Tooltip>
                ) : (
                  <Button
                    variant="outlineDestructive"
                    disabled={!canRemove}
                    data-cy="remove-member"
                    onClick={() => setShowRemoveConfirmation(true)}
                  >
                    <Trash size="18px" />
                    <FormattedMessage id="Remove" defaultMessage="Remove" />
                  </Button>
                )}
                <Button
                  data-cy="confirmation-modal-continue"
                  loading={isEditingMember || isEditingMemberInvitation}
                  disabled={isRemovingMember || isCancellingInvitation}
                  onClick={handleSubmitForm}
                  className="w-32"
                >
                  <FormattedMessage id="save" defaultMessage="Save" />
                </Button>
              </div>
            </div>
          </DialogContent>
        </DialogPortal>
      </Dialog>
      {showRemoveConfirmation && (
        <ConfirmationModal
          isDanger
          type="remove"
          header={<FormattedMessage id="Remove" defaultMessage="Remove" />}
          onClose={() => setShowRemoveConfirmation(false)}
          continueHandler={handleRemoveMemberMutation}
        >
          <div className="flex flex-col gap-2">
            <p>
              <FormattedMessage
                id="members.remove.confirmation"
                defaultMessage="Do you really want to remove {name} @{slug}{hasEmail, select, 1 { ({email})} other {}} from {accountName}'s team?"
                values={{
                  ...removedAccount,
                  hasEmail: 'email' in removedAccount! && removedAccount.email ? 1 : 0,
                  accountName: get(collective, 'name'),
                }}
              />
            </p>
            {connectedAccountsByMember.length > 0 && (
              <p>
                <FormattedMessage
                  id="members.remove.connectedAccountsWarning"
                  defaultMessage="Please note that your organization relies on token(s) connected by this member to the following service(s): {services}. Make sure you have transferred the ownership of these connections to another admin before removing this member."
                  values={{
                    services: connectedAccountsByMember.map(ca => i18nConnectedAccountService(ca!.service)).join(', '),
                  }}
                />
              </p>
            )}
          </div>
        </ConfirmationModal>
      )}
    </React.Fragment>
  );
};

export default EditMemberModal;
