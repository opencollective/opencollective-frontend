import { expect, scenarioTest } from '../../fixtures';
import { isolationProbe } from '../../helpers/attempt';
import {
  addPayoutMethod,
  chooseExpenseType,
  continueInvitation,
  sendExpense,
  signInFromInvitationBanner,
  submitExpense,
} from '../../helpers/expense-form';
import { emailedSignInLink, expenseInvitationLink } from '../../helpers/mail';

const test = scenarioTest('expense-submission', { inputs: { inviteeOrganization: true }, actor: 'submitter' });

for (const kind of ['invoice', 'reimbursement'] as const) {
  test(`logged-out admin of an invited Organization signs in from its emailed ${kind} invitation and submits the expense`, async ({
    page,
    scenario,
    mail,
    openBrowserAs,
  }, testInfo) => {
    const { inviteeAdmin } = scenario.actors;
    const { collective, inviteeOrganization } = scenario.accounts;
    await page.goto(scenario.urls.submittedExpenses);
    await page.getByRole('button', { name: 'New expense' }).click();
    await submitExpense(page, {
      kind,
      account: collective,
      payee: { invitee: inviteeOrganization },
      title: `${kind} invitation for ${inviteeOrganization.slug}`,
    });

    const invitation = await expenseInvitationLink(mail, { to: inviteeAdmin.email, account: collective });
    // The invitation is readable without a session; completing it for an Organization requires one, so the
    // page asks to sign in as one of its admins instead of opening a form that could not be submitted.
    const visitor = await openBrowserAs(null);
    await visitor.goto(invitation);
    await expect(visitor.getByText('You have been invited to submit an expense')).toBeVisible();
    await expect(visitor.getByTestId('expense-invite-welcome').getByRole('alert')).toContainText(
      `Please sign in as an admin of ${inviteeOrganization.name} to continue.`,
    );
    await expect(visitor.getByRole('button', { name: 'Continue submission' })).toHaveCount(0);
    const signIn = `/signin?next=${encodeURIComponent(invitation)}`;
    await expect(signInFromInvitationBanner(visitor)).toHaveAttribute('href', signIn);
    await signInFromInvitationBanner(visitor).click();
    await expect(visitor).toHaveURL(signIn);

    // The admin asks to sign in with their address. The product emails them a link back to the invitation;
    // outside production it also sends test addresses straight there, so the browser does not wait for the mail.
    await visitor.getByTestId('signIn-form').getByLabel('Your email address').fill(inviteeAdmin.email);
    await visitor.getByTestId('signin-btn').click();
    await expect(visitor).toHaveURL(invitation);
    const emailedLink = new URL(await emailedSignInLink(mail, { to: inviteeAdmin.email }), 'http://site');
    expect(emailedLink.searchParams.get('next')).toBe(invitation);
    isolationProbe(
      testInfo,
      'leave a signed-in admin with an unanswered invitation behind and retry with new parties.',
    );

    // Back on the invitation, now signed in, the admin completes it for the Organization.
    await continueInvitation(visitor);
    await addPayoutMethod(visitor, {
      name: `Payout ${inviteeOrganization.slug}`,
      currency: 'USD',
      details: 'New payout method',
      save: true,
    });
    await chooseExpenseType(visitor, kind, { attachInvoice: true });
    await sendExpense(visitor);

    // The inviter finds their draft turned into the Organization's submitted expense.
    await page.goto(invitation.split('?')[0]);
    await expect(page.getByTestId('expense-status-msg')).toHaveText('Pending');
    await expect(page.getByTestId('expense-summary-payee')).toContainText(inviteeOrganization.name);
  });
}
