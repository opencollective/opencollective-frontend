import React from 'react';
import type { FetchResult } from '@apollo/client';
import type { FieldProps, FormikContextType } from 'formik';
import { Field, FormikProvider, useFormikContext } from 'formik';
import { isEmpty, pick } from 'lodash-es';
import { X } from 'lucide-react';
import { useRouter } from 'next/router';
import { FormattedMessage, useIntl } from 'react-intl';

import { getFirstIncompleteStep, getGrantStepFields, GRANT_FLOW_STEPS } from '../submit-expense/lib/form-steps';
import { CollectiveType } from '@/lib/constants/collectives';
import { i18nGraphqlException } from '@/lib/errors';
import type {
  CreateExpenseFromDashboardMutation,
  EditExpenseFromDashboardMutation,
} from '@/lib/graphql/types/v2/graphql';
import { ExpenseStatus, ExpenseType } from '@/lib/graphql/types/v2/graphql';
import useLoggedInUser from '@/lib/hooks/useLoggedInUser';
import { objectKeys } from '@/lib/utils';

import NotFound from '../NotFound';
import { AdditionalAttachments, ExpenseItemsForm } from '../submit-expense/form/ExpenseItemsSection';
import { FormSectionContainer } from '../submit-expense/form/FormSectionContainer';
import { PayoutMethodFormContent } from '../submit-expense/form/PayoutMethodSection';
import { SummarySectionContent } from '../submit-expense/form/SummarySection';
import { WhoIsGettingPaidForm } from '../submit-expense/form/WhoIsGettingPaidSection';
import { SubmittedExpense } from '../submit-expense/SubmittedExpense';
import type { ExpenseForm, ExpenseFormValues } from '../submit-expense/useExpenseForm';
import {
  InviteeAccountType,
  RecurrenceFrequencyOption,
  useExpenseForm,
  YesNoOption,
} from '../submit-expense/useExpenseForm';
import { Button } from '../ui/Button';
import { Dialog, DialogContent, DialogFooter } from '../ui/Dialog';
import { Input } from '../ui/Input';
import { Label } from '../ui/Label';
import { useToast } from '../ui/useToast';

import { GrantProviderSection } from './sections/GrantProviderSection';
import { InstructionSection } from './sections/InstructionsSection';
import { InvitationNoteSection } from './sections/InvitationNoteSection';
import SubmitGrantFlowSteps, { Step, useExpenseFormSteps } from './SubmitGrantFlowSteps';

type SubmitGrantFlowProps = {
  /** When `id` is given with an `expenseId`, the flow only continues an expense of this account */
  account: { id?: string; slug: string; name?: string | null };
  expenseId?: number | null;
  draftKey?: string;
  handleOnClose: () => void;
  onGrantSubmitted?: (grantId: number) => void;
  duplicateGrant?: boolean;
};

export default function SubmitGrantFlow(props: SubmitGrantFlowProps) {
  return (
    <SubmitGrantDialog
      expenseId={props.expenseId}
      draftKey={props.draftKey}
      account={props.account}
      handleOnClose={props.handleOnClose}
      onGrantSubmitted={props.onGrantSubmitted}
      duplicateGrant={props.duplicateGrant}
    />
  );
}

export function SubmitGrantFlowModal(
  props: Omit<SubmitGrantFlowProps, 'handleOnClose'> & { open: boolean; setOpen: (open: boolean) => void },
) {
  const { open, setOpen, ...rest } = props;

  if (!open) {
    return null;
  }

  return <SubmitGrantFlow {...rest} handleOnClose={() => setOpen(false)} />;
}

type SubmitGrantDialogProps = {
  handleOnClose: () => void;
  loading?: boolean;
  expenseId?: number | null;
  draftKey?: string;
  account: { id?: string; slug: string; name?: string | null };
  duplicateGrant?: boolean;
  onGrantSubmitted?: (grantId: number) => void;
};

function SubmitGrantDialog(props: SubmitGrantDialogProps) {
  const router = useRouter();
  const { LoggedInUser } = useLoggedInUser();
  const [submittedGrantId, setSubmittedGrantId] = React.useState<number | null>(null);
  const [isExpenseNotFound, setIsExpenseNotFound] = React.useState(false);

  const onViewAllGrantRequestsClick = React.useCallback(() => {
    if (LoggedInUser) {
      router.replace(`/dashboard/${LoggedInUser.collective.slug}/submitted-grants`);
    } else {
      router.replace(`${props.account.slug}/expenses?type=GRANT`);
    }
  }, [LoggedInUser, props.account.slug, router]);

  const { onGrantSubmitted: onGrantSubmittedCallback } = props;
  const onGrantSubmitted = React.useCallback(
    (grantId: number) => {
      setSubmittedGrantId(grantId);
      onGrantSubmittedCallback?.(grantId);
    },
    [onGrantSubmittedCallback],
  );

  return (
    <Dialog
      defaultOpen
      onOpenChange={open => {
        if (!open) {
          props.handleOnClose?.();
        }
      }}
    >
      <DialogContent
        hideCloseButton
        overlayClassName="p-0 sm:p-0"
        className={'overflow-hidden rounded-none p-0 sm:max-w-screen sm:min-w-screen sm:rounded-none sm:p-0'}
        onEscapeKeyDown={e => {
          e.preventDefault();
          // `open` here is the global `window.open`, so this check was always true: close unconditionally
          props.handleOnClose?.();
        }}
      >
        <div className="flex h-dvh max-w-screen min-w-screen flex-col overflow-hidden sm:bg-[#F8FAFC]">
          <header className="flex min-w-screen items-center justify-between border-b border-slate-100 px-4 py-3 sm:px-10">
            <span className="text-xl leading-7 font-bold text-slate-800">
              {!submittedGrantId && !isExpenseNotFound && (
                <FormattedMessage
                  defaultMessage="Grant request to {accountName}"
                  id="8XxCaD"
                  values={{
                    accountName: props.account.name,
                  }}
                />
              )}
              {submittedGrantId && (
                <span className="text-xl leading-7 font-bold text-slate-800">
                  <FormattedMessage
                    defaultMessage="Grant request #{submittedGrantId} has been submitted successfully!"
                    id="wpp2sr"
                    values={{ submittedGrantId }}
                  />
                </span>
              )}
            </span>
            <Button
              disabled={props.loading}
              loading={props.loading}
              onClick={props.handleOnClose}
              variant="ghost"
              className="hidden cursor-pointer items-center gap-2 px-4 py-3 text-base leading-5 font-medium text-slate-800 sm:visible sm:flex"
              asChild
            >
              <span>
                <FormattedMessage id="Close" defaultMessage="Close" />
                <X />
              </span>
            </Button>

            <Button
              loading={props.loading}
              disabled={props.loading}
              onClick={props.handleOnClose}
              variant="ghost"
              className="cursor-pointer sm:hidden"
            >
              <X />
            </Button>
          </header>
          <main className="flex w-full grow overflow-hidden">
            {!submittedGrantId && (
              <SubmitGrantDialogContent
                draftKey={props.draftKey}
                expenseId={props.expenseId}
                accountSlug={props.account.slug}
                accountId={props.account.id}
                onExpenseNotFound={setIsExpenseNotFound}
                duplicateGrant={props.duplicateGrant}
                onGrantSubmitted={onGrantSubmitted}
              />
            )}
            {submittedGrantId && (
              <div className="flex w-full grow justify-center overflow-y-scroll">
                <div className="flex w-full max-w-(--breakpoint-xl) flex-col justify-center pt-4 sm:flex sm:flex-row sm:gap-11 sm:px-8 sm:pt-8 lg:pt-24">
                  <SubmittedExpense expenseId={submittedGrantId} />
                </div>
              </div>
            )}
          </main>
          {submittedGrantId && (
            <DialogFooter className="z-30 flex justify-center border-t bg-[#BBE0FF] p-4 text-sm leading-5 text-[#184090] sm:justify-center sm:px-0">
              <FormattedMessage
                defaultMessage="To view your requests: <link>View All Grants</link>"
                id="aomx++"
                values={{
                  link: content => {
                    return (
                      <Button
                        className="ml-1 h-5 px-0 leading-5"
                        size="xs"
                        variant="link"
                        onClick={onViewAllGrantRequestsClick}
                      >
                        {content}
                      </Button>
                    );
                  },
                }}
              />
            </DialogFooter>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

type SubmitGrantDialogContentProps = {
  accountSlug: string;
  accountId?: string;
  onExpenseNotFound: (notFound: boolean) => void;
  expenseId?: number | null;
  draftKey?: string;
  duplicateGrant?: boolean;
  onGrantSubmitted: (expenseId: number) => void;
};

function SubmitGrantDialogContent(props: SubmitGrantDialogContentProps) {
  const { toast } = useToast();
  const [nextClickCount, setNextClickCount] = React.useState(0); // This form has not been designed to use `formik.submitCount`, so we keep track of submissions in a different variables to surfacee validation issues.
  const intl = useIntl();

  const startOptions = React.useRef<ExpenseForm['startOptions']>({
    expenseId: props.expenseId,
    draftKey: props.draftKey,
    duplicateExpense: props.duplicateGrant,
  });

  const onError = React.useCallback(
    (err: unknown) => {
      toast({ variant: 'error', message: i18nGraphqlException(intl, err) });
    },
    [intl, toast],
  );

  const onSuccess = React.useCallback(
    (result: FetchResult<CreateExpenseFromDashboardMutation> | FetchResult<EditExpenseFromDashboardMutation>) => {
      toast({
        variant: 'success',
        title: <FormattedMessage defaultMessage="Grant Request submitted" id="m/bWLw" />,
      });

      props.onGrantSubmitted(result.data!.expense.legacyId);
    },
    [props, toast],
  );

  const expenseForm = useExpenseForm({
    initialValues: {
      accountSlug: props.accountSlug,
      title: '',
      expenseTypeOption: ExpenseType.GRANT,
      inviteeAccountType: InviteeAccountType.INDIVIDUAL,
      expenseItems: [
        {
          key: 'initial', // "key" is only used for enabling FlipMove animations
          amount: {
            valueInCents: 0,
          },
          description: '',
        },
      ],
      additionalAttachments: [],
      recurrenceFrequency: RecurrenceFrequencyOption.NONE,
      hasInvoiceOption: YesNoOption.NO,
      inviteeNewIndividual: {},
      inviteeNewOrganization: {
        organization: {},
      },
      newPayoutMethod: {
        data: {},
      },
    },
    startOptions: startOptions.current,
    onSuccess,
    onError,
  });

  const steps = useExpenseFormSteps<Step>(
    [
      {
        name: Step.INFORMATION,
        title: <FormattedMessage defaultMessage="Information" id="E80WrK" />,
        nextButtonMessage: <FormattedMessage defaultMessage="Proceed" id="VNX4fn" />,
        items: [
          {
            name: Step.GRANT_PROVIDER,
            hidden: true,
            formValues: getGrantStepFields(Step.GRANT_PROVIDER),
          },
          {
            name: Step.INSTRUCTIONS,
            hidden: true,
            formValues: getGrantStepFields(Step.INSTRUCTIONS),
          },
          {
            name: Step.INVITATION_NOTE,
            hidden: true,
          },
        ],
      },
      {
        name: Step.APPLICATION_FORM,
        title: <FormattedMessage defaultMessage="Application Form" id="TeGcrX" />,
        previousButtonMessage: <FormattedMessage defaultMessage="Back" id="Back" />,
        nextButtonMessage: <FormattedMessage defaultMessage="Proceed to Summary" id="tqKBWl" />,
        items: [
          {
            name: Step.WHO_WILL_RECEIVE_FUNDS,
            title: <FormattedMessage defaultMessage="Who will receive the funds?" id="CAYwc2" />,
            formValues: getGrantStepFields(Step.WHO_WILL_RECEIVE_FUNDS),
          },
          {
            name: Step.PAYOUT_METHOD,
            title: <FormattedMessage defaultMessage="Payout Method" id="PayoutMethod" />,
            formValues: getGrantStepFields(Step.PAYOUT_METHOD),
          },
          {
            name: Step.DESCRIPTION,
            title: <FormattedMessage defaultMessage="Description" id="Fields.description" />,
            formValues: getGrantStepFields(Step.DESCRIPTION),
          },
        ],
      },
      {
        name: Step.SUMMARY,
        previousButtonMessage: <FormattedMessage defaultMessage="Edit Grant Request" id="rt0pRL" />,
        nextButtonMessage: <FormattedMessage defaultMessage="Submit Grant Request" id="eUf/fj" />,
        title: <FormattedMessage defaultMessage="Summary" id="Summary" />,
      },
    ],
    expenseForm,
    Step.INFORMATION,
  );

  // The loaded expense must belong to the account of the page: an expense of another account is reported as not found
  const loadedExpenseAccountId = expenseForm.options.expense?.account?.id;
  const isExpenseNotFound = Boolean(
    props.expenseId && props.accountId && loadedExpenseAccountId && loadedExpenseAccountId !== props.accountId,
  );
  const { onExpenseNotFound } = props;
  React.useEffect(() => {
    onExpenseNotFound(isExpenseNotFound);
  }, [isExpenseNotFound, onExpenseNotFound]);

  const { setActiveStep } = steps;
  // The active step is always one of the headers
  const activeHeader = steps.activeHeader!;
  const onVisibleSectionChange = React.useCallback((v: string) => setActiveStep(v as Step), [setActiveStep]);

  const { setFieldTouched, validateForm, handleSubmit } = expenseForm;

  const onBackStepClick = React.useCallback(() => {
    if (steps.activeHeaderName === Step.SUMMARY) {
      setActiveStep(Step.APPLICATION_FORM);
      return;
    }

    if (steps.activeHeaderName === Step.APPLICATION_FORM) {
      setActiveStep(Step.INFORMATION);
      return;
    }
  }, [steps.activeHeaderName, setActiveStep]);

  const onNextStepClick = React.useCallback(async () => {
    const errors = await validateForm();
    const stepErrors = pick(errors, activeHeader.formValues ?? []);
    if (!isEmpty(stepErrors)) {
      // `objectKeys` (lib/utils) returns nested leaf paths such as `expenseItems.0.description`, so this marks each
      // nested field with an error as touched, not only the top-level keys.
      objectKeys(stepErrors).forEach(k => setFieldTouched(k, true));
      setNextClickCount(nextClickCount + 1);
      return;
    }

    if (steps.activeHeaderName === Step.INFORMATION) {
      setActiveStep(Step.WHO_WILL_RECEIVE_FUNDS);
      return;
    }

    if (steps.activeHeaderName === Step.APPLICATION_FORM) {
      setActiveStep(Step.SUMMARY);
      return;
    }

    handleSubmit();
  }, [
    validateForm,
    activeHeader.formValues,
    steps.activeHeaderName,
    nextClickCount,
    handleSubmit,
    setFieldTouched,
    setActiveStep,
  ]);

  // Scroll to first step with error
  const firstIncompleteSection = getFirstIncompleteStep(GRANT_FLOW_STEPS, expenseForm)?.id;
  React.useEffect(() => {
    if (firstIncompleteSection && nextClickCount) {
      document.querySelector(`#${firstIncompleteSection}`)?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [firstIncompleteSection, nextClickCount]);

  if (isExpenseNotFound) {
    return (
      <div className="flex w-full grow justify-center overflow-y-scroll pt-10">
        <NotFound showAltLinks={false} />
      </div>
    );
  }

  return (
    <FormikProvider value={expenseForm as FormikContextType<ExpenseFormValues>}>
      <div className="relative flex w-full grow flex-row justify-center overflow-y-scroll pt-10 sm:gap-11 sm:pl-8">
        <div className="hidden w-64 min-w-44 sm:block">
          <SubmitGrantFlowSteps steps={steps.steps} />
        </div>
        <form className="flex w-full flex-col sm:max-w-3xl" onSubmit={e => e.preventDefault()}>
          <div className="grow basis-1 sm:px-0">
            <div className="px-4 pb-4">
              <FormContainer activeHeader={steps.activeHeaderName!} onVisibleSectionChange={onVisibleSectionChange} />
            </div>
            <div className="sticky bottom-0 z-20 sm:bg-[#F8FAFC]">
              <div className="flex justify-between px-4 py-4">
                {activeHeader.previousButtonMessage ? (
                  <Button variant="outline" onClick={onBackStepClick} disabled={expenseForm.isSubmitting}>
                    {activeHeader.previousButtonMessage}
                  </Button>
                ) : (
                  <div />
                )}
                {activeHeader.nextButtonMessage && (
                  <Button
                    onClick={onNextStepClick}
                    disabled={expenseForm.initialLoading || expenseForm.isLoadingOptions}
                    loading={expenseForm.isSubmitting}
                  >
                    {activeHeader.nextButtonMessage}
                  </Button>
                )}
              </div>
            </div>
          </div>
        </form>
      </div>
    </FormikProvider>
  );
}

type FormContainerProps = {
  onVisibleSectionChange: (id: string) => void;
  activeHeader: Step;
};

function FormContainer(props: FormContainerProps) {
  const form = useFormikContext() as ExpenseForm;
  const intl = useIntl();

  const { onVisibleSectionChange } = props;
  const onInViewChange = React.useCallback(
    (visible: boolean, entry: IntersectionObserverEntry) => {
      if (visible) {
        onVisibleSectionChange(entry.target.id);
      }
    },
    [onVisibleSectionChange],
  );

  return (
    <div className="flex flex-col gap-8">
      {props.activeHeader === Step.INFORMATION && (
        <React.Fragment>
          <FormSectionContainer
            id={Step.GRANT_PROVIDER}
            inViewChange={onInViewChange}
            title={<FormattedMessage defaultMessage="Grant Provider" id="KfOix2" />}
          >
            <GrantProviderSection {...GrantProviderSection.getFormProps(form)} />
          </FormSectionContainer>

          {((form.options.host?.slug !== form.options.account?.slug &&
            form.options.host?.policies?.EXPENSE_POLICIES?.grantPolicy) ||
            form.options.account?.policies?.EXPENSE_POLICIES?.grantPolicy) && (
            <FormSectionContainer
              id={Step.INSTRUCTIONS}
              inViewChange={onInViewChange}
              title={<FormattedMessage defaultMessage="Instructions" id="sV2v5L" />}
            >
              <InstructionSection {...InstructionSection.getFormProps(form)} />
            </FormSectionContainer>
          )}

          {form.options.expense?.status === ExpenseStatus.DRAFT &&
            !isEmpty(form.options.expense?.draft?.recipientNote) && (
              <FormSectionContainer
                id={Step.INVITATION_NOTE}
                inViewChange={onInViewChange}
                title={<FormattedMessage defaultMessage="Invitation Note" id="aqqLMi" />}
              >
                <InvitationNoteSection form={form} />
              </FormSectionContainer>
            )}
        </React.Fragment>
      )}
      {props.activeHeader === Step.APPLICATION_FORM && (
        <React.Fragment>
          <FormSectionContainer
            id={Step.WHO_WILL_RECEIVE_FUNDS}
            inViewChange={onInViewChange}
            title={<FormattedMessage defaultMessage="Who will receive the funds?" id="CAYwc2" />}
            subtitle={
              <FormattedMessage
                defaultMessage="Select the profile of the recipient who will receive the fund"
                id="VYoQSx"
              />
            }
          >
            <WhoIsGettingPaidForm {...WhoIsGettingPaidForm.getFormProps(form)} />
          </FormSectionContainer>

          <FormSectionContainer
            id={Step.PAYOUT_METHOD}
            inViewChange={onInViewChange}
            title={<FormattedMessage defaultMessage="Select a payout method" id="Ri4REE" />}
            subtitle={
              form.options.payee?.type === CollectiveType.VENDOR || !form.options.isAdminOfPayee ? (
                <FormattedMessage defaultMessage="Where the money will be sent to" id="IQIlkE" />
              ) : (
                <FormattedMessage defaultMessage="Where do you want to receive the money" id="CNCPij" />
              )
            }
          >
            <PayoutMethodFormContent {...PayoutMethodFormContent.getFormProps(form)} />
          </FormSectionContainer>

          <FormSectionContainer
            id={Step.DESCRIPTION}
            inViewChange={onInViewChange}
            title={<FormattedMessage defaultMessage="Application Content" id="hBBIor" />}
            subtitle={<FormattedMessage defaultMessage="Add the details and information required" id="U7azjR" />}
          >
            <div className="mb-4">
              <Label htmlFor="grant-title" className="text-base font-medium">
                <FormattedMessage defaultMessage="Grant title" id="Grant.Title" />
              </Label>
              <Field name="title">
                {({ field }: FieldProps) => (
                  <Input
                    {...field}
                    id="grant-title"
                    className="mt-2"
                    maxLength={255}
                    placeholder={intl.formatMessage({
                      defaultMessage: 'e.g., Research, software development, etc.',
                      id: 'ExpenseForm.GrantSubjectPlaceholder',
                    })}
                    value={field.value ?? ''}
                    onChange={e => field.onChange(e)}
                    onBlur={field.onBlur}
                  />
                )}
              </Field>
            </div>
            <ExpenseItemsForm {...ExpenseItemsForm.getFormProps(form)} />

            <div className="my-4 border-t border-gray-200" />
            <AdditionalAttachments {...AdditionalAttachments.getFormProps(form)} />
          </FormSectionContainer>
        </React.Fragment>
      )}
      {props.activeHeader === Step.SUMMARY && (
        <React.Fragment>
          <FormSectionContainer
            id={Step.SUMMARY}
            inViewChange={onInViewChange}
            title={<FormattedMessage defaultMessage="Review grant request" id="QQ0CHl" />}
          >
            <SummarySectionContent form={form} />
          </FormSectionContainer>
        </React.Fragment>
      )}
    </div>
  );
}
