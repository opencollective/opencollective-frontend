/**
 * Form schema: the validation rules of the Expense form.
 *
 * The schema is built from the form options only. Rules that depend on other values read them from
 * the value being validated, so validation always matches the current values.
 */
import { checkVATNumberFormat, TaxType } from '@opencollective/taxes';
import dayjs from 'dayjs';
import { isEmpty, isNull } from 'lodash-es';
import type { IntlShape } from 'react-intl';
import { z } from 'zod';

import { CollectiveType } from '../../../lib/constants/collectives';
import { Currency, ExpenseStatus, ExpenseType, PayoutMethodType } from '../../../lib/graphql/types/v2/graphql';
import { isValidEmail } from '../../../lib/utils';
import { NEW_ACCOUNT_BALANCE_PAYOUT_METHOD_ID, NEW_PAYOUT_METHOD_ID } from '../../expenses/lib/constants';

import { getCustomZodErrorMap } from '../../FormikZod';
import { isEmptyHTMLValue } from '../../HTMLContent';
import { supportsBaseExpenseTypes } from '../form/helper';

import { type FormFieldPath, getValidatedValueKeys } from './form-steps';
import { getAccountQuerySlug, getPayeeChoice, PayeeKind } from './payee-choice';
import type { ExpenseFormOptions, ExpenseFormValues, RecursivePartial } from './types';
import { InviteeAccountType, RecurrenceFrequencyOption, YesNoOption } from './types';

/**
 * A recurrence end date is optional (leaving it empty means an open-ended recurrence), but when set
 * it must be a valid date in the future.
 */
export function isValidRecurrenceEndAt(
  recurrenceFrequency?: RecurrenceFrequencyOption | null,
  recurrenceEndAt?: string | null,
): boolean {
  if (!recurrenceFrequency || recurrenceFrequency === RecurrenceFrequencyOption.NONE) {
    return true;
  }
  if (!recurrenceEndAt) {
    return true; // No end date means open-ended recurrence
  }
  const endsAt = dayjs(recurrenceEndAt);
  return endsAt.isValid() && endsAt.isAfter(dayjs().startOf('day'));
}

/**
 * Zod 4 skips the validation of optional keys that are absent from the values. Wrapping a field in a transform makes
 * it run on absent values, as in Zod 3, so refinements can make an optional field conditionally required.
 */
const validatedWhenAbsent = <T extends z.ZodType>(schema: T) => schema.transform(value => value);

/**
 * Builds dynamic Zod validation schema based on form options and context.
 *
 * This function creates different validation rules depending on:
 * - Expense type (INVOICE vs RECEIPT vs GRANT)
 * - Account settings (VAT/GST requirements, accounting categories)
 * - Form state (invite vs direct submission)
 *
 * @param values Current form values
 * @param options Form configuration options
 * @param intl Internationalization context for error messages
 * @returns Zod schema for form validation
 */
function buildFieldsSchema(values: ExpenseFormValues, options: Omit<ExpenseFormOptions, 'schema'>, intl: IntlShape) {
  const requiredMessage = { message: intl.formatMessage({ defaultMessage: 'Required', id: 'Seanpx' }) };
  const payee = getPayeeChoice(values);
  const schema = z.object({
    accountSlug: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(slug => {
          return Boolean(getAccountQuerySlug(slug));
        }, requiredMessage)
        .refine(
          accountSlug => {
            if (!accountSlug) {
              return false;
            }
            if (!options.supportedExpenseTypes) {
              return true;
            }

            if (
              values.expenseTypeOption === ExpenseType.GRANT &&
              !options.supportedExpenseTypes.includes(ExpenseType.GRANT)
            ) {
              return false;
            }

            if (
              values.expenseTypeOption !== ExpenseType.GRANT &&
              !supportsBaseExpenseTypes(options.supportedExpenseTypes)
            ) {
              return false;
            }

            return true;
          },
          {
            error: intl.formatMessage({
              defaultMessage: 'The selected account does not support expense submissions.',
              id: '6dZw2w',
            }),
          },
        ),
    ),
    payeeSlug: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(slug => {
          const { kind } = getPayeeChoice({ ...values, payeeSlug: slug ?? undefined });
          if (kind === PayeeKind.INVITE_NEW || kind === PayeeKind.INVITE_EXISTING_USER) {
            return true;
          }

          return options.expense?.status === ExpenseStatus.DRAFT && !options.loggedInAccount
            ? true
            : kind === PayeeKind.ACCOUNT;
        }, requiredMessage),
    ),
    expenseTypeOption: z.nativeEnum(ExpenseType).refine(v => {
      if (v === ExpenseType.GRANT && options.account?.type === CollectiveType.FUND) {
        return true;
      }

      if ((options.account?.supportedExpenseTypes?.length ?? 0) > 0) {
        return options.account!.supportedExpenseTypes!.includes(v);
      }

      return true;
    }, requiredMessage),
    payoutMethodId: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(v => {
          if (payee.isInvite) {
            return true;
          }
          if (
            v === NEW_ACCOUNT_BALANCE_PAYOUT_METHOD_ID &&
            options.payoutMethods?.some(pm => pm.type === PayoutMethodType.ACCOUNT_BALANCE)
          ) {
            return true;
          }

          if (
            options.payee?.type === CollectiveType.VENDOR &&
            !('hasPayoutMethod' in options.payee && options.payee.hasPayoutMethod)
          ) {
            return false;
          }

          // If the payee has a host and the payer account is under a different one, show the host's payout method (cross-host expense)
          if (v && v !== NEW_PAYOUT_METHOD_ID) {
            const payee = options.payee;
            const account = options.account;
            const host = account && 'host' in account ? account.host : null;
            const payeeHost = payee && 'host' in payee ? payee.host : null;
            if (payeeHost && host && payeeHost.id !== host.id) {
              if (!payeeHost.payoutMethods?.some(pm => pm.id === v)) {
                return false;
              }
            } else if (!options.payee?.payoutMethods?.some(pm => pm.id === v)) {
              return false;
            }
          }

          return true;
        }, requiredMessage),
    ),
    accountingCategoryId: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(v => {
          if (
            options.isAccountingCategoryRequired &&
            (options.accountingCategories?.length ?? 0) > 0 &&
            !options.accountingCategories!.some(ac => ac.id === v) &&
            !isNull(v) && // null represents "I don't know" and is a valid option
            values.expenseTypeOption !== ExpenseType.GRANT
          ) {
            return false;
          }

          return true;
        }, requiredMessage),
    ),
    title: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(v => {
          if (payee.isInvite || values.expenseTypeOption === ExpenseType.GRANT) {
            return true;
          }

          return v!.length > 0;
        }, requiredMessage)
        .refine(v => !v || v.length <= 255, {
          message: 'Expense description is too long (max 255 characters).',
        }),
    ),
    tags: z.array(z.string()).optional(),
    privateMessage: z.string().optional().nullable(),
    recurrenceFrequency: z.nativeEnum(RecurrenceFrequencyOption).optional(),
    recurrenceEndAt: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(recurrenceEndAt => isValidRecurrenceEndAt(values.recurrenceFrequency, recurrenceEndAt), {
          message: intl.formatMessage({ defaultMessage: 'End date must be in the future', id: 'd1V3ET' }),
        }),
    ),
    referenceCurrency: validatedWhenAbsent(
      z
        .nativeEnum(Currency)
        .optional()
        .nullable()
        .refine(
          v => {
            // If multiple currencies are supported, the reference currency must be set
            const availableReferenceCurrencies = options.availableReferenceCurrencies!;
            if (availableReferenceCurrencies.length > 1) {
              return v && availableReferenceCurrencies.includes(v);
            } else {
              return !v || v === availableReferenceCurrencies[0];
            }
          },
          {
            error: issue =>
              issue.input
                ? intl.formatMessage({ defaultMessage: 'Invalid value', id: 'FormError.InvalidValue' })
                : intl.formatMessage({ defaultMessage: 'Required', id: 'Seanpx' }),
          },
        ),
    ),
    additionalAttachments: z
      .array(z.union([z.string().url(), z.object({ url: z.string().url() })]))
      .optional()
      .nullable(),
    invoiceFile: validatedWhenAbsent(
      z
        .union([
          z.string().url().nullish(),
          z.object({
            url: z.string().url().nullish(),
          }),
        ])
        .refine(attachment => {
          if (payee.isInvite) {
            return true;
          }

          if (values.expenseTypeOption === ExpenseType.INVOICE && values.hasInvoiceOption === YesNoOption.YES) {
            return typeof attachment === 'string' ? !!attachment : !!attachment?.url;
          }
          return true;
        }, requiredMessage),
    ),
    invoiceNumber: z.string().nullish(),
    invoiceInfo: z.string().optional(),
    expenseItems: z.array(
      z
        .object({
          description: validatedWhenAbsent(
            z
              .string()
              .nullish()
              .refine(v => {
                if (
                  options.expense?.status !== ExpenseStatus.DRAFT &&
                  !options.loggedInAccount &&
                  !options.isAdminOfPayee &&
                  options.payee?.type !== CollectiveType.VENDOR
                ) {
                  return true;
                }

                return !isEmptyHTMLValue(v);
              }, requiredMessage),
          ),
          attachment: validatedWhenAbsent(
            z
              .union([
                z.string().nullish(),
                z.object({
                  url: z.string().nullish(),
                }),
              ])
              .nullish()
              .refine(attachment => {
                const typesWithoutItemAttachment: Array<ExpenseType | null | undefined> = [
                  ExpenseType.GRANT,
                  ExpenseType.INVOICE,
                  ExpenseType.SETTLEMENT,
                  ExpenseType.PLATFORM_BILLING,
                ];
                if (typesWithoutItemAttachment.includes(values.expenseTypeOption)) {
                  return true;
                }

                return typeof attachment === 'string' ? !!attachment : !!attachment?.url;
              }, requiredMessage),
          ),
          incurredAt: validatedWhenAbsent(
            z
              .string()
              .nullish()
              .refine(incurredAt => {
                // Invitees fill in the date themselves. This only applies to new invites, not to edits of
                // an existing expense, where the API requires every item to have a date.
                if (options.allowInvite && !options.isAdminOfPayee && options.payee?.type !== CollectiveType.VENDOR) {
                  return true;
                } else if (values.expenseTypeOption === ExpenseType.GRANT) {
                  return true;
                }

                return !!incurredAt;
              }, requiredMessage),
          ),
          amount: z.object({
            valueInCents: z.number().min(1),
            currency: z.string().refine(v => Object.values(Currency).includes(v as Currency), {
              error: intl.formatMessage(
                {
                  id: 'FormError.enum',
                  defaultMessage: 'Must be one of: {options}',
                },
                {
                  options: Object.values(Currency).join(','),
                },
              ),
            }),
            exchangeRate: z
              .object({
                value: z.number(),
                source: z.string(),
                fromCurrency: z.string(),
                toCurrency: z.string(),
                date: z.string().nullable(),
              })
              .nullable(),
          }),
        })
        .refine(
          item => {
            if (item.amount.currency && item.amount.currency !== options.expenseCurrency) {
              return (
                item.amount.exchangeRate?.value &&
                item.amount.exchangeRate?.source &&
                item.amount.exchangeRate?.toCurrency === options.expenseCurrency
              );
            }
            return true;
          },
          {
            error: intl.formatMessage({ defaultMessage: 'Missing exchange rate', id: 'UXE8lX' }),
            path: ['amount', 'exchangeRate', 'value'],
          },
        ),
    ),
    hasTax: z.boolean().nullable(),
    tax: z
      .object({
        rate: z
          .number()
          .refine(
            v => {
              if (options.taxType !== TaxType.GST) {
                return true;
              }
              return [0, 0.15].includes(v);
            },
            {
              error: intl.formatMessage(
                {
                  id: 'FormError.enum',
                  defaultMessage: 'Must be one of: {options}',
                },
                {
                  options: '0%, 15%',
                },
              ),
            },
          )
          .refine(
            v => {
              if (options.taxType !== TaxType.VAT) {
                return true;
              }

              return v >= 0 && v < 1;
            },
            {
              error: intl.formatMessage(
                { defaultMessage: 'Value must be between {min} and {max}', id: 'f5QMcL' },
                { min: '0%', max: '100%' },
              ),
            },
          ),
        idNumber: z
          .string()
          .nullable()
          .refine(
            v => {
              if (options.taxType !== TaxType.VAT) {
                return true;
              }

              // `v` is null when the VAT identifier is empty: it is not a valid VAT number
              return !isNull(v) && checkVATNumberFormat(v).isValid;
            },
            {
              error: intl.formatMessage({ defaultMessage: 'Invalid VAT Number', id: 'zL/Rl8' }),
            },
          ),
      })
      .nullable()
      .refine(v => {
        if (!values.hasTax) {
          return true;
        }

        return !!v;
      }),
    acknowledgedCollectiveInvoiceExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.INVOICE &&
            options.account?.policies?.EXPENSE_POLICIES?.invoicePolicy
              ? v
              : true,
          requiredMessage,
        ),
    ),
    acknowledgedCollectiveReceiptExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.RECEIPT &&
            options.account?.policies?.EXPENSE_POLICIES?.receiptPolicy
              ? v
              : true,
          requiredMessage,
        ),
    ),
    acknowledgedCollectiveTitleExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(v => {
          if (values.expenseTypeOption === ExpenseType.GRANT) {
            return true;
          }
          return options.account?.policies?.EXPENSE_POLICIES?.titlePolicy ? v : true;
        }, requiredMessage),
    ),
    acknowledgedCollectiveGrantExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.GRANT && options.account?.policies?.EXPENSE_POLICIES?.grantPolicy
              ? v
              : true,
          requiredMessage,
        ),
    ),
    acknowledgedHostInvoiceExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.INVOICE &&
            options.host?.policies?.EXPENSE_POLICIES?.invoicePolicy &&
            options.host?.slug !== options.account?.slug
              ? v
              : true,
          requiredMessage,
        ),
    ),
    acknowledgedHostReceiptExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.RECEIPT &&
            options.host?.policies?.EXPENSE_POLICIES?.receiptPolicy &&
            options.host?.slug !== options.account?.slug
              ? v
              : true,
          requiredMessage,
        ),
    ),
    acknowledgedHostTitleExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(v => {
          if (values.expenseTypeOption === ExpenseType.GRANT) {
            return true;
          }
          return options.host?.policies?.EXPENSE_POLICIES?.titlePolicy && options.host?.slug !== options.account?.slug
            ? v
            : true;
        }, requiredMessage),
    ),
    acknowledgedHostGrantExpensePolicy: validatedWhenAbsent(
      z
        .boolean()
        .nullish()
        .refine(
          v =>
            values.expenseTypeOption === ExpenseType.GRANT &&
            options.host?.policies?.EXPENSE_POLICIES?.grantPolicy &&
            options.host?.slug !== options.account?.slug
              ? v
              : true,
          requiredMessage,
        ),
    ),
    payoutMethodNameDiscrepancyReason: z.string().nullish().optional(),
    // See https://github.com/opencollective/opencollective/issues/8306
    // .refine(v => {
    //   if (options.payoutMethod?.type === PayoutMethodType.BANK_ACCOUNT) {
    //     const accountHolderName: string = options.payoutMethod?.data?.accountHolderName ?? '';
    //     const payeeLegalName: string = options.payee?.legalName ?? options.payee?.name ?? '';
    //     if (accountHolderName.trim().toLowerCase() !== payeeLegalName.trim().toLowerCase()) {
    //       return !!v;
    //     }
    //   }

    //   return true;
    // }, requiredMessage)
    newPayoutMethod: z.object({
      type: validatedWhenAbsent(
        z
          .nativeEnum(PayoutMethodType)
          .nullish()
          .refine(type => {
            if (payee.isInvite) {
              return true;
            }

            if (options.payee?.type === CollectiveType.VENDOR && !options.isHostAdmin) {
              return true;
            }

            if (options.expense?.status === ExpenseStatus.DRAFT && !options.loggedInAccount) {
              return !!type;
            }

            if (!values.payoutMethodId || values.payoutMethodId === NEW_PAYOUT_METHOD_ID) {
              return !!type;
            }

            return true;
          }, requiredMessage),
      ),
      name: z.string().nullish(),
      data: z
        .object({
          currency: validatedWhenAbsent(
            z
              .string()
              .nullish()
              .refine(currency => {
                if (payee.isInvite) {
                  return true;
                }

                if (options.payee?.type === CollectiveType.VENDOR && !options.isHostAdmin) {
                  return true;
                }

                if (values.payoutMethodId === NEW_ACCOUNT_BALANCE_PAYOUT_METHOD_ID) {
                  return true;
                }

                if (values.payoutMethodId === NEW_PAYOUT_METHOD_ID) {
                  return !!currency;
                }

                return true;
              }, requiredMessage),
          ),
        })
        .nullish(),
    }),
    inviteNote: z.string().nullish(),
    inviteeExistingAccount: validatedWhenAbsent(
      z
        .string()
        .nullish()
        .refine(inviteeExistingAccount => {
          if (payee.kind === PayeeKind.INVITE_EXISTING_USER) {
            return !!inviteeExistingAccount;
          }

          return true;
        }, requiredMessage),
    ),
    inviteeNewIndividual: z.object({
      name: validatedWhenAbsent(
        z
          .string()
          .nullish()
          .refine(name => {
            if (payee.kind === PayeeKind.INVITE_NEW && values.inviteeAccountType === InviteeAccountType.INDIVIDUAL) {
              return !isEmpty(name);
            }

            return true;
          }, requiredMessage),
      ),
      email: validatedWhenAbsent(
        z
          .string()
          .nullish()
          .refine(email => {
            if (payee.kind === PayeeKind.INVITE_NEW && values.inviteeAccountType === InviteeAccountType.INDIVIDUAL) {
              return isValidEmail(email);
            }

            return true;
          }, requiredMessage)
          .refine(
            email => {
              if (email) {
                return isValidEmail(email);
              }

              return true;
            },
            {
              error: intl.formatMessage({
                defaultMessage: 'This email address is not valid',
                id: 'FormError.InvalidEmail',
              }),
            },
          ),
      ),
    }),
    inviteeNewOrganization: z.object({
      name: validatedWhenAbsent(
        z
          .string()
          .nullish()
          .refine(name => {
            if (payee.kind === PayeeKind.INVITE_NEW && values.inviteeAccountType === InviteeAccountType.ORGANIZATION) {
              return !isEmpty(name);
            }

            return true;
          }, requiredMessage),
      ),
      email: validatedWhenAbsent(
        z
          .string()
          .nullish()
          .refine(email => {
            if (payee.kind === PayeeKind.INVITE_NEW && values.inviteeAccountType === InviteeAccountType.ORGANIZATION) {
              return !!email;
            }

            return true;
          }, requiredMessage)
          .refine(
            email => {
              if (email) {
                return isValidEmail(email);
              }

              return true;
            },
            {
              error: intl.formatMessage({
                defaultMessage: 'This email address is not valid',
                id: 'FormError.InvalidEmail',
              }),
            },
          ),
      ),
      organization: validatedWhenAbsent(
        z
          .object({
            name: validatedWhenAbsent(
              z
                .string()
                .nullish()
                .refine(name => {
                  if (
                    payee.kind === PayeeKind.INVITE_NEW &&
                    values.inviteeAccountType === InviteeAccountType.ORGANIZATION
                  ) {
                    return !isEmpty(name);
                  }

                  return true;
                }, requiredMessage),
            ),
            slug: validatedWhenAbsent(
              z
                .string()
                .nullish()
                .refine(slug => {
                  if (
                    payee.kind === PayeeKind.INVITE_NEW &&
                    values.inviteeAccountType === InviteeAccountType.ORGANIZATION
                  ) {
                    return !isEmpty(slug);
                  }

                  return true;
                }, requiredMessage),
            ),
            website: z.string().nullish(),
            description: validatedWhenAbsent(
              z
                .string()
                .nullish()
                .refine(description => {
                  if (
                    payee.kind === PayeeKind.INVITE_NEW &&
                    values.inviteeAccountType === InviteeAccountType.ORGANIZATION
                  ) {
                    return !isEmpty(description);
                  }

                  return true;
                }, requiredMessage),
            ),
          })
          .nullish()
          .refine(organization => {
            if (payee.kind === PayeeKind.INVITE_NEW && values.inviteeAccountType === InviteeAccountType.ORGANIZATION) {
              return !!organization;
            }

            return true;
          }, requiredMessage),
      ),
    }),
  });

  return schema;
}

/** The form values the schema validates */
export function getFormSchemaKeys(): (keyof ExpenseFormValues)[] {
  const intl = { formatMessage: () => '' } as unknown as IntlShape;
  return Object.keys(buildFieldsSchema({} as ExpenseFormValues, {}, intl).shape) as (keyof ExpenseFormValues)[];
}

function buildSchemaForValues(
  values: ExpenseFormValues,
  options: Omit<ExpenseFormOptions, 'schema'>,
  intl: IntlShape,
  validatedKeys?: (keyof ExpenseFormValues)[],
) {
  const fieldsSchema = buildFieldsSchema(values, options, intl);
  const schema = validatedKeys
    ? fieldsSchema.pick(
        Object.fromEntries(validatedKeys.map(key => [key, true])) as { [K in keyof typeof fieldsSchema.shape]?: true },
      )
    : fieldsSchema;

  return schema.superRefine((value, ctx) => {
    const validatesPayerAndPayee =
      !validatedKeys || (validatedKeys.includes('accountSlug') && validatedKeys.includes('payeeSlug'));
    if (validatesPayerAndPayee && value.accountSlug && value.payeeSlug && value.accountSlug === value.payeeSlug) {
      const issue = {
        code: z.ZodIssueCode.custom,
        message: intl.formatMessage({
          id: 'ExpenseForm.PayerPayeeMustDiffer',
          defaultMessage: 'The account paying and the account getting paid must be different.',
        }),
      };

      ctx.addIssue({ ...issue, path: ['accountSlug'] });
      ctx.addIssue({ ...issue, path: ['payeeSlug'] });
    }
  });
}

type ExpenseFormSchema = z.ZodType<RecursivePartial<ExpenseFormValues>>;

/**
 * Builds the validation schema of the Expense form from its options.
 *
 * @param validatedFields Only validate these fields (partial validation), all by default
 */
export function buildFormSchema(
  options: Omit<ExpenseFormOptions, 'schema'>,
  intl: IntlShape,
  validatedFields?: readonly FormFieldPath[],
): ExpenseFormSchema {
  const validatedKeys = validatedFields && getValidatedValueKeys(validatedFields);
  const errorMap = getCustomZodErrorMap(intl);
  return z.custom<RecursivePartial<ExpenseFormValues>>().superRefine((values, ctx) => {
    const result = buildSchemaForValues(values as ExpenseFormValues, options, intl, validatedKeys).safeParse(values, {
      error: errorMap,
    });
    if (!result.success) {
      result.error.issues.forEach(issue => ctx.addIssue({ ...issue, code: z.ZodIssueCode.custom }));
    }
  });
}
