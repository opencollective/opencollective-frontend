import React from 'react';
import { gql, useQuery } from '@apollo/client';
import { clsx } from 'clsx';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import { type AccountHoverCardFieldsFragment, MemberRole } from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import type LoggedInUser from '../../lib/LoggedInUser';
import { cn } from '@/lib/utils';

import { AccountHoverCard } from '../AccountHoverCard';
import Avatar from '../Avatar';
import DateTime from '../DateTime';
import Image from '../Image';
import Link from '../Link';
import { Alert, AlertDescription } from '../ui/Alert';
import { Button } from '../ui/Button';

import DeclineExpenseInviteButton from './DeclineExpenseInviteButton';

type ExpenseInviteWelcomeProps = {
  className?: string;
  expense: {
    id: string;
    legacyId: number;
    createdAt: Date;
    createdByAccount?: AccountHoverCardFieldsFragment;
    draft?: {
      recipientNote?: string;
      payee?: { slug?: string; name?: string };
    };
    permissions: {
      canDeclineExpenseInvite?: boolean;
    };
  };
  draftKey?: string;
  onExpenseInviteDeclined?: () => void;
  onContinueSubmissionClick?: () => void;
};

export const expenseInvitePayeeAccountQuery = gql`
  query ExpenseInvitePayeeAccount($slug: String!) {
    account(slug: $slug) {
      id
      slug
      name
      ... on AccountWithParent {
        parent {
          id
          slug
        }
      }
      ... on AccountWithHost {
        host {
          id
          slug
        }
      }
    }
  }
`;

type InvitePayeeAccount = {
  slug: string;
  parent?: { slug: string } | null;
  host?: { slug: string } | null;
};

/**
 * Mirrors the API check in `submitExpenseDraft` (`isAdminOfCollectiveOrHost`): admins of the account,
 * of its parent or of its fiscal host can submit a draft addressed to an existing account.
 */
export const canSubmitDraftAsPayee = (user: LoggedInUser, account: InvitePayeeAccount): boolean => {
  if (!user || !account) {
    return false;
  }

  return (
    user.isSelf(account) ||
    user.hasRole(MemberRole.ADMIN, account) ||
    Boolean(account.parent && user.hasRole(MemberRole.ADMIN, account.parent)) ||
    Boolean(account.host && user.hasRole(MemberRole.ADMIN, account.host))
  );
};

enum InvitePayeeAccess {
  ALLOWED = 'ALLOWED',
  LOADING = 'LOADING',
  SIGN_IN_REQUIRED = 'SIGN_IN_REQUIRED',
  NOT_ADMIN = 'NOT_ADMIN',
}

/**
 * Drafts addressed to an existing account can only be submitted by one of its admins (see `submitExpenseDraft`
 * in the API). Drafts for new users/organizations can be completed by anyone who has the draft key.
 */
const useInvitePayeeAccess = (
  payeeSlug: string | undefined,
): { access: InvitePayeeAccess; accountName: string | undefined } => {
  const { LoggedInUser, loadingLoggedInUser } = useLoggedInUser();
  // Also fetched for logged-out visitors: drafts created from a slug don't store the payee's name
  const { data, loading, error } = useQuery(expenseInvitePayeeAccountQuery, {
    variables: { slug: payeeSlug },
    skip: !payeeSlug || loadingLoggedInUser,
  });

  const accountName = data?.account?.name;
  if (!payeeSlug) {
    return { access: InvitePayeeAccess.ALLOWED, accountName };
  } else if (loadingLoggedInUser) {
    return { access: InvitePayeeAccess.LOADING, accountName };
  } else if (!LoggedInUser) {
    return { access: InvitePayeeAccess.SIGN_IN_REQUIRED, accountName };
  } else if (LoggedInUser.collective?.slug === payeeSlug) {
    return { access: InvitePayeeAccess.ALLOWED, accountName };
  } else if (loading) {
    return { access: InvitePayeeAccess.LOADING, accountName };
  } else if (error || !data?.account) {
    // The account is private and can't be seen by the current user, so they're not one of its admins
    return { access: InvitePayeeAccess.NOT_ADMIN, accountName };
  } else {
    const canSubmit = canSubmitDraftAsPayee(LoggedInUser, data.account);
    return { access: canSubmit ? InvitePayeeAccess.ALLOWED : InvitePayeeAccess.NOT_ADMIN, accountName };
  }
};

export default function ExpenseInviteWelcome(props: ExpenseInviteWelcomeProps) {
  const router = useRouter();
  const draftPayee = props.expense.draft?.payee;
  const { access: payeeAccess, accountName } = useInvitePayeeAccess(
    props.onContinueSubmissionClick ? draftPayee?.slug : undefined,
  );
  const payeeName = <strong>{accountName || draftPayee?.name || draftPayee?.slug}</strong>;

  return (
    <div
      data-cy="expense-invite-welcome"
      className={clsx('items-start gap-4 border-l-4 border-blue-400 bg-blue-50 px-6 py-6 md:flex', props.className)}
    >
      <Image
        className="hidden object-contain md:block"
        alt=""
        src="/static/images/pidgeon.png"
        width={132}
        height={132}
      />
      <div className="grow">
        <div className="mb-2 text-lg font-bold">
          <FormattedMessage defaultMessage="You have been invited to submit an expense" id="wyn788" />
        </div>
        <div className="mb-2 text-sm">
          <FormattedMessage
            defaultMessage="Some details were pre-filled for you by the person who invited you. Make sure you double check all the information that was pre-filled and correct it if necessary. If you have any questions contact this person directly off-platform."
            id="5YI3tk"
          />
        </div>

        <ExpenseInviteRecipientNote className="my-6" expense={props.expense} />

        {payeeAccess === InvitePayeeAccess.SIGN_IN_REQUIRED && (
          <Alert variant="info" className="my-4">
            <AlertDescription>
              <FormattedMessage
                defaultMessage="This expense must be submitted by {account}. Please sign in as an admin of {account} to continue."
                id="EE3IJQ"
                values={{ account: payeeName }}
              />
            </AlertDescription>
          </Alert>
        )}
        {payeeAccess === InvitePayeeAccess.NOT_ADMIN && (
          <Alert variant="destructive" className="my-4">
            <AlertDescription>
              <FormattedMessage
                defaultMessage="This expense must be submitted by {account}, and you are not an admin of it. Please sign in with an account that administers {account}, or ask one of its admins to submit it."
                id="5Dipp6"
                values={{ account: payeeName }}
              />
            </AlertDescription>
          </Alert>
        )}

        {(props.expense.permissions.canDeclineExpenseInvite || props.onContinueSubmissionClick) && (
          <div className="mt-2 flex gap-2">
            {props.expense.permissions.canDeclineExpenseInvite && (
              <div>
                <DeclineExpenseInviteButton
                  onExpenseInviteDeclined={props.onExpenseInviteDeclined}
                  expense={props.expense}
                  draftKey={props.draftKey}
                />
              </div>
            )}
            {props.onContinueSubmissionClick && payeeAccess === InvitePayeeAccess.ALLOWED && (
              <Button size="sm" onClick={() => props.onContinueSubmissionClick()}>
                <FormattedMessage defaultMessage="Continue submission" id="rfhXwf" />
              </Button>
            )}
            {props.onContinueSubmissionClick && payeeAccess === InvitePayeeAccess.SIGN_IN_REQUIRED && (
              <Button size="sm" asChild>
                <Link href={{ pathname: '/signin', query: { next: router.asPath } }}>
                  <FormattedMessage id="signIn" defaultMessage="Sign In" />
                </Link>
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

type ExpenseInviteRecipientNoteProps = {
  className?: string;
  expense: {
    id: string;
    legacyId: number;
    createdAt: Date;
    createdByAccount?: AccountHoverCardFieldsFragment;
    draft?: {
      recipientNote?: string;
    };
    permissions: {
      canDeclineExpenseInvite?: boolean;
    };
  };
};

export function ExpenseInviteRecipientNote(props: ExpenseInviteRecipientNoteProps) {
  return (
    props.expense.draft?.recipientNote && (
      <div className={cn('space-y-3 rounded-lg border bg-background p-4', props.className)}>
        <div className="">
          <AccountHoverCard
            account={props.expense.createdByAccount}
            trigger={
              <div className="flex items-center gap-2 truncate">
                <Avatar collective={props.expense.createdByAccount} radius={32} />
                <div>
                  <div className="text-sm font-medium">{props.expense.createdByAccount.name}</div>
                  <div className="text-xs text-muted-foreground">
                    <DateTime value={props.expense.createdAt} />
                  </div>
                </div>
              </div>
            }
          />
        </div>

        <div className="text-sm">{props.expense.draft.recipientNote}</div>
      </div>
    )
  );
}
