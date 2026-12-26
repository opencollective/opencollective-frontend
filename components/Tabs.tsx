import React from 'react';
import { clsx } from 'clsx';
import { isNil } from 'lodash-es';
import { useIntl } from 'react-intl';

import { useWindowResize, VIEWPORTS } from '../lib/hooks/useWindowResize';
import { i18nSearchCount } from '../lib/i18n/search';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './ui/Select';

const abbreviateNumber = (number: number) => {
  if (number >= 1000000000) {
    return `${(number / 1000000000).toFixed(1)}B`;
  } else if (number >= 1000000) {
    return `${(number / 1000000).toFixed(1)}M`;
  } else if (number >= 1000) {
    return `${(number / 1000).toFixed(1)}K`;
  } else {
    return number;
  }
};

const Count = ({ count, isCapped, selected }: { count?: number | null; isCapped?: boolean; selected?: boolean }) => {
  const intl = useIntl();
  if (isNil(count)) {
    return null;
  }
  return (
    <span
      className={clsx(
        'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium transition-colors',
        selected ? 'bg-primary/10 text-primary' : 'bg-muted text-foreground',
      )}
    >
      {isCapped ? i18nSearchCount(intl, count, true) : abbreviateNumber(count)}
    </span>
  );
};

type TabsProps<Id extends string> = {
  /** `isCountCapped`: the count is a lower bound, displayed unabbreviated with a "+" (e.g. "10,000+") */
  tabs: readonly { id: Id; label: React.ReactNode | string; count?: number | null; isCountCapped?: boolean }[];
  selectedId?: string;
  onChange?: (value: Id) => void;
  variant?: 'horizontal' | 'vertical';
};

const Tabs = <Id extends string>({ tabs, selectedId, onChange, ...props }: TabsProps<Id>) => {
  const { viewport } = useWindowResize();
  const intl = useIntl();
  if (viewport === VIEWPORTS.XSMALL) {
    return (
      // The select items values are the tab ids
      <Select onValueChange={val => onChange!(val as Id)} value={selectedId ?? ''}>
        <SelectTrigger data-cy={`view-${selectedId}`} className={selectedId && 'font-medium text-primary'}>
          <SelectValue
            className="font-bold"
            placeholder={intl.formatMessage({ defaultMessage: 'Select a view', id: 'n8TgCC' })}
          />
        </SelectTrigger>
        <SelectContent>
          {tabs.map(tab => {
            return (
              <SelectItem value={tab.id} key={tab.id} className="">
                <span>{tab.label}</span> <Count count={tab.count} isCapped={tab.isCountCapped} />
              </SelectItem>
            );
          })}
        </SelectContent>
      </Select>
    );
  } else if (props.variant === 'vertical') {
    return (
      <div className="flex flex-col gap-2">
        {tabs.map(tab => {
          const selected = tab.id === selectedId;
          return (
            <button
              key={tab.id}
              onClick={() => onChange?.(tab.id)}
              className={clsx(
                'ring-ringtransition-colors flex items-center justify-between gap-2 rounded-md px-2 py-1 whitespace-nowrap ring-inset focus:outline-hidden focus-visible:ring-2',
                selected ? 'bg-primary/10' : 'hover:border-border hover:text-foreground/80',
              )}
            >
              <div className="font-bold">{tab.label}</div>
              {!isNil(tab.count) && !isNaN(tab.count) && (
                <div className="text-xs text-slate-600">
                  ({tab.isCountCapped ? i18nSearchCount(intl, tab.count, true) : tab.count})
                </div>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div className="border-b" {...props}>
      <div className="-mb-px flex space-x-6 overflow-x-auto">
        {tabs.map(tab => {
          const selected = tab.id === selectedId;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange?.(tab.id)}
              className={clsx(
                'flex gap-3 border-b-2 px-1 pt-2 pb-4 text-sm font-medium whitespace-nowrap ring-ring transition-colors ring-inset focus:outline-hidden focus-visible:ring-2',
                selected
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:border-border hover:text-foreground/80',
              )}
            >
              {tab.label} <Count count={tab.count} isCapped={tab.isCountCapped} selected={selected} />
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default React.memo(Tabs) as typeof Tabs;
