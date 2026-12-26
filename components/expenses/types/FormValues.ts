import type {
  AmountInput,
  ExpenseAttachedFileInput,
  ExpenseType,
  PayoutMethodType,
  UploadFileResult,
} from '../../../lib/graphql/types/v2/graphql';

export interface ExpenseItemFormValues {
  id?: string;
  incurredAt: Date | string | null;
  description: string;
  amountV2: AmountInput;
  url?: string;
  __isNew?: boolean;
  __parsingResult?: NonNullable<UploadFileResult['parsingResult']>['expense'];
  __isUploading?: boolean;
  __file?: { name?: string | null; path?: string | null };
  __fromInput?: 'multi';
}

/**
 * The values of the expense form, as stored by formik in `values`.
 * /!\ This object is not complete, we'll progressively add fields as we migrate the expense flow to TypeScript.
 */
export interface ExpenseFormValues {
  type: ExpenseType;
  description: string;
  longDescription: string;
  items: ExpenseItemFormValues[];
  attachedFiles: ExpenseAttachedFileInput[];
  payee: { id: string; name: string; type: string };
  privateMessage: string;
  invoiceInfo: string;
  currency: string;
  payeeLocation: { address: string; country: string };
  payoutMethod: { id: string; type: PayoutMethodType; data: Record<string, unknown>; currency: string };
  draft: Omit<ExpenseFormValues, 'draft'>;
}
