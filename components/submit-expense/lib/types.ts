/**
 * Types shared by the Expense form modules (values, options, start options).
 */
import type { TaxType } from '@opencollective/taxes';
import type { z } from 'zod';

import type {
  Currency,
  ExpenseFormSchemaHostFieldsFragment,
  ExpenseFormSchemaQuery,
  ExpenseLockableFields,
  ExpenseType,
  ExpenseVendorFieldsFragment,
  LocationInput,
  MakeOptional,
  PayoutMethodType,
} from '../../../lib/graphql/types/v2/graphql';

import type { FormFieldPath } from './form-steps';

export enum InviteeAccountType {
  INDIVIDUAL = 'INDIVIDUAL',
  ORGANIZATION = 'ORGANIZATION',
}

type ExpenseItemExchangeRate = {
  value?: number;
  source?: string;
  fromCurrency?: string;
  toCurrency?: string;
  date?: string;
};

type FormQueryLoggedInAccount = NonNullable<ExpenseFormSchemaQuery['loggedInAccount']>;
type FormQueryExpense = NonNullable<ExpenseFormSchemaQuery['expense']>;
type FormQueryPayoutMethod = NonNullable<NonNullable<FormQueryLoggedInAccount['payoutMethods']>[number]>;
type FormPayoutMethod = MakeOptional<FormQueryPayoutMethod, 'createdAt' | 'updatedAt'>;

export type ExpenseItem = {
  id?: string;
  key?: string; // used to enable FlipMove animations (will either be a generated uuid on "Add item", or using the expense item id)
  description?: string;
  incurredAt?: string | null;
  amount?: {
    value?: number;
    valueInCents?: number | null;
    currency?: string | null;
    exchangeRate?: ExpenseItemExchangeRate | null;
    referenceExchangeRate?: ExpenseItemExchangeRate | { source: 'OPENCOLLECTIVE' };
  };
  attachment?: Attachment | null;
};

export enum RecurrenceFrequencyOption {
  NONE = 'none',
  MONTH = 'month',
  QUARTER = 'quarter',
  WEEK = 'week',
  YEAR = 'year',
}

export enum YesNoOption {
  YES = 'yes',
  NO = 'no',
}

export type Attachment =
  | string
  | {
      id?: string | null;
      name?: string | null;
      size?: number | null;
      type?: string | null;
      url?: string | null;
    };

export type ExpenseFormValues = {
  accountSlug?: string;

  inviteeExistingAccount?: string;

  inviteeAccountType: InviteeAccountType;

  inviteeNewIndividual: {
    name?: string;
    email?: string;
  };

  inviteeNewOrganization: {
    name?: string;
    email?: string;
    organization: {
      name?: string;
      slug?: string;
      website?: string;
      description?: string;
    };
  };

  inviteNote?: string | null;

  recurrenceFrequency?: RecurrenceFrequencyOption;
  recurrenceEndAt?: string;

  payoutMethodNameDiscrepancyReason?: string;
  newPayoutMethod: {
    type?: PayoutMethodType;
    name?: string;
    isSaved?: boolean;
    data?: { currency?: string; accountHolderName?: string } & Record<string, unknown>;
  };

  payeeSlug?: string | null;
  payeeLocation?: LocationInput;
  expenseTypeOption?: ExpenseType | null;
  payoutMethodId?: string | null;
  title?: string;
  accountingCategoryId?: string | null;
  tags?: string[];
  privateMessage?: string | null;
  expenseItems?: ExpenseItem[];
  additionalAttachments?: Attachment[];
  referenceCurrency?: Currency | null; // The "payment source" currency to use for conversions
  hasTax?: boolean;
  tax?: {
    rate: number;
    idNumber?: string | null;
  } | null;
  acknowledgedCollectiveInvoiceExpensePolicy?: boolean;
  acknowledgedCollectiveReceiptExpensePolicy?: boolean;
  acknowledgedCollectiveTitleExpensePolicy?: boolean;
  acknowledgedCollectiveGrantExpensePolicy?: boolean;
  acknowledgedHostInvoiceExpensePolicy?: boolean;
  acknowledgedHostReceiptExpensePolicy?: boolean;
  acknowledgedHostTitleExpensePolicy?: boolean;
  acknowledgedHostGrantExpensePolicy?: boolean;
  hasInvoiceOption?: YesNoOption;
  invoiceFile?: Attachment | null;
  invoiceNumber?: string | null;
  invoiceInfo?: string;
};

export type ExpenseFormOptions = {
  schema: z.ZodType<RecursivePartial<ExpenseFormValues>>;
  supportedExpenseTypes?: ExpenseType[];
  allowInvite?: boolean;
  payoutProfiles?: FormQueryLoggedInAccount[];
  payoutMethods?: FormPayoutMethod[];
  payoutMethod?: FormPayoutMethod | ExpenseFormValues['newPayoutMethod'];
  supportedPayoutMethods?: PayoutMethodType[];
  newPayoutMethodTypes?: PayoutMethodType[];
  expenseTags?: ExpenseFormSchemaHostFieldsFragment['expensesTags'];
  isAccountingCategoryRequired?: boolean;
  accountingCategories?: ExpenseFormSchemaHostFieldsFragment['accountingCategories']['nodes'];
  allowExpenseItemAttachment?: boolean;
  taxType?: TaxType;
  recentlySubmittedExpenses?: ExpenseFormSchemaQuery['recentlySubmittedExpenses'];
  host?: ExpenseFormSchemaHostFieldsFragment;
  vendorsForAccount?: ExpenseVendorFieldsFragment[];
  showVendorsOption?: boolean;
  account?: ExpenseFormSchemaQuery['account'] | FormQueryExpense['account'];
  payee?: ExpenseFormSchemaQuery['payee'];
  isAdminOfPayee?: boolean;
  isAdminOfPayeeHost?: boolean;
  isHostAdmin?: boolean;
  submitter?: ExpenseFormSchemaQuery['submitter'];
  loggedInAccount?: ExpenseFormSchemaQuery['loggedInAccount'];
  expense?: ExpenseFormSchemaQuery['expense'];
  totalInvoicedInExpenseCurrency?: number | null;
  invitee?: ExpenseFormValues['inviteeNewIndividual'] | ExpenseFormValues['inviteeNewOrganization'];
  expenseCurrency?: Currency;
  availableReferenceCurrencies?: Currency[]; // Available currencies that can be selected as reference
  allowDifferentItemCurrency?: boolean;
  isLongFormItemDescription?: boolean;
  hasExpenseItemDate?: boolean;
  canSetupRecurrence?: boolean;
  canChangeAccount?: boolean;
  lockedFields?: Array<ExpenseLockableFields | null>;
  hasInvalidAccount?: boolean;
  isPaypalConnectEnabled?: boolean;
};

export type RecursivePartial<T> = {
  [P in keyof T]?: T[P] extends (infer U)[]
    ? RecursivePartial<U>[]
    : T[P] extends object | undefined
      ? RecursivePartial<T[P]>
      : T[P];
};

export type ExpenseFormStartOptions = {
  duplicateExpense?: boolean;
  expenseId?: number | null;
  draftKey?: string;
  isInlineEdit?: boolean;
  /** Only validate these fields (partial validation), all by default */
  pickSchemaFields?: readonly FormFieldPath[];
};

/** All the form values, at runtime (the type checker ensures the list is complete) */
export const EXPENSE_FORM_VALUE_KEYS = Object.keys({
  accountSlug: true,
  inviteeExistingAccount: true,
  inviteeAccountType: true,
  inviteeNewIndividual: true,
  inviteeNewOrganization: true,
  inviteNote: true,
  recurrenceFrequency: true,
  recurrenceEndAt: true,
  payoutMethodNameDiscrepancyReason: true,
  newPayoutMethod: true,
  payeeSlug: true,
  payeeLocation: true,
  expenseTypeOption: true,
  payoutMethodId: true,
  title: true,
  accountingCategoryId: true,
  tags: true,
  privateMessage: true,
  expenseItems: true,
  additionalAttachments: true,
  referenceCurrency: true,
  hasTax: true,
  tax: true,
  acknowledgedCollectiveInvoiceExpensePolicy: true,
  acknowledgedCollectiveReceiptExpensePolicy: true,
  acknowledgedCollectiveTitleExpensePolicy: true,
  acknowledgedCollectiveGrantExpensePolicy: true,
  acknowledgedHostInvoiceExpensePolicy: true,
  acknowledgedHostReceiptExpensePolicy: true,
  acknowledgedHostTitleExpensePolicy: true,
  acknowledgedHostGrantExpensePolicy: true,
  hasInvoiceOption: true,
  invoiceFile: true,
  invoiceNumber: true,
  invoiceInfo: true,
} satisfies Record<keyof ExpenseFormValues, true>) as (keyof ExpenseFormValues)[];
