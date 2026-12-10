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
  AccountFilterSearchQuery,
  AccountFilterSearchQueryVariables,
  AccountHoverCardFieldsFragment,
} from '../../../lib/graphql/types/v2/graphql';

import { AccountHoverCard, accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import Avatar from '../../Avatar';

import ComboSelectFilter from './ComboSelectFilter';

export const accountFilterQuery = gql`
  query AccountFilter($slug: String!) {
    account(slug: $slug) {
      id
      ...AccountHoverCardFields
    }
  }
  ${accountHoverCardFieldsFragment}
`;

const accountFilterSearchQuery = gql`
  query AccountFilterSearch($searchTerm: String) {
    accounts(searchTerm: $searchTerm) {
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

export const accountFilter: FilterConfig<z.infer<typeof schema>> = {
  schema,
  toVariables: (value, key) => ({ [key]: { slug: value } }),
  filter: {
    labelMsg: defineMessage({ defaultMessage: 'Account', id: 'TwyMau' }),
    Component: AccountFilter,
    // Value renderers only get set values
    valueRenderer: ({ value, ...props }) => <AccountRenderer account={{ slug: value! }} {...props} />,
  },
};

type SearchResultNode = NonNullable<NonNullable<AccountFilterSearchQuery['accounts']['nodes']>[number]>;

const resultNodeToOption = (account: SearchResultNode) => ({
  label: <AccountRenderer account={account} inOptionsList />,
  value: account.slug,
});

/**
 * A generic account filter, that searches across all accounts on the platform.
 */
function AccountFilter({
  ...props
}: FilterComponentProps<
  z.infer<typeof schema>,
  { hostSlug: string; hostedAccounts?: Partial<AccountHoverCardFieldsFragment>[] }
>) {
  const [options, setOptions] = React.useState<{ label: React.ReactNode; value: string }[]>();

  const [search, { loading, data }] = useLazyQuery<AccountFilterSearchQuery, AccountFilterSearchQueryVariables>(
    accountFilterSearchQuery,
    {
      variables: {},
      fetchPolicy: 'cache-first',
      notifyOnNetworkStatusChange: true,
    },
  );

  const searchFunc = async (searchTerm: string) => {
    if (!searchTerm) {
      setOptions([]);
    } else {
      search({ variables: { searchTerm } });
    }
  };

  React.useEffect(() => {
    if (!loading) {
      // The API returns no `null` list or nodes
      setOptions(data?.accounts?.nodes!.map(node => resultNodeToOption(node!)) || []);
    }
  }, [loading, data]);

  return <ComboSelectFilter options={options} loading={loading} searchFunc={searchFunc} {...props} />;
}
