import React from 'react';
import { useLazyQuery, useQuery } from '@apollo/client';
import { defineMessage } from 'react-intl';
import { z } from 'zod';

import type { FilterComponentProps, FilterConfig } from '../../../lib/filters/filter-types';
import { gql } from '../../../lib/graphql/helpers';
import type {
  Account,
  AccountFilterQuery,
  AccountFilterQueryVariables,
  AccountHoverCardFieldsFragment,
  HostsFilterSearchQuery,
  HostsFilterSearchQueryVariables,
} from '../../../lib/graphql/types/v2/graphql';
import { OrderByFieldType, OrderDirection } from '../../../lib/graphql/types/v2/graphql';

import { AccountHoverCard, accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import Avatar from '../../Avatar';

import { accountFilterQuery } from './AccountFilter';
import ComboSelectFilter from './ComboSelectFilter';

const hostsFilterSearchQuery = gql`
  query HostsFilterSearch($searchTerm: String, $orderBy: OrderByInput) {
    accounts(searchTerm: $searchTerm, isHost: true, orderBy: $orderBy) {
      nodes {
        id
        ...AccountHoverCardFields
      }
    }
  }
  ${accountHoverCardFieldsFragment}
`;

const AccountRenderer = ({
  account,
  inOptionsList,
}: {
  account: Partial<AccountHoverCardFieldsFragment> & {
    slug: Account['slug'];
  };
  inOptionsList?: boolean; // For positioning the HoverCard to the right to prevent blocking options list
}) => {
  const { data } = useQuery<AccountFilterQuery, AccountFilterQueryVariables>(accountFilterQuery, {
    variables: { slug: account.slug },
    fetchPolicy: 'cache-first',

    // skip query if there is already a field from the hover card data (such as description),
    // to prevent fetching all accounts when used in the combo select filter that already queries for these fields
    skip: !!account.description && !!account.type,
  });

  const trigger = (
    <div className="flex h-full w-full max-w-48 items-center justify-between gap-2 overflow-hidden">
      <Avatar collective={account} radius={20} />
      <div className="relative flex flex-1 items-center justify-between gap-1 overflow-hidden">
        <span className="truncate">{account.name ?? account.slug}</span>
      </div>
    </div>
  );

  if (!data?.account) {
    return trigger;
  }

  return (
    <AccountHoverCard
      account={data.account}
      {...(inOptionsList && { hoverCardContentProps: { side: 'right', sideOffset: 24 } })}
      trigger={trigger}
    />
  );
};

const schema = z.string().optional();

export const hostsFilter: FilterConfig<z.infer<typeof schema>> = {
  schema,
  toVariables: (value, key) => ({ [key]: { slug: value } }),
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Host', id: 'Member.Role.HOST' }),
    Component: HostsFilter,
    valueRenderer: ({ value, meta, ...props }) => (
      // Value renderers only get set values
      <AccountRenderer account={{ slug: value! }} inOptionsList={meta?.inOptionsList} {...props} />
    ),
  },
};

type SearchResultNode = NonNullable<NonNullable<HostsFilterSearchQuery['accounts']['nodes']>[number]>;

const resultNodeToOption = (account: SearchResultNode) => ({
  label: <AccountRenderer account={account} inOptionsList />,
  keywords: [account.name],
  value: account.slug,
});

function HostsFilter({ ...props }: FilterComponentProps<z.infer<typeof schema>, object>) {
  const [options, setOptions] = React.useState<{ label: React.ReactNode; value: string }[]>([]);

  const [search, { loading, data }] = useLazyQuery<HostsFilterSearchQuery, HostsFilterSearchQueryVariables>(
    hostsFilterSearchQuery,
    {
      fetchPolicy: 'cache-first',
      notifyOnNetworkStatusChange: true,
    },
  );

  const searchFunc = React.useCallback(
    (searchTerm: string) => {
      search({
        variables: {
          searchTerm,
          ...(!searchTerm && { orderBy: { field: OrderByFieldType.ACTIVITY, direction: OrderDirection.DESC } }),
        },
      });
    },
    [search],
  );

  React.useEffect(() => {
    if (!loading) {
      // The API returns no `null` list or nodes
      setOptions(data?.accounts?.nodes!.map(node => resultNodeToOption(node!)) || []);
    }
  }, [loading, data]);

  return <ComboSelectFilter options={options} loading={loading} searchFunc={searchFunc} {...props} />;
}
