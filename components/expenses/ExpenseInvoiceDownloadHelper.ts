import React from 'react';
import { saveAs } from 'file-saver';

import { fetchFromPDFService } from '../../lib/api';
import expenseTypes from '../../lib/constants/expenseTypes';
import type { OCError } from '../../lib/errors';
import { getErrorFromPdfService } from '../../lib/errors';
import { expenseInvoiceUrl } from '../../lib/url-helpers';

import { useToast } from '../ui/useToast';

type InvoiceExpense = {
  id: string | number;
  legacyId: number;
  type?: string | null;
  createdAt?: string | Date | null;
};

type InvoiceCollective = { slug?: string | null } | null | undefined;

type InvoiceDownloadOptions = {
  setLoading: (isLoading: boolean) => void;
  isLoading: boolean;
  onError: (error: OCError) => void;
};

const getPrettyDate = (expense: Pick<InvoiceExpense, 'createdAt'>) => {
  if (!expense?.createdAt) {
    return '';
  }

  const utc = new Date(expense.createdAt).toISOString();
  return `-${utc.split('T')[0]}`;
};

const getExpenseInvoiceFilename = (collective: InvoiceCollective, expense: InvoiceExpense) => {
  const prettyDate = getPrettyDate(expense);
  return `Expense-${expense.legacyId}-${collective?.slug}-invoice${prettyDate}.pdf`;
};

const generateInvoiceBlob = async (expense: InvoiceExpense) => {
  const invoiceUrl = expenseInvoiceUrl(expense.id);
  return fetchFromPDFService(invoiceUrl);
};

const downloadExpenseInvoice = async (
  collective: InvoiceCollective,
  expense: InvoiceExpense,
  { setLoading, isLoading, onError }: InvoiceDownloadOptions,
) => {
  if (isLoading) {
    return false;
  }

  const filename = getExpenseInvoiceFilename(collective, expense);
  setLoading(true);
  try {
    const file = await generateInvoiceBlob(expense);
    return saveAs(file, filename);
  } catch (e) {
    const error = getErrorFromPdfService(e);
    onError(error);
  } finally {
    setLoading(false);
  }
};

type InvoiceDownloadHelperProps = {
  expense: InvoiceExpense;
  collective: InvoiceCollective;
  onError?: (error: OCError) => void;
};

const useExpenseInvoiceDownloadHelper = ({ expense, collective, onError }: InvoiceDownloadHelperProps) => {
  const [isLoading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<OCError | null>(null);
  const { toast } = useToast();

  const invoiceTypes: Array<string | null | undefined> = [
    expenseTypes.INVOICE,
    expenseTypes.SETTLEMENT,
    expenseTypes.PLATFORM_BILLING,
  ];
  if (!invoiceTypes.includes(expense.type)) {
    return { error: null, isLoading: false, filename: '', downloadInvoice: null as (() => Promise<unknown>) | null };
  }

  return {
    error,
    isLoading,
    filename: getExpenseInvoiceFilename(collective, expense),
    downloadInvoice: () => {
      return downloadExpenseInvoice(collective, expense, {
        setLoading,
        isLoading,
        onError: (error: OCError) => {
          setError(error);
          if (onError) {
            onError(error);
          } else {
            toast({ variant: 'error', message: 'Request failed, please try again later' });
          }
        },
      });
    },
  };
};

/**
 * An helper to build components that download expense's invoice. Does not check the permissions.
 */
const ExpenseInvoiceDownloadHelper = ({
  children,
  expense,
  collective,
  onError,
}: InvoiceDownloadHelperProps & {
  children: (state: ReturnType<typeof useExpenseInvoiceDownloadHelper>) => React.ReactNode;
}) => {
  const state = useExpenseInvoiceDownloadHelper({ expense, collective, onError });
  return children(state);
};

export default ExpenseInvoiceDownloadHelper;
