import React from 'react';
import { useMutation, useQuery } from '@apollo/client';
import { DialogClose } from '@radix-ui/react-dialog';
import type { FormikContextType } from 'formik';
import { Form, FormikProvider, useFormikContext } from 'formik';
import { uniqBy } from 'lodash-es';
import { AlertCircle, Pen } from 'lucide-react';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';
import { z } from 'zod';

import { i18nGraphqlException } from '../../lib/errors';
import {
  type AccountsDashboardQuery,
  type AccountsDashboardQueryVariables,
  type EditExpenseMutation,
  type EditExpenseMutationVariables,
  type Expense,
  ExpenseLockableFields,
  ExpenseStatus,
  ExpenseType,
  type ExpenseUpdateInput,
  type MoveExpenseMutation,
  type MoveExpenseMutationVariables,
} from '../../lib/graphql/types/v2/graphql';
import useDebouncedSearch from '../../lib/hooks/useDebouncedSearch';
import useLoggedInUser from '../../lib/hooks/useLoggedInUser';
import type LoggedInUser from '../../lib/LoggedInUser';
import { cn } from '../../lib/utils';
import { type ExpenseSubmissionPlan, getExpenseEditInputSlice } from '../submit-expense/lib/expense-input';
import { EDIT_EXPENSE_STEPS } from '../submit-expense/lib/form-steps';
import { getPayeeKind, PayeeKind } from '../submit-expense/lib/payee-choice';
import { getAccountReferenceInput, isSameAccount } from '@/lib/collective';

import CollectivePicker from '../CollectivePicker';
import { accountsQuery } from '../dashboard/sections/accounts/queries';
import { FormField } from '../FormField';
import { FormikZod } from '../FormikZod';
import MessageBox from '../MessageBox';
import RichTextEditor from '../RichTextEditor';
import {
  AdditionalAttachments,
  ExpenseItemsForm,
  ExpenseItemWrapper,
} from '../submit-expense/form/ExpenseItemsSection';
import { PayoutMethodFormContent } from '../submit-expense/form/PayoutMethodSection';
import { InvoiceFormOption } from '../submit-expense/form/TypeOfExpenseSection';
import { WhoIsGettingPaidForm } from '../submit-expense/form/WhoIsGettingPaidSection';
import type { ExpenseForm, ExpenseFormValues } from '../submit-expense/useExpenseForm';
import { InviteeAccountType, useExpenseForm, YesNoOption } from '../submit-expense/useExpenseForm';
import { Alert, AlertDescription } from '../ui/Alert';
import { Badge } from '../ui/Badge';
import { Button } from '../ui/Button';
import { Collapsible, CollapsibleContent } from '../ui/Collapsible';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../ui/Dialog';
import { Label } from '../ui/Label';
import { RadioGroup, RadioGroupCard } from '../ui/RadioGroup';
import { Skeleton } from '../ui/Skeleton';
import type { StepItem } from '../ui/Stepper';
import { Step, Stepper, useStepper } from '../ui/Stepper';
import { Tooltip, TooltipContent, TooltipTrigger } from '../ui/Tooltip';
import { toast } from '../ui/useToast';

import { editExpenseMutation, moveExpenseMutation } from './graphql/mutations';
import type { ExpensePageExpense } from './types/ExpensePage';
import { usePayoutMethodForm } from './usePayoutMethodForm';

type EditExpenseField =
  | 'title'
  | 'expenseDetails'
  | 'expenseItems'
  | 'payoutMethod'
  | 'payee'
  | 'paidBy'
  | 'type'
  | 'attachments'
  | 'invoiceFile'
  | 'attachReceipts'
  | 'privateMessage';

type EditExpenseSubmit = (values: Partial<ExpenseUpdateInput>) => Promise<void>;

type EditExpenseFormProps = { expense: ExpensePageExpense; onSubmit: EditExpenseSubmit };

const RenderFormFields = ({
  field,
  onSubmit,
  expense,
  handleClose,
}: EditExpenseFormProps & { field: EditExpenseField; handleClose: () => void }) => {
  switch (field) {
    case 'title':
      return <EditExpenseTitle onSubmit={onSubmit} expense={expense} />;
    case 'type':
      return <EditExpenseType onSubmit={onSubmit} expense={expense} />;
    case 'attachReceipts':
      return <AttachReceipts onSubmit={onSubmit} expense={expense} />;
    case 'expenseDetails':
      return <EditExpenseDetails onSubmit={onSubmit} expense={expense} />;
    case 'payoutMethod':
      // Drafts may submit an invitation through the edit mutation and still need the full form.
      return expense.status === ExpenseStatus.DRAFT ? (
        <EditDraftPayoutMethod onSubmit={onSubmit} expense={expense} />
      ) : (
        <EditPayoutMethod onSubmit={onSubmit} expense={expense} />
      );
    case 'payee':
      return <EditPayee onSubmit={onSubmit} expense={expense} />;
    case 'paidBy':
      return <EditPaidBy expense={expense} handleClose={handleClose} />;
    case 'privateMessage':
      return <EditPrivateMessage onSubmit={onSubmit} expense={expense} />;
  }
};

// The maximum the API accepts for `childrenAccounts`
const CHILDREN_ACCOUNTS_MAX_LIMIT = 100;

const EditPaidBy = ({ expense, handleClose }: { expense: ExpensePageExpense; handleClose: () => void }) => {
  const schema = z.object({
    destinationAccount: z.object({
      id: z.string().optional(),
      slug: z.string().optional(),
      name: z.string().optional(),
    }),
  });

  // `parent` is only on the account types with a parent: the expense queries select it with `... on AccountWithParent`
  const parentSlug =
    'parent' in expense.account ? (expense.account.parent as { slug?: string } | null | undefined)?.slug : undefined;
  const [search, setSearch] = React.useState('');
  const [debouncedSearch, setDebouncedSearch] = React.useState('');
  useDebouncedSearch(setDebouncedSearch, search, { delay: 300, noDelayEmpty: true });
  const accountSlug = parentSlug ?? expense.account.slug;

  // The first accounts are the base list, filtered by the picker in the browser (partial words)
  const { data, loading } = useQuery<AccountsDashboardQuery, AccountsDashboardQueryVariables>(accountsQuery, {
    variables: { accountSlug, limit: CHILDREN_ACCOUNTS_MAX_LIMIT, isActive: true },
  });

  // Past the limit, the server search (whole words) adds the matching accounts to the base list
  const searchTerm = debouncedSearch.trim();
  const isBaseListComplete = (data?.account?.childrenAccounts?.totalCount ?? 0) <= CHILDREN_ACCOUNTS_MAX_LIMIT;
  const { data: searchData, loading: searching } = useQuery<AccountsDashboardQuery, AccountsDashboardQueryVariables>(
    accountsQuery,
    {
      variables: { accountSlug, limit: CHILDREN_ACCOUNTS_MAX_LIMIT, isActive: true, searchTerm },
      skip: !searchTerm || !data?.account || isBaseListComplete,
    },
  );

  const activeAccounts = React.useMemo(() => {
    if (!data?.account) {
      return [];
    }
    const children = [
      ...(data.account.childrenAccounts?.nodes || []),
      ...(searchTerm ? searchData?.account?.childrenAccounts?.nodes || [] : []),
    ].filter(a => a?.isActive);
    return [data.account, ...uniqBy(children, 'id')];
  }, [data?.account, searchData?.account, searchTerm]);

  const intl = useIntl();
  const [moveExpense, { loading: submitting }] = useMutation<MoveExpenseMutation, MoveExpenseMutationVariables>(
    moveExpenseMutation,
  );

  const onSubmit = React.useCallback(
    async (values: z.infer<typeof schema>) => {
      try {
        const { data } = await moveExpense({
          variables: {
            expense: { id: expense.id },
            destinationAccount: getAccountReferenceInput(values.destinationAccount)!,
          },
        });
        handleClose();
        toast({
          variant: 'success',
          message: (
            <FormattedMessage
              defaultMessage="Expense moved to {accountName}"
              id="v+/yA3"
              values={{ accountName: data!.moveExpense.account.name }}
            />
          ),
        });
      } catch (err) {
        toast({ variant: 'error', message: i18nGraphqlException(intl, err) });
      }
    },
    [moveExpense, handleClose, intl, expense.id],
  );
  const isLoading = loading || submitting;

  const initialValues = {
    destinationAccount: {
      id: expense.account.id,
      name: expense.account.name as string | undefined,
      slug: expense.account.slug,
    },
  };

  return (
    <FormikZod<z.infer<typeof schema>>
      schema={schema}
      initialValues={initialValues}
      onSubmit={values => onSubmit(schema.parse(values))}
    >
      {({ setFieldValue, values }) => {
        // Check if the selected account is the same as the current expense account
        const payerIsAccount = isSameAccount(expense.account, values.destinationAccount);
        const payerIsPayee = isSameAccount(expense.payee, values.destinationAccount);
        return (
          <Form className="space-y-4">
            <FormField name="destinationAccount">
              {({ field }) => (
                <CollectivePicker
                  inputId={field.id}
                  collective={field.value}
                  collectives={activeAccounts}
                  isLoading={loading || searching}
                  onInputChange={setSearch}
                  onChange={({ value }: { value?: unknown }) => {
                    setFieldValue('destinationAccount', value);
                  }}
                />
              )}
            </FormField>
            {payerIsPayee && (
              <Alert variant="destructive" className="mt-4">
                <AlertDescription>
                  <AlertCircle className="inline-block align-text-bottom" size={16} />{' '}
                  <FormattedMessage
                    id="ExpenseForm.PayerPayeeMustDiffer"
                    defaultMessage="The account paying and the account getting paid must be different."
                  />
                </AlertDescription>
              </Alert>
            )}
            <EditExpenseActionButtons disabled={payerIsAccount || payerIsPayee || isLoading} loading={submitting} />
          </Form>
        );
      }}
    </FormikZod>
  );
};

const EditPayee = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const startOptions = React.useRef({
    expenseId: expense.legacyId,
    isInlineEdit: true,
    pickSchemaFields: EDIT_EXPENSE_STEPS.payee.fields,
  });
  const transformedOnSubmit = React.useCallback(
    (plan: ExpenseSubmissionPlan) => onSubmit(getExpenseEditInputSlice(plan, EDIT_EXPENSE_STEPS.payee.inputFields)),
    [onSubmit],
  );

  const expenseForm = useExpenseForm({
    initialValues: {
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      accountSlug: expense.account.slug,
      expenseItems: [
        {
          amount: {
            valueInCents: 0,
            currency: 'USD',
          },
          description: '',
        },
      ],
      hasInvoiceOption: YesNoOption.YES,
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
    },
    startOptions: startOptions.current,
    onSubmit: transformedOnSubmit,
  });

  const hasChangedPayee =
    getPayeeKind(expenseForm.values.payeeSlug) === PayeeKind.ACCOUNT &&
    expenseForm.values.payeeSlug !== expense.payee.slug;
  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <form className="space-y-6" onSubmit={e => e.preventDefault()}>
        <WhoIsGettingPaidForm {...WhoIsGettingPaidForm.getFormProps(expenseForm)} />
        <Collapsible open={hasChangedPayee}>
          <CollapsibleContent>
            <div className="space-y-3">
              <Label>
                <FormattedMessage defaultMessage="Pick new payout method" id="expense.pickPayoutMethod" />
              </Label>
              <PayoutMethodFormContent {...PayoutMethodFormContent.getFormProps(expenseForm)} />
            </div>
          </CollapsibleContent>
        </Collapsible>

        <EditExpenseActionButtons
          disabled={!hasChangedPayee || expenseForm.initialLoading || expenseForm.isLoadingOptions}
          handleSubmit={expenseForm.handleSubmit}
        />
      </form>
    </FormikProvider>
  );
};

const EditPayoutMethod = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const intl = useIntl();
  const expenseForm = usePayoutMethodForm(expense, onSubmit);
  return (
    <FormikProvider value={expenseForm}>
      <Form className="space-y-4">
        {expenseForm.error && <MessageBox type="error">{i18nGraphqlException(intl, expenseForm.error)}</MessageBox>}
        <PayoutMethodFormContent {...PayoutMethodFormContent.getFormProps(expenseForm)} />
        <EditExpenseActionButtons disabled={expenseForm.initialLoading} />
      </Form>
    </FormikProvider>
  );
};

const EditDraftPayoutMethod = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const startOptions = React.useRef({
    expenseId: expense.legacyId,
    isInlineEdit: true,
    pickSchemaFields: EDIT_EXPENSE_STEPS.draftPayoutMethod.fields,
  });
  const transformedOnSubmit = React.useCallback(
    (plan: ExpenseSubmissionPlan) =>
      onSubmit(getExpenseEditInputSlice(plan, EDIT_EXPENSE_STEPS.draftPayoutMethod.inputFields)),
    [onSubmit],
  );

  const expenseForm = useExpenseForm({
    initialValues: {
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      referenceCurrency: expense.currency,
      expenseItems: [
        {
          amount: {
            valueInCents: 0,
            currency: 'USD',
          },
          description: '',
        },
      ],
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
    },
    startOptions: startOptions.current,
    onSubmit: transformedOnSubmit,
  });

  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <form className="space-y-4" onSubmit={e => e.preventDefault()}>
        <PayoutMethodFormContent {...PayoutMethodFormContent.getFormProps(expenseForm)} />
        <EditExpenseActionButtons
          disabled={expenseForm.initialLoading || expenseForm.isLoadingOptions}
          handleSubmit={expenseForm.handleSubmit}
        />
      </form>
    </FormikProvider>
  );
};

const EditExpenseDetails = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const startOptions = React.useRef({
    expenseId: expense.legacyId,
    isInlineEdit: true,
    pickSchemaFields: EDIT_EXPENSE_STEPS.expenseDetails.fields,
  });
  const transformedOnSubmit = (plan: ExpenseSubmissionPlan) =>
    onSubmit(getExpenseEditInputSlice(plan, EDIT_EXPENSE_STEPS.expenseDetails.inputFields));

  const expenseForm = useExpenseForm({
    initialValues: {
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      expenseItems: [
        {
          amount: {
            valueInCents: 0,
            currency: 'USD',
          },
          description: '',
        },
      ],
      additionalAttachments: [],
      hasInvoiceOption: YesNoOption.YES,
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
    },
    startOptions: startOptions.current,
    onSubmit: transformedOnSubmit,
  });

  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <form className="space-y-4" onSubmit={e => e.preventDefault()}>
        <ExpenseItemsForm {...ExpenseItemsForm.getFormProps(expenseForm)} />
        {expenseForm.values.expenseTypeOption === ExpenseType.INVOICE && (
          <InvoiceFormOption {...InvoiceFormOption.getFormProps(expenseForm)} />
        )}
        <AdditionalAttachments {...AdditionalAttachments.getFormProps(expenseForm)} />
        <EditExpenseActionButtons
          disabled={expenseForm.initialLoading || expenseForm.isLoadingOptions}
          handleSubmit={expenseForm.handleSubmit}
        />
      </form>
    </FormikProvider>
  );
};

// `expenseItems` is optional in the form values type: the form of this dialog is initialized with the items of the expense
const AttachReceipts = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const startOptions = React.useRef({
    expenseId: expense.legacyId,
    isInlineEdit: true,
    pickSchemaFields: EDIT_EXPENSE_STEPS.attachReceipts.fields,
  });
  const transformedOnSubmit = (plan: ExpenseSubmissionPlan) =>
    onSubmit(getExpenseEditInputSlice(plan, EDIT_EXPENSE_STEPS.attachReceipts.inputFields));

  const expenseForm = useExpenseForm({
    initialValues: {
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      expenseItems: [
        {
          amount: {
            valueInCents: 0,
            currency: 'USD',
          },
          description: '',
        },
      ],
      additionalAttachments: [],
      hasInvoiceOption: YesNoOption.YES,
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
      expenseTypeOption: ExpenseType.CHARGE,
    },
    startOptions: startOptions.current,
    onSubmit: transformedOnSubmit,
  });

  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <form className="space-y-4" onSubmit={e => e.preventDefault()}>
        {expenseForm.initialLoading ? (
          <Skeleton className="h-42 w-full" />
        ) : (
          <div className="space-y-4">
            {expenseForm.values.expenseItems!.map((item, i) => (
              <ExpenseItemWrapper
                key={item.id}
                index={i}
                isAmountLocked={true}
                isDateLocked={true}
                isSubjectToTax={Boolean(expenseForm.options.taxType)}
              />
            ))}
          </div>
        )}

        <EditExpenseActionButtons
          disabled={expenseForm.initialLoading || expenseForm.isLoadingOptions}
          handleSubmit={expenseForm.handleSubmit}
        />
      </form>
    </FormikProvider>
  );
};

const getEditExpenseTypeSteps = (intl: IntlShape): StepItem[] => {
  return [
    {
      id: 'type',
      label: intl.formatMessage({ defaultMessage: 'Change type', id: '+KQjHt' }),
    },
    {
      id: 'details',
      label: intl.formatMessage({ defaultMessage: 'Update details', id: '9HFIjd' }),
    },
  ];
};

const EditExpenseType = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const intl = useIntl();

  const startOptions = React.useRef({
    expenseId: expense.legacyId,
    isInlineEdit: true,
    pickSchemaFields: EDIT_EXPENSE_STEPS.type.fields,
  });
  const transformedOnSubmit = (plan: ExpenseSubmissionPlan) =>
    onSubmit(getExpenseEditInputSlice(plan, EDIT_EXPENSE_STEPS.type.inputFields));

  const expenseForm = useExpenseForm({
    initialValues: {
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      expenseItems: [
        {
          amount: {
            valueInCents: 0,
            currency: 'USD',
          },
          description: '',
        },
      ],
      additionalAttachments: [],
      hasInvoiceOption: YesNoOption.YES,
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
    },
    startOptions: startOptions.current,
    onSubmit: transformedOnSubmit,
  });

  const steps = React.useMemo(() => getEditExpenseTypeSteps(intl), [intl]);

  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <form className="space-y-4" onSubmit={e => e.preventDefault()}>
        <Stepper initialStep={0} steps={steps} orientation="horizontal" className="mb-4">
          {steps.map(stepProps => {
            return (
              <Step key={stepProps.id} {...stepProps}>
                {stepProps.id === 'type' ? (
                  <React.Fragment>
                    {expenseForm.initialLoading ? (
                      <Skeleton className="h-20 w-full" />
                    ) : (
                      <ExpenseTypeStep expenseForm={expenseForm} />
                    )}
                  </React.Fragment>
                ) : stepProps.id === 'details' ? (
                  <React.Fragment>
                    {expenseForm.initialLoading ? (
                      <Skeleton className="h-20 w-full" />
                    ) : (
                      <EditTypeDetailsStep expenseForm={expenseForm} />
                    )}
                  </React.Fragment>
                ) : null}
              </Step>
            );
          })}
        </Stepper>
      </form>
    </FormikProvider>
  );
};

const ExpenseTypeStep = ({ expenseForm }: { expenseForm: ExpenseForm }) => {
  const { nextStep } = useStepper();

  // Get supported expense types from account, default to both INVOICE and RECEIPT for backward compatibility
  const supportedExpenseTypes = expenseForm.options.supportedExpenseTypes;
  const supportsInvoice = !supportedExpenseTypes || supportedExpenseTypes.includes(ExpenseType.INVOICE);
  const supportsReceipt = !supportedExpenseTypes || supportedExpenseTypes.includes(ExpenseType.RECEIPT);

  return (
    <React.Fragment>
      <RadioGroup
        disabled={expenseForm.options.lockedFields?.includes?.(ExpenseLockableFields.TYPE) || expenseForm.isSubmitting}
        value={expenseForm.values.expenseTypeOption}
        onValueChange={newValue => expenseForm.setFieldValue('expenseTypeOption', newValue as ExpenseType)}
        className="mb-4 flex flex-wrap"
      >
        {supportsInvoice && (
          <RadioGroupCard
            className="grow basis-0"
            value={ExpenseType.INVOICE}
            disabled={expenseForm.initialLoading || expenseForm.isSubmitting}
          >
            <div className="flex-1">
              <div className="mb-1 flex items-center justify-between gap-1">
                <div className="font-bold">
                  <FormattedMessage defaultMessage="Invoice" id="Expense.Type.Invoice" />
                </div>
                {expenseForm.options.expense?.type === ExpenseType.INVOICE && (
                  <Badge type="info" size="sm">
                    <FormattedMessage id="Expense.Type.current" defaultMessage="Current" />
                  </Badge>
                )}
              </div>
              <div className="text-muted-foreground">
                <FormattedMessage defaultMessage="I am submitting an invoice to get paid" id="plK07+" />
              </div>
            </div>
          </RadioGroupCard>
        )}

        {supportsReceipt && (
          <RadioGroupCard
            className="grow basis-0"
            value={ExpenseType.RECEIPT}
            disabled={expenseForm.initialLoading || expenseForm.isSubmitting}
          >
            <div className="flex-1">
              <div className="mb-1 flex items-center justify-between gap-1">
                <div className="font-bold">
                  <FormattedMessage defaultMessage="Reimbursement" id="ExpenseForm.ReceiptLabel" />
                </div>
                {expenseForm.options.expense?.type === ExpenseType.RECEIPT && (
                  <Badge type="info" size="sm">
                    <FormattedMessage id="Expense.Type.current" defaultMessage="Current" />
                  </Badge>
                )}
              </div>

              <div className="text-muted-foreground">
                <FormattedMessage defaultMessage="I want a reimbursement for something I've paid for" id="ZQSnky" />
              </div>
            </div>
          </RadioGroupCard>
        )}
      </RadioGroup>
      <DialogFooter className="gap-2 sm:gap-0">
        <DialogClose asChild>
          <Button variant="outline">
            <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
          </Button>
        </DialogClose>

        <Button
          disabled={
            expenseForm.initialLoading || expenseForm.options.expense?.type === expenseForm.values.expenseTypeOption
          }
          loading={expenseForm.isSubmitting}
          onClick={nextStep}
        >
          <FormattedMessage defaultMessage="Proceed" id="VNX4fn" />
        </Button>
      </DialogFooter>
    </React.Fragment>
  );
};

// `expenseItems` is optional in the form values type: the form of this dialog is initialized with the items of the expense
const EditTypeDetailsStep = ({ expenseForm }: { expenseForm: ExpenseForm }) => {
  const { prevStep } = useStepper();
  // Still called with the click event, which Formik uses to prevent the default submission
  const handleSubmit: () => void = expenseForm.handleSubmit;

  return (
    <React.Fragment>
      {expenseForm.values.expenseTypeOption === ExpenseType.RECEIPT && (
        <div className="space-y-4">
          {expenseForm.values.expenseItems![0].attachment ? (
            <MessageBox type="info">
              <FormattedMessage
                defaultMessage="The invoice file was moved to be the expense {count, plural, one {item} other {items}} attachment."
                id="EditExpense.InvoiceFileMovedToAttachment"
                values={{ count: expenseForm.values.expenseItems!.length }}
              />
            </MessageBox>
          ) : (
            <MessageBox type="info">
              <FormattedMessage
                defaultMessage="You need to attach {count, plural, one {a receipt to the expense item} other {receipts to the expense items}}."
                id="EditExpense.AttachReceiptRequired"
                values={{ count: expenseForm.values.expenseItems!.length }}
              />
            </MessageBox>
          )}

          {expenseForm.values.expenseItems!.map((item, i) => (
            <ExpenseItemWrapper
              key={item.id}
              index={i}
              isAmountLocked={true}
              isDateLocked={true}
              isDescriptionLocked={true}
              isSubjectToTax={Boolean(expenseForm.options.taxType)}
            />
          ))}
        </div>
      )}
      {expenseForm.values.expenseTypeOption === ExpenseType.INVOICE && (
        <div className="space-y-4">
          <MessageBox type="info">
            <FormattedMessage
              defaultMessage="The expense {count, plural, one {item attachment was moved to become the invoice file} other {item attachments were moved to additional attachments, you need to pick a single invoice file or generate one automatically}}."
              id="EditExpense.ExpenseItemAttachmentMoved"
              values={{ count: expenseForm.values.expenseItems!.length }}
            />
          </MessageBox>
          <InvoiceFormOption {...InvoiceFormOption.getFormProps(expenseForm)} />
        </div>
      )}

      <AdditionalAttachments {...AdditionalAttachments.getFormProps(expenseForm)} />
      <DialogFooter className="mt-4 gap-2 sm:gap-0">
        <Button variant="outline" onClick={prevStep}>
          <FormattedMessage defaultMessage="Back" id="Back" />
        </Button>

        <Button
          disabled={expenseForm.initialLoading || expenseForm.isLoadingOptions}
          type="submit"
          loading={expenseForm.isSubmitting}
          onClick={handleSubmit}
        >
          <FormattedMessage defaultMessage="Save" id="save" />
        </Button>
      </DialogFooter>
    </React.Fragment>
  );
};

const EditPrivateMessage = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const schema = z.object({
    privateMessage: z.string().optional(),
  });

  return (
    <FormikZod
      schema={schema}
      initialValues={{ privateMessage: expense.privateMessage || '' }}
      onSubmit={values => onSubmit(schema.parse(values))}
    >
      {({ setFieldValue, values }) => (
        <Form className="space-y-6">
          <FormField
            name="privateMessage"
            label={<FormattedMessage defaultMessage="Additional notes" id="xqG0ln" />}
            hint={
              <FormattedMessage
                defaultMessage="Share any important information that hasn't been covered in the previous sections."
                id="expense.notes.hint"
              />
            }
            isPrivate
            required={false}
            privateMessage={
              <FormattedMessage
                defaultMessage="This will only be visible to you, the Collective admins and its Fiscal Host"
                id="734IeW"
              />
            }
          >
            {({ field }) => (
              <RichTextEditor
                id={field.id}
                withBorders
                version="simplified"
                inputName={field.name}
                editorMinHeight={72}
                onChange={e => setFieldValue('privateMessage', e.target.value)}
                defaultValue={values.privateMessage}
                fontSize="13px"
                data-cy="ExpenseNotesEditor"
              />
            )}
          </FormField>
          <EditExpenseActionButtons />
        </Form>
      )}
    </FormikZod>
  );
};

const EditExpenseTitle = ({ expense, onSubmit }: EditExpenseFormProps) => {
  const schema = z.object({
    description: z.string().min(1),
  });

  return (
    <FormikZod schema={schema} initialValues={expense} onSubmit={values => onSubmit(schema.parse(values))}>
      <Form className="space-y-4">
        <FormField name="description" label="Title" />
        <EditExpenseActionButtons />
      </Form>
    </FormikZod>
  );
};

function EditExpenseActionButtons({
  handleSubmit,
  disabled,
  loading,
}: {
  handleSubmit?: () => void;
  disabled?: boolean;
  loading?: boolean;
}) {
  const formik = useFormikContext();

  return (
    <DialogFooter className="gap-2 sm:gap-0">
      <DialogClose asChild>
        <Button variant="outline">
          <FormattedMessage defaultMessage="Cancel" id="actions.cancel" />
        </Button>
      </DialogClose>

      <Button disabled={disabled || loading} type="submit" loading={formik.isSubmitting} onClick={handleSubmit}>
        <FormattedMessage defaultMessage="Save" id="save" />
      </Button>
    </DialogFooter>
  );
}

/**
 * Whether to ask the API to keep a draft as a draft (`isDraftEdit`). Someone other than the author (usually the
 * invitee) setting the payout method of a draft completes it, so they send `false`. Every other edit asks to keep the
 * draft, including its author setting the payout method. The API ignores the flag for other statuses.
 * The author is the user who created the expense: `createdByAccount` is their personal profile.
 */
const getIsDraftEdit = (
  expense: Pick<Expense, 'status'> & { createdByAccount?: { legacyId?: number } | null },
  field: EditExpenseField,
  loggedInUser: LoggedInUser | null,
): boolean => {
  if (field !== 'payoutMethod' || expense.status !== ExpenseStatus.DRAFT) {
    return true;
  }

  return Boolean(loggedInUser) && expense.createdByAccount?.legacyId === loggedInUser!.CollectiveId;
};

export default function EditExpenseDialog({
  expense,
  field,
  title,
  description,
  dialogContentClassName,
  triggerClassName,
  trigger,
  showTriggerTooltip = true,
}: {
  expense: ExpensePageExpense;
  field: EditExpenseField;
  title: string;
  description?: string;
  dialogContentClassName?: string;
  triggerClassName?: string;
  trigger?: React.ReactNode;
  /** Set to true by default because most triggers are icons. Set this to false when using a button with explicit text. */
  showTriggerTooltip?: boolean;
}) {
  const [open, setOpen] = React.useState(false);
  const intl = useIntl();
  const { LoggedInUser } = useLoggedInUser();
  const [editExpense] = useMutation<EditExpenseMutation, EditExpenseMutationVariables>(editExpenseMutation);
  const isDraftEdit = getIsDraftEdit(expense, field, LoggedInUser);

  const handleClose = () => setOpen(false);

  const onSubmit = React.useCallback(
    async (values: Partial<ExpenseUpdateInput>) => {
      try {
        const editInput = {
          ...values,
          id: expense.id,
        };
        await editExpense({
          variables: {
            expense: editInput,
            isDraftEdit,
          },
        });
        setOpen(false);
        toast({
          variant: 'success',
          message: <FormattedMessage defaultMessage="Expense edited" id="yTblGN" />,
        });
      } catch (err) {
        // track(AnalyticsEvent.EXPENSE_SUBMISSION_SUBMITTED_ERROR);
        toast({ variant: 'error', message: i18nGraphqlException(intl, err) });
      }
    },
    [editExpense, intl, expense.id, isDraftEdit],
  );

  const dialogTrigger = (
    <DialogTrigger asChild data-cy={`edit-expense-${field}-btn`}>
      {trigger || (
        <Button size="icon-xs" variant="outline" className={cn('h-7 w-7', triggerClassName)}>
          <Pen size={15} />
        </Button>
      )}
    </DialogTrigger>
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {showTriggerTooltip ? (
        <Tooltip>
          <TooltipTrigger asChild>{dialogTrigger}</TooltipTrigger>
          <TooltipContent>{title}</TooltipContent>
        </Tooltip>
      ) : (
        dialogTrigger
      )}

      <DialogContent className={dialogContentClassName}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>

        <RenderFormFields expense={expense} field={field} onSubmit={onSubmit} handleClose={handleClose} />
      </DialogContent>
    </Dialog>
  );
}
