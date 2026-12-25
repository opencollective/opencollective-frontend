import React from 'react';

import { getCollectiveTypeForUrl } from '../lib/collective';

import Link from './Link';

type LinkExpenseProps = {
  collective: {
    slug: string;
    type: string;
    parent?: {
      slug: string;
    };
  };
  expense: {
    legacyId: number;
  };
  onClick?: (expenseId: number) => void;
  children: React.ReactNode;

  title?: string;
  openInNewTab?: boolean;
  className?: string;
};

const LinkExpense = ({ collective, expense, onClick, className, ...props }: LinkExpenseProps) => {
  const parentCollectiveSlugRoute = collective.parent?.slug
    ? `/${collective.parent.slug}/${getCollectiveTypeForUrl(collective)}`
    : '';
  const href = `${parentCollectiveSlugRoute}/${collective.slug}/expenses/${expense.legacyId}`;

  const clickProps = onClick
    ? {
        onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
          e.preventDefault();
          onClick(expense.legacyId);
        },
      }
    : {};
  return <Link href={href} className={className} {...props} {...clickProps} />;
};

export default LinkExpense;
