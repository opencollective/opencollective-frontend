import React from 'react';
import { type ApolloError, gql, useQuery } from '@apollo/client';
import { clsx } from 'clsx';
import { useRouter } from 'next/router';
import { FormattedMessage } from 'react-intl';

import {
  AccountType,
  type ExpenseInvitePayeeAccountQuery,
  type ExpenseInvitePayeeAccountQueryVariables,
} from '../../lib/graphql/types/v2/graphql';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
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
    createdByAccount?: React.ComponentProps<typeof AccountHoverCard>['account'];
    draft?: {
      recipientNote?: string | null;
      payee?: { slug?: string | null; name?: string | null } | null;
    } | null;
    permissions: {
      canDeclineExpenseInvite?: boolean | null;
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
      type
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

enum InvitePayeeAccess {
  ALLOWED = 'ALLOWED',
  LOADING = 'LOADING',
  SIGN_IN_REQUIRED = 'SIGN_IN_REQUIRED',
  NOT_ADMIN = 'NOT_ADMIN',
  LOOKUP_FAILED = 'LOOKUP_FAILED',
}

/** A completed lookup that says the account is missing, or private and hidden from the current user */
const isAccountInaccessibleError = (error: ApolloError | undefined) =>
  Boolean(error?.graphQLErrors?.some(e => ['NotFound', 'Forbidden'].includes(e.extensions?.code as string)));

/**
 * Drafts addressed to an existing account can only be submitted by one of its admins, or by an admin of its
 * parent or fiscal host (`isAdminOfCollectiveOrHost` in the API's `submitExpenseDraft`). Drafts for new
 * users/organizations can be completed by anyone who has the draft key.
 *
 * Known gap: `Vendor` exposes neither `parent` nor `host` here, so a host admin completing a draft addressed to
 * one of the host's vendors is blocked even though the API would accept it. Vendors are not offered as invitees.
 */
const useInvitePayeeAccess = (payeeSlug: string | null | undefined) => {
  const { LoggedInUser, loadingLoggedInUser } = useLoggedInUser();
  // Also fetched for logged-out visitors: drafts created from a slug don't store the payee's name
  const { data, loading, error, refetch } = useQuery<
    ExpenseInvitePayeeAccountQuery,
    ExpenseInvitePayeeAccountQueryVariables
  >(expenseInvitePayeeAccountQuery, {
    // The query is skipped without a slug
    variables: { slug: payeeSlug! },
    skip: !payeeSlug || loadingLoggedInUser,
    notifyOnNetworkStatusChange: true,
  });

  const result = (access: InvitePayeeAccess) => ({ access, account: data?.account, refetch });
  if (!payeeSlug) {
    return result(InvitePayeeAccess.ALLOWED);
  } else if (loadingLoggedInUser) {
    return result(InvitePayeeAccess.LOADING);
  } else if (!LoggedInUser) {
    return result(InvitePayeeAccess.SIGN_IN_REQUIRED);
  } else if (LoggedInUser.collective?.slug === payeeSlug) {
    return result(InvitePayeeAccess.ALLOWED);
  } else if (loading) {
    return result(InvitePayeeAccess.LOADING);
  } else if (error && !isAccountInaccessibleError(error)) {
    // A network or server error doesn't tell whether the user can submit: let them retry
    return result(InvitePayeeAccess.LOOKUP_FAILED);
  } else if (!data?.account) {
    return result(InvitePayeeAccess.NOT_ADMIN);
  } else {
    const canSubmit = LoggedInUser.isAdminOfCollectiveOrHost(data.account);
    return result(canSubmit ? InvitePayeeAccess.ALLOWED : InvitePayeeAccess.NOT_ADMIN);
  }
};

export default function ExpenseInviteWelcome(props: ExpenseInviteWelcomeProps) {
  const router = useRouter();
  const { logout } = useLoggedInUser();
  const draftPayee = props.expense.draft?.payee;
  const {
    access: payeeAccess,
    account,
    refetch,
  } = useInvitePayeeAccess(props.onContinueSubmissionClick ? draftPayee?.slug : undefined);
  const payeeName = <strong>{account?.name || draftPayee?.name || draftPayee?.slug}</strong>;
  const payeeType = account?.type === AccountType.INDIVIDUAL ? 'INDIVIDUAL' : 'OTHER';
  const signInHref = { pathname: '/signin', query: { next: router.asPath } };
  const switchAccount = async () => {
    const next = router.asPath;
    try {
      await logout({ skipQueryRefetch: true });
    } catch {
      // Credentials are cleared locally before the request that can fail, so the user is already signed out
    }
    await router.push({ pathname: '/signin', query: { next } });
  };

  return (
    <div
      data-cy="expense-invite-welcome"
      className={clsx('items-start gap-4 border-l-4 border-blue-400 bg-blue-50 px-6 py-6 md:flex', props.className)}
    >
      <Image
        className="hidden object-contain md:block dark:invert"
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
                defaultMessage="This expense must be submitted by {account}. {payeeType, select, INDIVIDUAL {Please sign in as {account} to continue.} other {Please sign in as an admin of {account} to continue.}}"
                id="iWJsJW"
                values={{ account: payeeName, payeeType }}
              />
            </AlertDescription>
          </Alert>
        )}
        {payeeAccess === InvitePayeeAccess.NOT_ADMIN && (
          <Alert variant="destructive" className="my-4">
            <AlertDescription>
              <FormattedMessage
                defaultMessage="This expense must be submitted by {account}. {payeeType, select, INDIVIDUAL {You are signed in with a different account: please sign in as {account} to continue.} other {You are not an admin of it: please sign in with an account that administers {account}, or ask one of its admins to submit it.}}"
                id="EKMw5I"
                values={{ account: payeeName, payeeType }}
              />
            </AlertDescription>
          </Alert>
        )}
        {payeeAccess === InvitePayeeAccess.LOOKUP_FAILED && (
          <Alert variant="destructive" className="my-4">
            <AlertDescription>
              <FormattedMessage
                defaultMessage="We could not check whether you can submit this expense for {account}. Please try again."
                id="R4nriJ"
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
              <Button size="sm" onClick={() => props.onContinueSubmissionClick!()}>
                <FormattedMessage defaultMessage="Continue submission" id="rfhXwf" />
              </Button>
            )}
            {props.onContinueSubmissionClick && payeeAccess === InvitePayeeAccess.SIGN_IN_REQUIRED && (
              <Button size="sm" asChild>
                <Link href={signInHref}>
                  <FormattedMessage id="signIn" defaultMessage="Sign In" />
                </Link>
              </Button>
            )}
            {props.onContinueSubmissionClick && payeeAccess === InvitePayeeAccess.NOT_ADMIN && (
              <Button size="sm" variant="outline" onClick={switchAccount}>
                <FormattedMessage defaultMessage="Sign in with a different account" id="oHGFwy" />
              </Button>
            )}
            {props.onContinueSubmissionClick && payeeAccess === InvitePayeeAccess.LOOKUP_FAILED && (
              <Button size="sm" variant="outline" onClick={() => refetch()}>
                <FormattedMessage
                  id="updatePaymentMethod.form.updatePaymentMethodError.btn"
                  defaultMessage="Try again"
                />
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
    createdByAccount?: React.ComponentProps<typeof AccountHoverCard>['account'];
    draft?: {
      recipientNote?: string | null;
    } | null;
    permissions: {
      canDeclineExpenseInvite?: boolean | null;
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
                  <div className="text-sm font-medium">{props.expense.createdByAccount!.name}</div>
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
