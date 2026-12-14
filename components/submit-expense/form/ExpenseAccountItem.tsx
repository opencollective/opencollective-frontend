import React from 'react';
import { gql, useQuery } from '@apollo/client';
import { FormattedMessage, useIntl } from 'react-intl';

import { type AccountItemQuery, type AccountItemQueryVariables } from '../../../lib/graphql/types/v2/graphql';
import { AccountType } from '../../../lib/graphql/types/v2/graphql';
import formatCollectiveType from '../../../lib/i18n/collective-type';
import { cn } from '../../../lib/utils';

import { Skeleton } from '@/components/ui/Skeleton';

import { AccountHoverCard, accountHoverCardFieldsFragment } from '../../AccountHoverCard';
import Avatar from '../../Avatar';
import MessageBoxGraphqlError from '../../MessageBoxGraphqlError';

type ExpenseAccountItemProps = {
  className?: string;
  showAdmins?: boolean;
} & (
  | {
      slug: string;
      className?: string;
    }
  | {
      account: AccountItemQuery['account'];
    }
);

export function ExpenseAccountItem(props: ExpenseAccountItemProps) {
  const intl = useIntl();
  const query = useQuery<AccountItemQuery, AccountItemQueryVariables>(
    gql`
      query AccountItem($slug: String!, $showAdmins: Boolean!) {
        account(slug: $slug) {
          id
          legacyId
          slug
          name
          type
          imageUrl

          admins: members(role: ADMIN) @include(if: $showAdmins) {
            totalCount
            nodes {
              id
              account {
                id
                type
                slug
                name
                imageUrl
                ...AccountHoverCardFields
                emails
              }
            }
          }

          ... on AccountWithParent {
            parent {
              id
              legacyId
              slug
            }
          }
        }
      }
      ${accountHoverCardFieldsFragment}
    `,
    {
      variables: {
        // The query is skipped when there is no slug
        slug: 'slug' in props ? props.slug : null!,
        showAdmins: !!props.showAdmins,
      },
      skip: 'account' in props,
    },
  );

  const account = query.data?.account || ('account' in props ? props.account : null);

  if (query.loading) {
    return <Skeleton className="h-6 w-full" />;
  } else if (query.error) {
    return <MessageBoxGraphqlError error={query.error} />;
  } else if (!account) {
    return null;
  }

  return (
    <div className={cn('flex w-full min-w-0 items-center gap-2', props.className)}>
      <div>
        <Avatar collective={account} radius={24} />
      </div>
      <div className="flex min-w-0 grow flex-col gap-0.5" data-testid="expense-account-item">
        <div className="w-full max-w-full min-w-0 truncate font-medium">{account.name}</div>
        <div className="max-w-96 truncate text-muted-foreground">
          {'parent' in account && account.parent ? (
            <FormattedMessage
              defaultMessage="{childAccountType, select, EVENT {An event} PROJECT {A project} other {an account}} by {parentAccount}"
              id="Xp9G7Y"
              values={{
                childAccountType: account.type,
                parentAccount: `@${account.parent.slug}`,
              }}
            />
          ) : account.type === AccountType.VENDOR ? (
            formatCollectiveType(intl, account.type, 1)
          ) : (
            `@${account.slug}`
          )}
        </div>
      </div>
      {props.showAdmins && (
        <div className="flex items-center -space-x-1">
          {account?.admins?.nodes &&
            account.admins.nodes.slice(0, 3).map(admin => (
              <AccountHoverCard
                key={admin!.id}
                account={admin!.account}
                trigger={
                  <span>
                    <Avatar collective={admin!.account} radius={24} />
                  </span>
                }
              />
            ))}
          {(account?.admins?.totalCount ?? 0) > 3 && (
            <div className="pl-2 text-slate-600">+{account!.admins!.totalCount! - 3}</div>
          )}
        </div>
      )}
    </div>
  );
}
