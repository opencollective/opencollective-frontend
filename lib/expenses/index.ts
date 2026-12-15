import { get, omit } from 'lodash-es';
import memoizeOne from 'memoize-one';
import type { IntlShape } from 'react-intl';

import { CollectiveType } from '../constants/collectives';
import { ExpenseStatus } from '../graphql/types/v2/graphql';
import { getFileExtensionFromUrl } from '../url-helpers';

const { ORGANIZATION } = CollectiveType;

export const getPayoutProfiles = memoizeOne(loggedInAccount => {
  if (!loggedInAccount) {
    return [];
  } else {
    const payoutProfiles = [loggedInAccount];
    for (const membership of get(loggedInAccount, 'adminMemberships.nodes', [])) {
      if (
        // Organizations
        [ORGANIZATION].includes(membership.account.type) ||
        // Relax available accounts
        membership.account.isActive
      ) {
        // Push main account
        payoutProfiles.push(omit(membership.account, ['childrenAccounts']));
        // Push children and add Host if missing
        for (const childrenAccount of membership.account.childrenAccounts.nodes) {
          if (childrenAccount.isActive) {
            payoutProfiles.push({ host: membership.account.host, ...childrenAccount });
          }
        }
      }
    }
    return payoutProfiles;
  }
});

export const DEFAULT_SUPPORTED_EXPENSE_TYPES = { GRANT: false, INVOICE: true, RECEIPT: true };

/**
 * Helper to format and combine expense items (with URLs) and attached files into a unified format
 */
type FileInfo = {
  id?: string | null;
  name?: string | null;
  url?: string | null;
  type?: string | null;
  width?: number | null;
};

type ExpenseFile = {
  id?: string | null;
  url?: string | null;
  name?: string | null;
  description?: string | null;
  info?: FileInfo | null;
  file?: FileInfo | null;
};

type ExpenseWithFiles = {
  status?: string | null;
  items?: ExpenseFile[] | null;
  attachedFiles?: ExpenseFile[] | null;
  invoiceFile?: (FileInfo & { url: string }) | null;
  draft?: {
    items?: ExpenseFile[] | null;
    attachedFiles?: ExpenseFile[] | null;
    invoiceFile?: (FileInfo & { url: string }) | null;
  } | null;
};

export const getFilesFromExpense = (expense: ExpenseWithFiles | null | undefined, intl: IntlShape) => {
  if (!expense) {
    return [];
  }

  const items = expense.items?.filter(({ url }) => Boolean(url)) || [];
  let files: ExpenseFile[] = [...items, ...(expense.attachedFiles || [])];

  if (expense.invoiceFile) {
    files.unshift({
      id: expense.invoiceFile.id,
      name: expense.invoiceFile.name,
      url: expense.invoiceFile.url,
      info: { ...expense.invoiceFile },
    });
  }

  if (expense.status === ExpenseStatus.DRAFT) {
    files = [...files, ...(expense.draft?.items ?? []).filter(({ url }) => Boolean(url))];
    files = [...files, ...(expense.draft?.attachedFiles ?? []).filter(({ url }) => Boolean(url))];

    if (expense.draft?.invoiceFile?.url) {
      files.unshift({
        id: expense.draft.invoiceFile.id,
        name: expense.draft.invoiceFile.name,
        url: expense.draft.invoiceFile.url,
        info: { ...expense.draft.invoiceFile },
      });
    }
  }

  /* Expense items can have a `file` FileInfo object
   Attached files can have `info` FileInfo object
   Make that available under `info` for all expense files */
  files = files.map(file => ({ ...file, info: file.info || file.file }));

  // Add a default name to files that don't have it
  files = files.map((file, idx) => ({
    ...file,
    name: file.description || file.name || file.info?.name || getDefaultFileName(intl, idx, files.length, file.url),
  }));

  // Items are filtered on their URL, attached and invoice files always have one
  return files as Array<Omit<ExpenseFile, 'info'> & { url: string; info?: FileInfo & { type: string; width: number } }>;
};

const getFileNameFromUrl = (url: string): string => {
  const fileName = new URL(url).pathname.split('/').pop();
  try {
    return decodeURIComponent(fileName!); // `split` always returns at least one part
  } catch {
    // Malformed percent-encoding (e.g. `100%.csv`)
    return fileName!;
  }
};

export const getDefaultFileName = (
  intl: IntlShape,
  idx: number,
  totalNbFiles: number,
  url: string | null | undefined = undefined,
): string => {
  // Files attached by the platform (e.g. settlement CSV exports) are links without a name
  if (getFileExtensionFromUrl(url) === 'csv') {
    return getFileNameFromUrl(url!); // There's no extension without a URL
  } else if (totalNbFiles === 1) {
    return intl.formatMessage({ id: 'File.AttachedFile', defaultMessage: 'Attached file' });
  } else {
    return intl.formatMessage({ defaultMessage: 'Attached file {number}', id: 'A+AIST' }, { number: idx + 1 });
  }
};

export const standardizeExpenseItemIncurredAt = (
  incurredAt: string | Date | null | undefined,
): string | null | undefined => {
  if (!incurredAt) {
    return null;
  } else if (typeof incurredAt === 'string') {
    return incurredAt.match(/^\d{4}-\d{2}-\d{2}$/) ? `${incurredAt}T00:00:00Z` : incurredAt;
  } else if (incurredAt instanceof Date) {
    return incurredAt.toISOString();
  }
};
