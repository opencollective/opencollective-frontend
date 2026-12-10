import React from 'react';

import { getCollectivePageRoute } from '../lib/url-helpers';

import Link from './Link';

type SubmitExpenseCollective = Parameters<typeof getCollectivePageRoute>[0];

const getSubmitExpenseRoute = (collective: SubmitExpenseCollective) =>
  `${getCollectivePageRoute(collective)}/expenses/new`;

/**
 * Handles the submit expense CTA for both authenticated and unauthenticated users.
 * Logged-in users open the expense flow modal; logged-out users are redirected to the
 * create expense page, which displays the sign-in overlay.
 */
type SubmitExpenseBtnProps = {
  collective: SubmitExpenseCollective;
  /** Only checked for being logged in */
  LoggedInUser?: unknown;
  onOpenSubmitExpenseModalClick: () => void;
  children: (props: { href?: string; onClick?: () => void }) => React.ReactNode;
};

const SubmitExpenseBtn = ({
  collective,
  LoggedInUser,
  onOpenSubmitExpenseModalClick,
  children,
}: SubmitExpenseBtnProps) => {
  const expenseUrl = getSubmitExpenseRoute(collective);

  if (!LoggedInUser) {
    return children({ href: expenseUrl });
  }

  return children({ onClick: onOpenSubmitExpenseModalClick });
};

export const SubmitExpenseLink = ({
  collective,
  LoggedInUser,
  onOpenSubmitExpenseModalClick,
  linkComponent: LinkComponent,
  children,
}: Omit<SubmitExpenseBtnProps, 'children'> & { linkComponent: React.ElementType; children: React.ReactNode }) => {
  const expenseUrl = getSubmitExpenseRoute(collective);

  if (!LoggedInUser) {
    return (
      <LinkComponent as={Link} href={expenseUrl}>
        {children}
      </LinkComponent>
    );
  }

  return (
    <LinkComponent as="button" type="button" onClick={onOpenSubmitExpenseModalClick}>
      {children}
    </LinkComponent>
  );
};

export default SubmitExpenseBtn;
