import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';

import { i18nGraphqlException } from '@/lib/errors';
import { gql } from '@/lib/graphql/helpers';
import type {
  Account,
  AccountDetailAgreementsQuery,
  AccountDetailAgreementsQueryVariables,
  AccountDetailDeleteAgreementMutation,
  AccountDetailDeleteAgreementMutationVariables,
  Agreement,
} from '@/lib/graphql/types/v2/graphql';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';

import { useAgreementActions } from '@/components/agreements/actions';
import AgreementDrawer from '@/components/agreements/AgreementDrawer';
import AgreementsTable from '@/components/agreements/AgreementsTable';
import { agreementViewFieldsFragment } from '@/components/agreements/fragments';
import FilesViewerModal from '@/components/FilesViewerModal';
import MessageBoxGraphqlError from '@/components/MessageBoxGraphqlError';
import ConfirmationModal from '@/components/NewConfirmationModal';
import { useToast } from '@/components/ui/useToast';

import type { AccountDetailData } from '../queries';

const NB_AGREEMENTS = 100;
const NB_PLACEHOLDERS = 5;

// Field-identical copy of the queries from
// components/hosted-account-overview/HostedAccountAgreementsTab.tsx (operations renamed for codegen).
const accountDetailAgreementsQuery = gql`
  query AccountDetailAgreements($hostSlug: String!, $account: [AccountReferenceInput], $limit: Int!, $offset: Int!) {
    host(slug: $hostSlug) {
      id
      legacyId
      slug
      hostedAccountAgreements(limit: $limit, offset: $offset, accounts: $account, includeChildren: true) {
        totalCount
        nodes {
          id
          ...AgreementViewFields
        }
      }
    }
  }
  ${agreementViewFieldsFragment}
`;

const deleteAgreementMutation = gql`
  mutation AccountDetailDeleteAgreement($id: String!) {
    deleteAgreement(agreement: { id: $id }) {
      id
    }
  }
`;

type AgreementsProps = {
  account?: AccountDetailData | null;
  hostSlug: string;
};

export function Agreements({ account, hostSlug }: AgreementsProps) {
  const intl = useIntl();
  const { toast } = useToast();
  const { LoggedInUser } = useLoggedInUser();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [agreementInDrawer, setAgreementInDrawer] = React.useState<Agreement | null>(null);
  const [isEditing, setIsEditing] = React.useState(false);
  const [filePreview, setFilePreview] = React.useState<Agreement | null>(null);
  const [agreementToDelete, setAgreementToDelete] = React.useState<Agreement | null>(null);
  const [deleteAgreement] = useMutation<
    AccountDetailDeleteAgreementMutation,
    AccountDetailDeleteAgreementMutationVariables
  >(deleteAgreementMutation);

  const { data, error, loading, variables, refetch } = useQuery<
    AccountDetailAgreementsQuery,
    AccountDetailAgreementsQueryVariables
  >(accountDetailAgreementsQuery, {
    variables: { hostSlug, account: account?.slug ? [{ slug: account.slug }] : [], limit: NB_AGREEMENTS, offset: 0 },
    skip: !account?.slug,
    fetchPolicy: typeof window !== 'undefined' ? 'cache-and-network' : 'cache-first',
  });

  const canEdit = Boolean(
    // The check also reads `type`, which is not selected: it only matters for events, projects and
    // platform accounts, and a host is none of those
    LoggedInUser &&
    !LoggedInUser.isAccountantOnly(
      data?.host as NonNullable<AccountDetailAgreementsQuery['host']> & Pick<Account, 'type'>,
    ),
  );

  const handleEdit = React.useCallback((agreement: Agreement) => {
    setAgreementInDrawer(agreement);
    setIsEditing(true);
    setDrawerOpen(true);
  }, []);

  const handleDelete = React.useCallback((agreement: Agreement) => {
    setAgreementToDelete(agreement);
    setDrawerOpen(false);
    setIsEditing(false);
  }, []);

  const getActions = useAgreementActions(handleEdit, handleDelete);
  const agreements = data?.host?.hostedAccountAgreements;

  return (
    <div className="flex flex-col gap-4">
      {error ? (
        <MessageBoxGraphqlError error={error} />
      ) : (
        <AgreementsTable
          // The table handles missing data while loading, and reads fields selected here
          agreements={agreements as React.ComponentProps<typeof AgreementsTable>['agreements']}
          loading={loading}
          nbPlaceholders={NB_PLACEHOLDERS}
          onFilePreview={setFilePreview}
          openAgreement={agreement => {
            setDrawerOpen(true);
            setIsEditing(false);
            setAgreementInDrawer(agreement);
          }}
          getActions={getActions}
        />
      )}

      <AgreementDrawer
        open={drawerOpen}
        agreement={agreementInDrawer ?? undefined}
        canEdit={canEdit}
        // The drawer is only opened from the loaded list
        hostLegacyId={data?.host?.legacyId as number}
        isEditing={isEditing}
        getActions={getActions}
        onClose={() => {
          setDrawerOpen(false);
          setIsEditing(false);
        }}
        onCreate={() => {
          setDrawerOpen(false);
          setIsEditing(false);
          refetch({ ...variables, offset: 0 });
        }}
        onEdit={updated => {
          setAgreementInDrawer(updated);
          setIsEditing(false);
        }}
        onCancelEdit={() => setIsEditing(false)}
        onDelete={() => {
          setDrawerOpen(false);
          setIsEditing(false);
          refetch(variables);
        }}
      />

      {filePreview && (
        <FilesViewerModal
          // Only agreements with an attachment can be previewed
          files={[filePreview.attachment!]}
          openFileUrl={filePreview.attachment!.url}
          onClose={() => setFilePreview(null)}
          parentTitle={`${filePreview.account.name} / ${filePreview.title}`}
        />
      )}

      {agreementToDelete && (
        <ConfirmationModal
          open={!!agreementToDelete}
          setOpen={open => !open && setAgreementToDelete(null)}
          title={<FormattedMessage defaultMessage="Delete Agreement" id="iVzX67" />}
          description={
            <FormattedMessage
              defaultMessage="This will permanently delete the agreement and all its attachments."
              id="SuVMZP"
            />
          }
          variant="destructive"
          type="delete"
          onConfirm={async () => {
            try {
              // Listed agreements have an id
              await deleteAgreement({ variables: { id: agreementToDelete.id! } });
              toast({
                variant: 'success',
                message: <FormattedMessage defaultMessage="Agreement deleted successfully" id="RJt89q" />,
              });
              setAgreementToDelete(null);
              refetch(variables);
            } catch (e) {
              toast({ variant: 'error', message: i18nGraphqlException(intl, e) });
              throw e;
            }
          }}
        />
      )}
    </div>
  );
}
