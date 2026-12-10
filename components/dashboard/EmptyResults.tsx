import React from 'react';
import { ListX } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import Image from '../Image';
import { Button } from '../ui/Button';

export function EmptyResults({
  onResetFilters,
  hasFilters,
  entityType,
  otherActions,
  imageSize = 160,
  isEmptySearch,
}: {
  onResetFilters?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  hasFilters: boolean;
  otherActions?: React.ReactNode;
  entityType?:
    | 'EXPENSES'
    | 'CONTRIBUTIONS'
    | 'AGREEMENTS'
    | 'COLLECTIVES'
    | 'HOST_APPLICATIONS'
    | 'VIRTUAL_CARDS'
    | 'VIRTUAL_CARD_REQUESTS'
    | 'TAX_FORM'
    | 'UPDATES'
    | 'PROJECTS'
    | 'TRANSACTIONS'
    | 'FUNDS'
    | 'GRANTS'
    | 'PAYMENT_METHODS';
  imageSize?: number;
  isEmptySearch?: boolean;
}) {
  return (
    <div className="flex flex-col items-center gap-6 py-6 sm:py-12" data-cy="zero-results-message">
      <div className="relative flex items-center justify-center rounded-full">
        <div className={'absolute inset-0 m-2 rounded-full bg-slate-50'} />
        <Image
          alt="No results found illustration with a magnifying glass."
          className="z-10 sm:h-40 sm:w-40 dark:hue-rotate-180 dark:invert"
          src="/static/images/no-results.png"
          height={imageSize}
          width={imageSize}
          style={{ height: imageSize, width: imageSize }}
        />
      </div>
      <h3 className="text-2xl text-foreground">
        {hasFilters ? (
          <FormattedMessage
            id="filter.NoMatchingResults"
            defaultMessage="No matching {type, select, EXPENSES {expenses} CONTRIBUTIONS {contributions} VIRTUAL_CARDS {virtual cards} VIRTUAL_CARD_REQUESTS {virtual card requests} TRANSACTIONS {transactions} AGREEMENTS {agreements} COLLECTIVES {collectives} HOST_APPLICATIONS {host applications} TAX_FORM {tax forms} UPDATES {updates} other {results}}"
            values={{ type: entityType }}
          />
        ) : isEmptySearch ? (
          <FormattedMessage id="filter.EmptySearch" defaultMessage="Search for something" />
        ) : (
          <FormattedMessage
            id="filter.NoResults"
            defaultMessage="No {type, select, EXPENSES {expenses} CONTRIBUTIONS {contributions} VIRTUAL_CARDS {virtual cards} VIRTUAL_CARD_REQUESTS {virtual card requests} TRANSACTIONS {transactions} AGREEMENTS {agreements} COLLECTIVES {collectives} HOST_APPLICATIONS {host applications} TAX_FORM {tax forms} UPDATES {updates} other {results}}"
            values={{ type: entityType }}
          />
        )}
      </h3>

      <p className="text-center text-balance text-muted-foreground">
        {isEmptySearch ? (
          <FormattedMessage
            id="filter.EmptySearch.subtitle"
            defaultMessage="Search for accounts, expenses, contributions, transactions and more"
          />
        ) : (
          <FormattedMessage
            id="filter.NoMatchingResults.subtitle"
            defaultMessage="We can't find any {type, select, EXPENSES {expenses} CONTRIBUTIONS {contributions} VIRTUAL_CARDS {virtual cards} VIRTUAL_CARD_REQUESTS {virtual card requests} TRANSACTIONS {transactions} AGREEMENTS {agreements} COLLECTIVES {collectives} HOST_APPLICATIONS {host applications} UPDATES {updates} other {results}} matching the given filters."
            values={{ type: entityType }}
          />
        )}
      </p>

      {hasFilters && (
        <div className="flex flex-wrap gap-3">
          {otherActions}
          {onResetFilters && (
            <Button data-cy="reset-filters" variant="outline" className="gap-2" onClick={onResetFilters}>
              <ListX size={16} />
              <span>
                <FormattedMessage defaultMessage="Reset filters" id="jZ0o74" />
              </span>
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
