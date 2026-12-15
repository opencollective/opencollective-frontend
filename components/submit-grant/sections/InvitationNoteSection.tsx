import React from 'react';

import { ExpenseInviteRecipientNote } from '@/components/expenses/ExpenseInviteWelcome';
import type { ExpenseForm } from '@/components/submit-expense/useExpenseForm';

export function InvitationNoteSection(props: { form: ExpenseForm }) {
  // Only rendered for a draft expense (see SubmitGrantFlow). The component types `createdByAccount` as never null, the generated type allows it
  return (
    <ExpenseInviteRecipientNote
      expense={props.form.options.expense! as React.ComponentProps<typeof ExpenseInviteRecipientNote>['expense']}
    />
  );
}
