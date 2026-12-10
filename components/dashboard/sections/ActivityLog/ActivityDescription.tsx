import React from 'react';
import { clsx } from 'clsx';
import { capitalize } from 'lodash-es';
import type { IntlShape, MessageDescriptor } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';

import type { Activity, Conversation, Expense, Order, Update } from '../../../../lib/graphql/types/v2/graphql';
import { ActivityDescriptionI18n } from '../../../../lib/i18n/activities';
import formatCollectiveType from '../../../../lib/i18n/collective-type';
import formatMemberRole from '../../../../lib/i18n/member-role';
import { getCollectivePageRoute } from '../../../../lib/url-helpers';

import FormattedMoneyAmount from '../../../FormattedMoneyAmount';
import Link from '../../../Link';
import LinkCollective from '../../../LinkCollective';
import LinkExpense from '../../../LinkExpense';

const ResourceTag = ({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) => (
  <div
    className={clsx(
      'inline-block min-w-16 truncate rounded-full bg-muted px-2 py-0.5 text-sm',
      disabled ? 'text-muted-foreground' : 'hover:underline',
    )}
  >
    {children}
  </div>
);

type LinkedAccount = React.ComponentProps<typeof LinkCollective>['collective'];

/** The activity fields read to describe it. Callers select different subsets of them, so all are optional. */
export type ActivityForDisplay = {
  type?: string;
  data?: Activity['data'];
  isSystem?: boolean;
  individual?: LinkedAccount;
  fromAccount?: LinkedAccount;
  account?: (NonNullable<LinkedAccount> & { parent?: LinkedAccount }) | null;
  host?: LinkedAccount;
  expense?:
    | (Partial<Pick<Expense, 'id' | 'legacyId' | 'description'>> & {
        amountV2?: Partial<Expense['amountV2']> | null;
        payee?: LinkedAccount;
        account?: LinkedAccount;
      })
    | null;
  order?:
    | (Partial<Pick<Order, 'legacyId' | 'description'>> & {
        toAccount?: Parameters<typeof getCollectivePageRoute>[0];
      })
    | null;
  update?: Partial<Pick<Update, 'slug' | 'title'>> | null;
  conversation?: Partial<Pick<Conversation, 'id' | 'slug' | 'title'>> | null;
};

export const getActivityVariables = (
  intl: IntlShape,
  activity: ActivityForDisplay,
  options?: {
    onClickExpense?: (id: number) => void;
  },
) => ({
  expenseDescription: activity.expense?.description,
  updateTitle: activity.update?.title,
  conversationTitle: activity.conversation?.title,
  hasParent: Boolean(activity.account?.parent),
  Individual: () => (
    <LinkCollective
      collective={activity.individual}
      withHoverCard
      className="font-medium hover:underline"
      truncateNameLength={30}
      hoverCardProps={{
        includeAdminMembership: {
          hostSlug: activity.host?.slug as string | undefined,
          accountSlug: activity.account?.slug as string | undefined,
        },
      }}
    />
  ),
  IndividualOrAccount: () => (
    <LinkCollective
      collective={activity.individual || activity.account}
      withHoverCard
      truncateNameLength={30}
      className="font-medium hover:underline"
      {...(activity.individual && {
        hoverCardProps: {
          includeAdminMembership: {
            hostSlug: activity.host?.slug as string | undefined,
            accountSlug: activity.account?.slug as string | undefined,
          },
        },
      })}
    />
  ),
  FromAccount: () => (
    <LinkCollective
      collective={activity.fromAccount}
      truncateNameLength={30}
      withHoverCard
      className="font-medium hover:underline"
    />
  ),
  Account: () => (
    <LinkCollective
      collective={activity.account}
      truncateNameLength={30}
      withHoverCard
      className="font-medium hover:underline"
    />
  ),
  AccountType: () => formatCollectiveType(intl, activity.account?.type || 'COLLECTIVE'),
  AccountParent: () => (
    <LinkCollective
      collective={activity.account?.parent}
      truncateNameLength={30}
      withHoverCard
      className="font-medium hover:underline"
    />
  ),
  Amount: (msg: React.ReactNode) => {
    if (!activity.expense) {
      return msg;
    }

    return (
      <FormattedMoneyAmount
        // Queries whose messages show an amount select `amountV2`
        amount={activity.expense.amountV2!.valueInCents}
        currency={activity.expense.amountV2!.currency}
        precision={2}
      />
    );
  },
  Payee: (msg: React.ReactNode) =>
    !activity.expense ? (
      msg
    ) : (
      <LinkCollective
        collective={activity.expense.payee}
        truncateNameLength={30}
        withHoverCard
        className="font-medium hover:underline"
      />
    ),
  Expense: (msg: React.ReactNode) =>
    !activity.expense ? (
      <ResourceTag disabled>
        <FormattedMessage defaultMessage="Deleted expense" id="tt1zRa" />
      </ResourceTag>
    ) : (
      <ResourceTag>
        <LinkExpense
          // Activity queries select the expense account with its slug and type
          collective={activity.expense.account as React.ComponentProps<typeof LinkExpense>['collective']}
          expense={activity.expense}
          title={activity.expense.description}
          // `LinkExpense` passes `legacyId` (a number) when the expense has one, which activity expenses do
          onClick={options?.onClickExpense as (expenseId: string | number) => void}
        >
          {msg || `#${activity.expense.legacyId}`}
        </LinkExpense>
      </ResourceTag>
    ),
  Host: () => (
    <LinkCollective
      collective={activity.host}
      truncateNameLength={30}
      withHoverCard
      className="font-medium hover:underline"
    />
  ),
  Vendor: () => (
    <LinkCollective
      collective={activity.data?.vendor}
      truncateNameLength={30}
      withHoverCard
      className="font-medium hover:underline"
    />
  ),
  CommentEntity: () => {
    if (activity.expense) {
      return (
        <ResourceTag>
          <LinkExpense
            collective={activity.expense.account as React.ComponentProps<typeof LinkExpense>['collective']}
            expense={activity.expense}
            title={activity.expense.description}
            className="text-slate-800"
          >
            <FormattedMessage id="Expense" defaultMessage="Expense" /> #{activity.expense.legacyId}
          </LinkExpense>
        </ResourceTag>
      );
    } else {
      // We're not yet linking conversations & updates to comments in the activity table
      return (
        <LinkCollective
          collective={activity.account}
          truncateNameLength={30}
          withHoverCard
          className="font-medium hover:underline"
        />
      );
    }
  },
  Order: (msg: React.ReactNode) =>
    !activity.order ? (
      msg
    ) : (
      <ResourceTag>
        <Link
          href={`${getCollectivePageRoute(activity.order.toAccount)}/contributions/${activity.order.legacyId}`}
          title={activity.order.description as string | undefined}
        >
          {msg} #{activity.order.legacyId}
        </Link>
      </ResourceTag>
    ),
  Update: (msg: React.ReactNode) =>
    !activity.update ? (
      msg
    ) : (
      <ResourceTag>
        <Link
          href={`${getCollectivePageRoute(activity.account)}/updates/${activity.update.slug}`}
          title={activity.update.title}
        >
          {msg}
        </Link>
      </ResourceTag>
    ),
  Conversation: (msg: React.ReactNode) =>
    !activity.conversation ? (
      msg
    ) : (
      <ResourceTag>
        <Link
          href={`${getCollectivePageRoute(activity.account)}/conversations/${activity.conversation.slug}-${activity.conversation.id}`}
          title={activity.conversation.title}
        >
          {msg}
        </Link>
      </ResourceTag>
    ),
  MemberRole: () => {
    if (activity.data?.member?.role) {
      return formatMemberRole(intl, activity.data.member.role);
    } else if (activity.data?.invitation?.role) {
      return formatMemberRole(intl, activity.data.invitation.role);
    } else {
      return 'member';
    }
  },
});

interface ActivityDescriptionProps {
  activity: ActivityForDisplay & { type: string };
}

const ActivityDescription = ({ activity }: ActivityDescriptionProps) => {
  const intl = useIntl();

  const message = ActivityDescriptionI18n[activity.type as keyof typeof ActivityDescriptionI18n];
  if (!message) {
    return capitalize(activity.type.replaceAll('_', ' '));
  }

  return intl.formatMessage(message as MessageDescriptor, getActivityVariables(intl, activity));
};

export default ActivityDescription;
