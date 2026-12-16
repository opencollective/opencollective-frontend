import React from 'react';
import { gql, useMutation, useQuery } from '@apollo/client';
import { FormattedMessage } from 'react-intl';

import { getErrorFromGraphqlException } from '../../../lib/errors';
import type {
  ApplyToHostFromSettingsMutation,
  ApplyToHostFromSettingsMutationVariables,
  DashboardAccountSettingsQuery,
  DashboardAccountSettingsQueryVariables,
  RemoveHostFromSettingsMutation,
  RemoveHostFromSettingsMutationVariables,
} from '../../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../../lib/hooks/useLoggedInUser';

import SettingsForm from '../../edit-collective/Form';
import { accountSettingsQuery } from '../../edit-collective/queries';
import Loading from '../../Loading';
import { useToast } from '../../ui/useToast';
import { adminPanelQuery } from '../queries';
import type { DashboardSectionProps } from '../types';

const removeHostMutation = gql`
  mutation RemoveHostFromSettings($account: AccountReferenceInput!) {
    removeHost(account: $account) {
      id
      isActive
      ... on AccountWithHost {
        approvedAt
        isApproved
        host {
          id
        }
      }
    }
  }
`;

const applyToHostMutation = gql`
  mutation ApplyToHostFromSettings($collective: AccountReferenceInput!, $host: AccountReferenceInput!) {
    applyToHost(collective: $collective, host: $host) {
      id
      isActive
      ... on AccountWithHost {
        approvedAt
        isApproved
        host {
          id
        }
      }
    }
  }
`;

type SaveState = {
  status: 'loading' | 'saved' | null | undefined;
  result: { error: React.ReactNode } | undefined;
};

const AccountSettings = ({
  account,
  section,
}: {
  account: DashboardSectionProps['account'];
  section: string | null | undefined;
}) => {
  const { LoggedInUser } = useLoggedInUser();
  const [state, setState] = React.useState<SaveState>({ status: undefined, result: undefined });
  const { toast } = useToast();

  const { data, loading } = useQuery<DashboardAccountSettingsQuery, DashboardAccountSettingsQueryVariables>(
    accountSettingsQuery,
    {
      // The dashboard only renders its sections once the account is loaded
      variables: { slug: account!.slug },
      fetchPolicy: 'network-only',
      // Keeps the query out of server-side rendering. Not in the browser: there, Apollo returns a frozen loading state
      // to components rendered during `ssrForceFetchDelay` (see `lib/apollo-client.ts`), and nothing renders them again
      // when the delay ends, which left the settings sections on their loader (opencollective/opencollective#9163).
      ssr: typeof window !== 'undefined',
      skip: !LoggedInUser,
    },
  );
  const collective = data?.account;
  const [applyToHost] = useMutation<ApplyToHostFromSettingsMutation, ApplyToHostFromSettingsMutationVariables>(
    applyToHostMutation,
  );
  const [removeHost] = useMutation<RemoveHostFromSettingsMutation, RemoveHostFromSettingsMutationVariables>(
    removeHostMutation,
  );

  /**
   * Removes the account's host, or withdraws its pending application, with the `removeHost` mutation of GraphQL v2.
   * Resolves once the queries that hold the host are refetched; rejects (after showing a toast) if it fails.
   */
  const handleRemoveHost = async (accountLegacyId: number) => {
    setState({ ...state, status: 'loading' });
    try {
      await removeHost({
        variables: { account: { legacyId: accountLegacyId } },
        refetchQueries: [
          { query: accountSettingsQuery, variables: { slug: account!.slug } },
          { query: adminPanelQuery, variables: { slug: account!.slug } },
        ],
        awaitRefetchQueries: true,
        // The HOST membership and the application are gone: make the (now unmounted) queries that list them refetch
        update: (cache, { data }) => {
          const accountCacheId = data?.removeHost && cache.identify(data.removeHost);
          if (accountCacheId) {
            cache.evict({ id: accountCacheId, fieldName: 'members' });
            cache.evict({ id: accountCacheId, fieldName: 'hostApplicationRequests' });
            cache.gc();
          }
        },
      });
      setState({ ...state, status: null, result: { error: null } });
      toast({
        variant: 'success',
        message: <FormattedMessage id="Settings.Updated" defaultMessage="Settings updated." />,
      });
    } catch (err) {
      const errorMsg = getErrorFromGraphqlException(err).message || (
        <FormattedMessage id="Settings.Updated.Fail" defaultMessage="Update failed." />
      );
      toast({ variant: 'error', message: errorMsg });
      setState({ ...state, status: null, result: { error: errorMsg } });
      throw err;
    }
  };

  /**
   * Makes the account apply to one of the hosts of the user with the `applyToHost` mutation of GraphQL v2: as an admin
   * of the host, the user has the application approved at once. Rejects (after showing a toast) if it fails.
   */
  const handleApplyToHost = async (accountLegacyId: number, hostLegacyId: number) => {
    setState({ ...state, status: 'loading' });
    try {
      await applyToHost({
        variables: { collective: { legacyId: accountLegacyId }, host: { legacyId: hostLegacyId } },
        // The new host is only in the refetched account: wait for it before confirming
        refetchQueries: [
          { query: adminPanelQuery, variables: { slug: account!.slug } },
          { query: accountSettingsQuery, variables: { slug: account!.slug } },
        ],
        awaitRefetchQueries: true,
        update: (cache, { data }) => {
          const accountCacheId = data?.applyToHost && cache.identify(data.applyToHost);
          if (accountCacheId) {
            cache.evict({ id: accountCacheId, fieldName: 'members' });
            cache.evict({ id: accountCacheId, fieldName: 'hostApplicationRequests' });
            cache.gc();
          }
        },
      });
      setState({ ...state, status: 'saved', result: { error: null } });
      setTimeout(() => {
        setState({ ...state, status: null });
      }, 3000);
      toast({
        variant: 'success',
        message: <FormattedMessage id="Settings.Updated" defaultMessage="Settings updated." />,
      });
    } catch (err) {
      const errorMsg = getErrorFromGraphqlException(err).message || (
        <FormattedMessage id="Settings.Updated.Fail" defaultMessage="Update failed." />
      );
      toast({ variant: 'error', message: errorMsg });
      setState({ ...state, status: null, result: { error: errorMsg } });
      throw err;
    }
  };

  if (loading) {
    return <Loading />;
  } else if (!collective) {
    return null;
  }

  return (
    <SettingsForm
      collective={collective}
      host={'host' in account! ? account.host : undefined}
      account={account!}
      LoggedInUser={LoggedInUser!} // the collective is only loaded for a logged in user
      onApplyToHost={handleApplyToHost}
      onRemoveHost={handleRemoveHost}
      status={state.status}
      section={section}
    />
  );
};

export default AccountSettings;
