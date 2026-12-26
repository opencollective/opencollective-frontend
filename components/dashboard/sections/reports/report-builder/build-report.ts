import { pick } from 'lodash-es';

import type { AccountReportsQuery, HostReportsQuery } from '../../../../../lib/graphql/types/v2/graphql';

import type { Group, GroupFilter } from '../types';
import { ReportSection } from '../types';

import { computationalGroups } from './computational-groups';
import { predefinedGroups } from './predefined-groups';

type HostReportNode = NonNullable<
  NonNullable<NonNullable<HostReportsQuery['host']>['hostTransactionsReports']>['nodes']
>[number];

type AccountReportNode = NonNullable<
  NonNullable<NonNullable<AccountReportsQuery['account']>['transactionReports']>['nodes']
>[number];

type RawReport = HostReportNode['managedFunds'] | HostReportNode['operationalFunds'] | AccountReportNode;

type AmountsGroup = NonNullable<NonNullable<RawReport['groups']>[number]>;

type ReportAmounts = {
  amount: number;
  netAmount: number;
  platformFee: number;
  paymentProcessorFee: number;
  hostFee: number;
  taxAmount: number;
};

export type ReportRow = ReportAmounts &
  Group & {
    groups: AmountsGroup[];
  };

export const buildReport = (
  report: RawReport | undefined,
  {
    showCreditDebit,
    filter = {},
    useComputationalLayout,
  }: { showCreditDebit: boolean; filter?: GroupFilter; useComputationalLayout: boolean },
) => {
  // The API doesn't return null entries in the groups list
  const transactionsReportResultGroups = report?.groups as AmountsGroup[] | undefined;
  if (!transactionsReportResultGroups) {
    return null;
  }
  let remainingNodes = transactionsReportResultGroups;
  const reportGroups = useComputationalLayout ? computationalGroups : predefinedGroups;

  const reportRows = reportGroups.map(reportGroup => {
    const rowFilter = { ...reportGroup.filter, ...filter };

    const matchingResultNodes = remainingNodes.filter(node => {
      return (Object.keys(rowFilter) as (keyof GroupFilter)[]).every(key => {
        return node[key] === rowFilter[key];
      });
    });

    remainingNodes = remainingNodes.filter(node => !matchingResultNodes.includes(node));

    // The API always sets the amounts of a group, although the schema declares them nullable
    const amounts = matchingResultNodes.reduce(
      (acc, g) => {
        const { amount, netAmount, platformFee, paymentProcessorFee, hostFee, taxAmount } = g;
        return {
          amount: acc.amount + amount!.valueInCents!,
          netAmount: acc.netAmount + netAmount!.valueInCents!,
          platformFee: acc.platformFee + platformFee!.valueInCents!,
          paymentProcessorFee: acc.paymentProcessorFee + paymentProcessorFee!.valueInCents!,
          hostFee: acc.hostFee + hostFee!.valueInCents!,
          taxAmount: acc.taxAmount + taxAmount!.valueInCents!,
        };
      },
      {
        amount: 0,
        netAmount: 0,
        platformFee: 0,
        paymentProcessorFee: 0,
        hostFee: 0,
        taxAmount: 0,
      },
    );
    return {
      ...reportGroup,
      ...amounts,
      filter: rowFilter,
      groups: matchingResultNodes,
    };
  });

  // Add the remaining result groups not matched by the defined groups
  const remainderRows = remainingNodes.map(group => ({
    section: ReportSection.OTHER,
    amount: group.amount!.valueInCents!,
    netAmount: group.netAmount!.valueInCents!,
    platformFee: group.platformFee!.valueInCents!,
    paymentProcessorFee: group.paymentProcessorFee!.valueInCents!,
    hostFee: group.hostFee!.valueInCents!,
    taxAmount: group.taxAmount!.valueInCents!,
    filter: pick(group, 'kind', 'type', 'expenseType', 'isRefund', 'isHost'),
    groups: [group],
  }));

  // Filter out groups with 0 amount, unless showCreditDebit is enabled
  const rows = ([...reportRows, ...remainderRows] as ReportRow[]).filter(part =>
    showCreditDebit ? part.groups?.length : part.amount !== 0,
  );

  // Group by section
  const rowsBySection = rows.reduce(
    (acc, row) => {
      const key = row.section;
      if (!acc[key]) {
        acc[key] = [];
      }
      acc[key].push(row);
      return acc;
    },
    {} as Record<string, ReportRow[]>,
  );

  return {
    // `report.groups` is set, so `report` is too
    startingBalance: report!.startingBalance,
    endingBalance: report!.endingBalance,
    totalChange: report!.totalChange,
    sections: Object.keys(rowsBySection).map(section => {
      return {
        label: section,
        rows: rowsBySection[section],
        total: rowsBySection[section].reduce((total, section) => total + section.netAmount, 0),
      };
    }),
  };
};
