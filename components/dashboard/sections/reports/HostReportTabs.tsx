import React from 'react';
import { clsx } from 'clsx';
import { FormattedMessage } from 'react-intl';

type ReportTabsProps = {
  queryFilter: {
    values: { isHost?: boolean };
    setFilter: (filter: 'isHost', value: boolean) => void;
  };
};

const Tab = ({
  title,
  description,
  isActive,
  onClick,
}: {
  title: React.ReactNode;
  description: React.ReactNode;
  isActive?: boolean;
  onClick: () => void;
}) => {
  return (
    <button
      onClick={onClick}
      className={clsx(
        'flex flex-col items-start justify-stretch gap-2 border-b-2 px-6 py-4 text-left ring-ring transition-colors focus:outline-hidden focus-visible:ring-2 sm:gap-1 sm:px-10 sm:pt-10 sm:pb-8',
        isActive
          ? 'border-b-primary bg-white'
          : 'border-b-transparent text-slate-700 hover:bg-slate-50 hover:text-inherit',
      )}
    >
      <div className="flex w-full flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">
        <div className={clsx('text-lg font-semibold tracking-tight sm:text-xl')}>{title}</div>
      </div>

      <div className="text-xs text-muted-foreground sm:text-sm">{description}</div>
    </button>
  );
};

export function HostReportTabs({ queryFilter }: ReportTabsProps) {
  return (
    <div className="grid grid-cols-2 divide-x rounded-t-xl border-b bg-muted">
      <Tab
        title={<FormattedMessage defaultMessage="Managed funds" id="Jao4Ji" />}
        description={
          <FormattedMessage defaultMessage="Funds going to and from Hosted Collective accounts" id="kN43KR" />
        }
        isActive={!queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', false)}
      />
      <Tab
        title={<FormattedMessage defaultMessage="Operational funds" id="JXgOp+" />}
        description={<FormattedMessage defaultMessage="Funds going to and from the Fiscal Host account" id="sjX7by" />}
        isActive={queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', true)}
      />
    </div>
  );
}

export function HostExpensesReportTabs({ queryFilter }: ReportTabsProps) {
  return (
    <div className="grid grid-cols-2 divide-x rounded-t-xl border-b bg-muted">
      <Tab
        title={<FormattedMessage defaultMessage="Managed expenses" id="nUoOoO" />}
        description={<FormattedMessage defaultMessage="Expenses from Hosted Collective accounts" id="K2C2LL" />}
        isActive={!queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', false)}
      />
      <Tab
        title={<FormattedMessage defaultMessage="Operational expenses" id="SMApM2" />}
        description={<FormattedMessage defaultMessage="Expenses from the Fiscal Host account" id="scuVEJ" />}
        isActive={queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', true)}
      />
    </div>
  );
}

export function HostContributionsReportTabs({ queryFilter }: ReportTabsProps) {
  return (
    <div className="grid grid-cols-2 divide-x rounded-t-xl border-b bg-muted">
      <Tab
        title={<FormattedMessage defaultMessage="Managed contributions" id="QpkT+/" />}
        description={<FormattedMessage defaultMessage="Contributions to Hosted Collective accounts" id="rCoyX3" />}
        isActive={!queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', false)}
      />
      <Tab
        title={<FormattedMessage defaultMessage="Operational contributions" id="lDrehw" />}
        description={<FormattedMessage defaultMessage="Contributions to the Fiscal Host account" id="/5epu0" />}
        isActive={queryFilter.values.isHost}
        onClick={() => queryFilter.setFilter('isHost', true)}
      />
    </div>
  );
}
