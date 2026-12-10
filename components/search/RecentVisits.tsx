import React, { useCallback } from 'react';
import { gql, useQuery } from '@apollo/client';
import { useRouter } from 'next/router';
import { useIntl } from 'react-intl';

import type {
  AccountResultQuery,
  ExpenseResultQuery,
  HostApplicationResultQuery,
  OrderResultQuery,
  SearchAccountFieldsFragment,
  SearchExpenseFieldsFragment,
  SearchHostApplicationFieldsFragment,
  SearchOrderFieldsFragment,
  SearchTransactionFieldsFragment,
  SearchUpdateFieldsFragment,
  TransactionResultQuery,
  UpdateResultQuery,
} from '@/lib/graphql/types/v2/graphql';

import Link from '@/components/Link';

import { CommandGroup } from '../ui/Command';

import { AccountResult } from './result/AccountResult';
import { ExpenseResult } from './result/ExpenseResult';
import { HostApplicationResult } from './result/HostApplicationResult';
import { LoadingResult } from './result/LoadingResult';
import { OrderResult } from './result/OrderResult';
import { TransactionResult } from './result/TransactionResult';
import { UpdateResult } from './result/UpdateResult';
import { SearchEntity } from './filters';
import { useGetLinkProps } from './lib';
import {
  searchAccountFieldsFragment,
  searchExpenseFieldsFragment,
  searchHostApplicationFieldsFragment,
  searchOrderFieldsFragment,
  searchTransactionFieldsFragment,
  searchUpdateFieldsFragment,
} from './queries';
import { SearchCommandItem } from './SearchCommandItem';
import { type PageVisit, useRecentlyVisited } from './useRecentlyVisited';

const entities = {
  [SearchEntity.ACCOUNTS]: {
    query: gql`
      query AccountResult($id: String, $imageHeight: Int) {
        account(id: $id) {
          id
          ...SearchAccountFields
        }
      }
      ${searchAccountFieldsFragment}
    `,
    Component: ({ data }: { data: SearchAccountFieldsFragment }) => {
      return <AccountResult account={data} />;
    },
    pickData: (data: AccountResultQuery) => data.account!, // Only called once the query has returned data
  },
  [SearchEntity.EXPENSES]: {
    query: gql`
      query ExpenseResult($id: String, $imageHeight: Int) {
        expense(expense: { id: $id }) {
          id
          ...SearchExpenseFields
        }
      }
      ${searchExpenseFieldsFragment}
    `,
    Component: ({ data }: { data: SearchExpenseFieldsFragment }) => <ExpenseResult expense={data} />,
    pickData: (data: ExpenseResultQuery) => data.expense!, // Only called once the query has returned data
  },
  [SearchEntity.HOST_APPLICATIONS]: {
    query: gql`
      query HostApplicationResult($id: String, $imageHeight: Int) {
        hostApplication(hostApplication: { id: $id }) {
          id
          ...SearchHostApplicationFields
        }
      }
      ${searchHostApplicationFieldsFragment}
    `,
    Component: ({ data }: { data: SearchHostApplicationFieldsFragment }) => (
      <HostApplicationResult hostApplication={data} />
    ),
    pickData: (data: HostApplicationResultQuery) => data.hostApplication!, // Only called once the query has returned data
  },
  [SearchEntity.ORDERS]: {
    query: gql`
      query OrderResult($id: String, $imageHeight: Int) {
        order(order: { id: $id }) {
          id
          ...SearchOrderFields
        }
      }
      ${searchOrderFieldsFragment}
    `,
    Component: ({ data }: { data: SearchOrderFieldsFragment }) => <OrderResult order={data} />,
    pickData: (data: OrderResultQuery) => data.order!, // Only called once the query has returned data
  },
  [SearchEntity.TRANSACTIONS]: {
    query: gql`
      query TransactionResult($id: String, $imageHeight: Int) {
        transaction(transaction: { id: $id }) {
          id
          ...SearchTransactionFields
        }
      }
      ${searchTransactionFieldsFragment}
    `,
    Component: ({ data }: { data: SearchTransactionFieldsFragment }) => <TransactionResult transaction={data} />,
    pickData: (data: TransactionResultQuery) => data.transaction!, // Only called once the query has returned data
  },
  [SearchEntity.UPDATES]: {
    query: gql`
      query UpdateResult($id: String, $imageHeight: Int) {
        update(id: $id) {
          id
          ...SearchUpdateFields
        }
      }
      ${searchUpdateFieldsFragment}
    `,
    Component: ({ data }: { data: SearchUpdateFieldsFragment }) => <UpdateResult update={data} />,
    pickData: (data: UpdateResultQuery) => data.update!, // Only called once the query has returned data
  },
};

function RecentVisit({
  entity,
  id,
  setOpen,
  removeFromRecent,
}: {
  entity: PageVisit['entity'];
  id: string;
  setOpen: (open: boolean) => void;
  removeFromRecent: (id: string) => void;
}) {
  const router = useRouter();
  const { getLinkProps } = useGetLinkProps();

  const { query, pickData } = entities[entity];
  // Each entity's component renders the node returned by its own `pickData`
  const Component = entities[entity].Component as React.ComponentType<{ data: ReturnType<typeof pickData> }>;
  const { data, loading, error } = useQuery(query, { variables: { imageHeight: 72, id } });

  const linkProps = data && !error ? getLinkProps({ entity, data: pickData(data) }) : null;

  const handleDelete = useCallback(() => {
    removeFromRecent(id);
  }, [removeFromRecent, id]);

  const handleSelect = useCallback(() => {
    if (linkProps) {
      router.push(linkProps.href);
      setOpen(false);
      linkProps.onClick?.();
    }
  }, [router, setOpen, linkProps]);

  if (loading) {
    return <LoadingResult />;
  }
  if (data && !error && linkProps) {
    return (
      <SearchCommandItem onSelect={handleSelect} onDelete={handleDelete}>
        <Link href={linkProps.href} className="block w-full">
          <Component data={pickData(data)} />
        </Link>
      </SearchCommandItem>
    );
  }
  return null;
}

export function RecentVisits({
  queryFilter,
  input,
  setOpen,
}: {
  queryFilter: { values: { entity?: SearchEntity } };
  input: string;
  setOpen: (open: boolean) => void;
}) {
  const intl = useIntl();
  const { recentlyVisited, removeFromRecent } = useRecentlyVisited();

  if (recentlyVisited.length > 0 && input === '' && queryFilter.values.entity === SearchEntity.ALL) {
    return (
      <CommandGroup heading={intl.formatMessage({ defaultMessage: 'Recent', id: 'rrfdNu' })}>
        {recentlyVisited.map(recentVisit => (
          <RecentVisit
            key={recentVisit.id}
            entity={recentVisit.entity}
            id={recentVisit.id}
            setOpen={setOpen}
            removeFromRecent={removeFromRecent}
          />
        ))}
      </CommandGroup>
    );
  }
}
