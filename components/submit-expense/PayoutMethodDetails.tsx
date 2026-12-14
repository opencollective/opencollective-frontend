import React from 'react';
import { clsx } from 'clsx';
import { startCase, upperCase } from 'lodash-es';
import { ChevronDown } from 'lucide-react';
import { FormattedMessage } from 'react-intl';

import type { PayoutMethod } from '../../lib/graphql/types/v2/graphql';
import { PayoutMethodType } from '../../lib/graphql/types/v2/graphql';
import { cn } from '@/lib/utils';

import PrivateInfoIcon from '../icons/PrivateInfoIcon';
import { Button } from '../ui/Button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/Collapsible';
import type { DataListItemProps } from '../ui/DataList';
import { DataList, DataListItem } from '../ui/DataList';
import { Skeleton } from '../ui/Skeleton';

import type { ExpenseForm } from './useExpenseForm';

function flattenDetailsObject(details: any, parentKey?: string): (DataListItemProps & { id: string })[] {
  return Object.entries(details).reduce<(DataListItemProps & { id: string })[]>((acc, [key, value]) => {
    const id = parentKey ? `${parentKey}.${key}` : key;
    if (value === null || value === undefined) {
      return acc;
    } else if (typeof value === 'object') {
      return [...acc, ...flattenDetailsObject(value, id)];
    }
    return [
      ...acc,
      {
        id,
        label: startCase(key),
        // Nested objects are flattened above: what is left is a scalar
        value: value as React.ReactNode,
      },
    ];
  }, []);
}

type PayoutMethodDetailsProps = {
  payoutMethod: Pick<PayoutMethod, 'type' | 'data'>;
  privateMessage?: React.ReactNode;
};

function getPayoutMethodDetailItems(props: PayoutMethodDetailsProps) {
  const items: (DataListItemProps & { id: string })[] = [];

  // Early return if there's not data to show (e.g. for archived payout methods)
  if (!props.payoutMethod.data) {
    return null;
  }

  switch (props.payoutMethod.type) {
    case PayoutMethodType.PAYPAL:
      if (props.payoutMethod.data.currency) {
        items.push({
          id: 'currency',
          label: <FormattedMessage defaultMessage="Currency" id="Currency" />,
          value: upperCase(props.payoutMethod.data.currency),
        });
      }

      items.push({
        id: 'email',
        label: (
          <div className="flex gap-2">
            <FormattedMessage id="User.EmailAddress" defaultMessage="Email address" />{' '}
            <PrivateInfoIcon>{props.privateMessage}</PrivateInfoIcon>
          </div>
        ),
        value: props.payoutMethod.data.email ?? '********',
      });
      break;
    case PayoutMethodType.OTHER:
      if (props.payoutMethod.data.currency) {
        items.push({
          id: 'currency',
          label: <FormattedMessage defaultMessage="Currency" id="Currency" />,
          value: upperCase(props.payoutMethod.data.currency),
        });
      }
      items.push({
        id: 'details',
        label: (
          <div className="flex gap-2">
            <FormattedMessage id="Details" defaultMessage="Details" />{' '}
            <PrivateInfoIcon>{props.privateMessage}</PrivateInfoIcon>
          </div>
        ),
        value: props.payoutMethod.data.content ?? '********',
      });
      break;
    case PayoutMethodType.BANK_ACCOUNT:
      {
        if (props.payoutMethod.data.type) {
          items.push({
            id: 'type',
            label: <FormattedMessage defaultMessage="Type" id="+U6ozc" />,
            value: upperCase(props.payoutMethod.data.type),
          });
        }

        if (props.payoutMethod.data.currency) {
          items.push({
            id: 'currency',
            label: <FormattedMessage defaultMessage="Currency" id="Currency" />,
            value: upperCase(props.payoutMethod.data.currency),
          });
        }

        if (props.payoutMethod.data.accountHolderName) {
          items.push({
            id: 'accountHolderName',
            label: (
              <div className="flex gap-2">
                <FormattedMessage defaultMessage="Account Holder" id="GEFifJ" />{' '}
                <PrivateInfoIcon>{props.privateMessage}</PrivateInfoIcon>
              </div>
            ),
            value: props.payoutMethod.data.accountHolderName,
          });
        }

        if (props.payoutMethod.data.details) {
          items.push(...flattenDetailsObject(props.payoutMethod.data.details));
        }
      }
      break;
    case PayoutMethodType.ACCOUNT_BALANCE: {
      if (props.payoutMethod.data.currency) {
        items.push({
          id: 'currency',
          label: <FormattedMessage defaultMessage="Currency" id="Currency" />,
          value: upperCase(props.payoutMethod.data.currency),
        });
      }
      break;
    }
    default:
      return null;
  }
  return items;
}

export function PayoutMethodDetailsContainer(props: {
  payoutMethod: NonNullable<ExpenseForm['options']['payoutMethod']>;
  maxItems?: number;
  className?: string;
  privateMessage?: React.ReactNode;
}) {
  const [isOpen, setIsOpen] = React.useState(false);
  const toggleContainer = React.useCallback(() => {
    setIsOpen(isOpen => !isOpen);
  }, []);

  const payoutMethodDetailItems = getPayoutMethodDetailItems(props) || [];
  const isExpandable = props.maxItems && payoutMethodDetailItems?.length > props.maxItems;

  const shownItems = isExpandable ? payoutMethodDetailItems.slice(0, 3) : payoutMethodDetailItems;
  const hiddenItems = isExpandable ? payoutMethodDetailItems.slice(3) : [];

  if (!props.payoutMethod) {
    return <Skeleton className="mb-2 h-6" />;
  }

  return (
    <Collapsible className="group" open={isOpen}>
      <div className={cn('relative overflow-hidden rounded-xl bg-muted', props.className)}>
        {isExpandable && (
          <React.Fragment>
            <div
              className={clsx(
                'absolute bottom-0 z-10 h-8 w-full bg-linear-to-t from-muted to-transparent transition-opacity',
                isOpen ? 'opacity-0' : 'opacity-100',
              )}
            />
            <CollapsibleTrigger
              className={clsx(
                'group absolute z-20 focus:outline-hidden',
                isOpen ? 'right-0 bottom-0' : 'inset-0 flex w-full items-end justify-end',
              )}
              onClick={toggleContainer}
            >
              <Button
                variant="ghost"
                size="xs"
                asChild
                className={clsx(
                  'm-2 border border-transparent text-muted-foreground ring-ring group-focus-visible:border-border group-focus-visible:bg-white group-focus-visible:ring-2 hover:text-foreground',
                  {
                    'group-hover:border-border group-hover:bg-white': !isOpen,
                    'hover:border-border hover:bg-white': isOpen,
                  },
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <span
                    className={clsx('transition-all', {
                      'rotate-180': isOpen,
                    })}
                  >
                    <ChevronDown size={14} />
                  </span>
                  {isOpen ? (
                    <FormattedMessage defaultMessage="Close" id="Close" />
                  ) : (
                    <FormattedMessage defaultMessage="See more" id="yoLwRW" />
                  )}
                </div>
              </Button>
            </CollapsibleTrigger>
          </React.Fragment>
        )}
        {payoutMethodDetailItems.length > 0 && (
          <div className={'space-y-1 p-4'}>
            <DataList className="gap-2">
              {shownItems.map(({ id, ...item }) => (
                <DataListItem key={id} {...item} />
              ))}
            </DataList>
            {hiddenItems.length > 0 && (
              <CollapsibleContent>
                <DataList className="gap-2">
                  {hiddenItems.map(({ id, ...item }) => (
                    <DataListItem key={id} {...item} />
                  ))}
                </DataList>
              </CollapsibleContent>
            )}
          </div>
        )}
      </div>
    </Collapsible>
  );
}
