import React from 'react';
import { gql, useQuery } from '@apollo/client';
import { ArrowRightLeftIcon, EllipsisVertical, Plus, Settings } from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { integer } from '../../../../lib/filters/schemas';
import type {
  Host,
  OffPlatformConnectionsQuery,
  OffPlatformConnectionsQueryVariables,
  TransactionsImport,
} from '../../../../lib/graphql/types/v2/graphql';
import { usePlaidConnectDialog } from '../../../../lib/hooks/usePlaidConnectDialog';
import useQueryFilter from '../../../../lib/hooks/useQueryFilter';
import { transactionImportListFieldsFragment } from './lib/graphql';
import { FEATURES, requiresUpgrade } from '@/lib/allowed-features';
import { getOffPlatformTransactionsRoute } from '@/lib/url-helpers';

import { getI18nLink } from '@/components/I18nFormatters';
import Link from '@/components/Link';
import { UpgradePlanCTA } from '@/components/platform-subscriptions/UpgradePlanCTA';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/DropdownMenu';

import MessageBoxGraphqlError from '../../../MessageBoxGraphqlError';
import { DataTable } from '../../../table/DataTable';
import { Button } from '../../../ui/Button';
import { useToast } from '../../../ui/useToast';
import { DashboardContext } from '../../DashboardContext';
import DashboardHeader from '../../DashboardHeader';
import { Pagination } from '../../filters/Pagination';

import { NewOffPlatformTransactionsConnection } from './NewOffPlatformTransactionsConnection';
import { TransactionImportLastSyncAtBadge } from './TransactionImportLastSyncAtBadge';
import { TransactionImportStatusBadge } from './TransactionImportStatusBadge';
import TransactionsImportSettingsModal from './TransactionsImportSettingsModal';

const NB_IMPORTS_DISPLAYED = 20;

const schema = z.object({
  limit: integer.default(NB_IMPORTS_DISPLAYED),
  offset: integer.default(0),
});

export const offPlatformConnectionsQuery = gql`
  query OffPlatformConnections($accountSlug: String!, $limit: Int, $offset: Int) {
    host(slug: $accountSlug) {
      id
      slug
      location {
        country
      }
      transactionsImports(limit: $limit, offset: $offset, type: [PLAID, GOCARDLESS]) {
        totalCount
        limit
        offset
        nodes {
          id
          ...TransactionImportListFields
        }
      }
    }
  }
  ${transactionImportListFieldsFragment}
`;

export const OffPlatformConnections = ({
  accountSlug,
}: {
  accountSlug: string;
  account?: unknown;
  subpath?: string[];
  isDashboard?: boolean;
}) => {
  const intl = useIntl();
  const { toast } = useToast();
  const router = useRouter();
  const { account } = React.useContext(DashboardContext);
  const isUpgradeRequired = requiresUpgrade(account, FEATURES.OFF_PLATFORM_TRANSACTIONS);
  const queryFilter = useQueryFilter({ schema, filters: {} });
  const [importsWithSyncRequest, setImportsWithSyncRequest] = React.useState<Set<string>>(() => new Set());
  const [selectedImportId, setSelectedImportId] = React.useState<string | null>(null);
  const [showNewConnectionDialog, setShowNewConnectionDialog] = React.useState(false);
  const { data, loading, refetch, error, startPolling, stopPolling } = useQuery<
    OffPlatformConnectionsQuery,
    OffPlatformConnectionsQueryVariables
  >(offPlatformConnectionsQuery, {
    variables: { accountSlug, ...queryFilter.variables },
    skip: isUpgradeRequired,
  });

  // Derive from query data so the modal reflects updates (e.g. `lastSyncAt`) while polling
  const selectedImport = React.useMemo(
    () =>
      selectedImportId ? data?.host?.transactionsImports?.nodes?.find(node => node!.id === selectedImportId) : null,
    [data, selectedImportId],
  );

  // Poll while a sync was requested or is still running server-side, so `lastSyncAt`/`isSyncing` stay up to date
  const hasSyncingImports = Boolean(data?.host?.transactionsImports?.nodes?.some(node => node!.isSyncing));
  const shouldPoll = importsWithSyncRequest.size > 0 || hasSyncingImports;
  React.useEffect(() => {
    if (shouldPoll) {
      startPolling(5_000);
      return () => stopPolling();
    }
  }, [shouldPoll, startPolling, stopPolling]);
  const onPlaidConnectSuccess = React.useCallback(
    async ({ transactionsImport }: { transactionsImport: Pick<TransactionsImport, 'id'> }) => {
      refetch();
      toast({
        variant: 'success',
        title: intl.formatMessage({ defaultMessage: 'Connection succeeded', id: 'qQo6HF' }),
        message: intl.formatMessage({
          defaultMessage: 'It might take a few minutes to import your transactions.',
          id: 'YZGI7N',
        }),
      });

      router.push(getOffPlatformTransactionsRoute(accountSlug, transactionsImport.id));
    },
    [intl, toast, accountSlug, refetch, router],
  );
  const onPlaidUpdateSuccess = React.useCallback(
    ({ transactionsImport }: { transactionsImport: Pick<TransactionsImport, 'source'> }) => {
      toast({
        variant: 'success',
        title: intl.formatMessage(
          { defaultMessage: 'Connection "{name}" updated', id: 'QYlfKp' },
          { name: transactionsImport.source },
        ),
      });
    },
    [intl, toast],
  );
  const onPlaidDialogOpen = React.useCallback(() => {
    setSelectedImportId(null);
    setShowNewConnectionDialog(false);
  }, []);

  const plaidConnectDialog = usePlaidConnectDialog({
    // The hook is typed with the full schema type, the query selects what it reads
    host: data?.host as Host,
    onConnectSuccess: onPlaidConnectSuccess,
    onUpdateSuccess: onPlaidUpdateSuccess,
    onOpen: onPlaidDialogOpen,
  });

  const handleNewConnection = React.useCallback(() => {
    setShowNewConnectionDialog(true);
  }, []);

  const handlePlaidConnect = React.useCallback(() => {
    plaidConnectDialog.show();
  }, [plaidConnectDialog]);

  return (
    <div>
      <DashboardHeader
        title={<FormattedMessage defaultMessage="Connected Bank Accounts" id="qPhmMo" />}
        className="mb-6"
        description={
          <FormattedMessage
            defaultMessage="Link your bank accounts to reconcile <Link>off-platform transactions</Link>."
            id="5aZEOo"
            values={{
              Link: getI18nLink({
                as: Link,
                href: `/dashboard/${accountSlug}/off-platform-transactions`,
                color: 'inherit',
                textDecoration: 'underline',
              }),
            }}
          />
        }
        actions={
          <React.Fragment>
            <Button
              size="sm"
              variant="outline"
              onClick={handleNewConnection}
              disabled={!['idle', 'success'].includes(plaidConnectDialog.status) || isUpgradeRequired}
              loading={plaidConnectDialog.status === 'loading'}
            >
              <Plus size={16} />
              <FormattedMessage defaultMessage="New Connection" id="NRwiLl" />
            </Button>
          </React.Fragment>
        }
      />
      {isUpgradeRequired ? (
        <UpgradePlanCTA featureKey={FEATURES.OFF_PLATFORM_TRANSACTIONS} />
      ) : error ? (
        <MessageBoxGraphqlError error={error} />
      ) : (
        <div>
          <DataTable<TransactionsImport>
            loading={loading}
            // The table and the badges are typed with the full schema type, the query selects what they read
            data={data?.host?.transactionsImports?.nodes as TransactionsImport[]}
            columns={[
              {
                header: intl.formatMessage({ defaultMessage: 'Source', id: 'AddFundsModal.source' }),
                accessorKey: 'source',
              },
              {
                header: intl.formatMessage({ defaultMessage: 'Name', id: 'Fields.name' }),
                accessorKey: 'name',
              },
              {
                header: intl.formatMessage({ defaultMessage: 'Last sync', id: 'transactions.import.lastSync' }),
                accessorKey: 'lastSyncAt',
                cell: ({ row }) => {
                  const transactionsImport = row.original;
                  return <TransactionImportLastSyncAtBadge transactionsImport={transactionsImport} />;
                },
              },
              {
                header: intl.formatMessage({ defaultMessage: 'Status', id: 'transactions.import.status' }),
                accessorKey: 'status',
                cell: ({ row }) => <TransactionImportStatusBadge transactionsImport={row.original} />,
              },
              {
                header: intl.formatMessage({
                  defaultMessage: 'Actions',
                  id: 'CollectivePage.NavBar.ActionMenu.Actions',
                }),
                cell: ({ row }) => {
                  return (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="icon-xs" variant="ghost">
                          <EllipsisVertical size={16} />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent className="min-w-[180px]" align="end">
                        <DropdownMenuItem onClick={() => setSelectedImportId(row.original.id)}>
                          <Settings size={16} />
                          <FormattedMessage defaultMessage="Settings" id="Settings" />
                        </DropdownMenuItem>
                        <DropdownMenuItem asChild>
                          <Link
                            href={`/dashboard/${accountSlug}/off-platform-transactions?importIds=${row.original.publicId}`}
                          >
                            <ArrowRightLeftIcon size={16} />
                            <FormattedMessage defaultMessage="View transactions" id="DfQJQ6" />
                          </Link>
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  );
                },
              },
            ]}
          />
          <Pagination queryFilter={queryFilter} total={data?.host?.transactionsImports?.totalCount as number} />
        </div>
      )}
      {selectedImport && (
        <TransactionsImportSettingsModal
          hostId={data!.host!.id} // The selected import comes from this data
          // The modal is typed with the full schema type, the query selects what it reads
          transactionsImport={selectedImport as TransactionsImport}
          onOpenChange={() => setSelectedImportId(null)}
          plaidStatus={plaidConnectDialog.status}
          showPlaidDialog={plaidConnectDialog.show}
          isOpen={true}
          hasRequestedSync={importsWithSyncRequest.has(selectedImport.id)}
          setHasRequestedSync={hasRequestedSync => {
            setImportsWithSyncRequest(prev => {
              const newSet = new Set(prev);
              if (hasRequestedSync) {
                newSet.add(selectedImport.id);
              } else {
                newSet.delete(selectedImport.id);
              }

              return newSet;
            });
          }}
          onDelete={() => {
            setSelectedImportId(null);
            toast({
              variant: 'success',
              title: intl.formatMessage({ defaultMessage: 'Connection deleted', id: 'BOy+bE' }),
            });
          }}
          onArchived={() => {
            setSelectedImportId(null);
            toast({
              variant: 'success',
              title: intl.formatMessage({ defaultMessage: 'Connection archived', id: 'jZM4f3' }),
            });
          }}
        />
      )}
      {showNewConnectionDialog && (
        <NewOffPlatformTransactionsConnection
          isOpen
          onOpenChange={setShowNewConnectionDialog}
          onPlaidConnect={handlePlaidConnect}
          // `showNewConnectionDialog` is only set once the host is loaded
          hostCountry={data!.host!.location?.country as string}
          hostId={data!.host!.id}
        />
      )}
    </div>
  );
};
