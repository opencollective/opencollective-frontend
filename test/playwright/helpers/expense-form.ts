import { expect, type Locator, type Page } from '@playwright/test';

import { toast } from './notifications';
import { dropFiles, expectStoredUpload, imageFile } from './uploads';

type ExpenseKind = 'invoice' | 'reimbursement';

type NewPayoutMethod = {
  /** Alias shown in the payout method list and the summary. */
  name: string;
  currency: string;
  details: string;
  /** Save it to the payee profile, which also selects it. */
  save: boolean;
};

type Payee =
  /** A profile offered directly as an option: the user or an Organization they administer. */
  | { profile: { slug: string }; payoutMethod: NewPayoutMethod }
  /** Create an Organization inline and get paid through it. */
  | { legalEntity: { legalName: string; name: string; slug: string }; payoutMethod: NewPayoutMethod }
  /** Invite an existing profile, who will provide the payout details. */
  | { invitee: { slug: string } }
  /** Invite someone who has no profile yet, by name and email address. */
  | { invitee: { name: string; email: string } };

type ExpenseSubmission = {
  kind: ExpenseKind;
  /** The Collective paying the expense. */
  account: { slug: string; name: string };
  payee: Payee;
  title: string;
  /** Apply 20% VAT (the paying Account must be subject to VAT). */
  vat?: boolean;
  /** Also ask to be prompted for a copy of this expense every month, until Sep 29, 2125. */
  recurring?: boolean;
};

const INVITEE_PAYOUT_NOTICE =
  'The person you are inviting to submit this expense will be asked to provide payout method details.';

const section = (page: Page, id: string) => page.locator(`#${id}`);

/**
 * Picks a profile in a searchable picker by its exact handle. Options render in
 * a portal outside the form section, and one slug may be the prefix of another.
 */
const pickProfile = (page: Page, slug: string) =>
  page
    .getByRole('option')
    .filter({ has: page.getByText(`@${slug}`, { exact: true }) })
    // The picker nests a second element with the option role inside each option.
    .first()
    .click();

/** Adds a payout method for the selected payee in the Payout Method section. */
export async function addPayoutMethod(page: Page, payoutMethod: NewPayoutMethod) {
  const payout = section(page, 'PAYOUT_METHOD');
  // Enabled once the payee and its existing payout methods have loaded.
  const addNew = payout.getByTestId('add-new-payout-method');
  await expect(addNew).toBeEnabled();
  await addNew.click();
  await expect(addNew).toHaveAttribute('data-state', 'checked');
  await payout.getByTestId('payout-method-type-select').click();
  await page.getByTestId('select-option').filter({ hasText: 'Other' }).click();
  const currency = payout.getByTestId('currency-picker');
  const currencyOption = page
    .getByTestId('select-content')
    .getByTestId('select-option')
    .filter({ hasText: payoutMethod.currency });
  // The list has closed by itself while it was still opening, leaving no selection: open it again until one is made.
  await expect(async () => {
    if (!(await currencyOption.isVisible())) {
      await currency.click({ timeout: 2_000 });
    }
    await currencyOption.click({ timeout: 2_000 });
    await expect(currency).toContainText(payoutMethod.currency, { timeout: 2_000 });
  }).toPass();
  await payout.getByLabel('Info', { exact: true }).fill(payoutMethod.details);
  const alias = payout.locator('[id="input-newPayoutMethod.name"]');
  await alias.fill(payoutMethod.name);
  await expect(alias).toHaveValue(payoutMethod.name);
  if (payoutMethod.save) {
    await payout.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(toast(page, 'Payout method created')).toBeVisible();
    await expect(payout.getByRole('radio').filter({ hasText: payoutMethod.name })).toBeChecked();
  }
}

/** Picks invoice or reimbursement; an invoice either attaches the payee's own invoice file or asks for a generated one. */
export async function chooseExpenseType(page: Page, kind: ExpenseKind, { attachInvoice }: { attachInvoice: boolean }) {
  const type = section(page, 'TYPE_OF_EXPENSE');
  const label = kind === 'invoice' ? 'Invoice' : 'Reimbursement';
  const choice = type.getByRole('radio', { name: label });
  // A choice made while the form is still settling after the payout method has been lost: make it again until it holds.
  await expect(async () => {
    await choice.click({ timeout: 2_000 });
    await expect(choice).toBeChecked({ timeout: 2_000 });
  }).toPass();
  if (kind === 'invoice' && attachInvoice) {
    await type.getByText('Yes, I have an invoice').click();
    await type.getByText('Attach your invoice file').setInputFiles(imageFile('invoice0.jpg'));
    await expect(type.getByText('Clear')).toBeVisible();
    await expectStoredUpload(type.getByRole('link', { name: 'Uploaded file preview' }));
    await type.getByLabel('Invoice reference').fill('INV0001');
  } else if (kind === 'invoice') {
    await type.getByText('No, generate an invoice for me').click();
  }
}

/** On an open expense invitation: checks what the recipient is told and offered, and starts completing it. */
export async function continueInvitation(page: Page) {
  await expect(page.getByText('You have been invited to submit an expense')).toBeVisible();
  await expect(page.getByText('Decline invitation')).toBeVisible();
  await page.getByText('Continue submission').click();
}

/** Opens an emailed (or otherwise shared) expense invitation and starts completing it. */
export async function openInvitation(page: Page, link: string) {
  await page.goto(link);
  await continueInvitation(page);
}

/**
 * What the invitation form offers a visitor without a session: a link to sign
 * in and come back to the same invitation.
 */
export const signInFromInvitation = (page: Page) =>
  section(page, 'WHO_IS_GETTING_PAID').getByRole('link', { name: 'Sign In' });

/**
 * What the invitation page offers a visitor without a session when the invitation is addressed to an existing
 * account: a link to sign in as one of its admins and come back to the same invitation.
 */
export const signInFromInvitationBanner = (page: Page) =>
  page.getByTestId('expense-invite-welcome').getByRole('link', { name: 'Sign In' });

async function choosePayee(page: Page, payee: Payee) {
  const gettingPaid = section(page, 'WHO_IS_GETTING_PAID');
  if ('legalEntity' in payee) {
    // The section preselects the user's own profile once it has loaded the profiles they can be paid through.
    await expect(gettingPaid.getByRole('radio', { checked: true })).toBeVisible();
    // Only offered to a user who administers no other profile.
    await expect(gettingPaid.getByText('I would like to get paid through a legal entity')).toBeVisible();
    await expect(gettingPaid.getByText('An account I administer')).toHaveCount(0);
    await gettingPaid.getByText('I would like to get paid through a legal entity').click();
    await gettingPaid.getByText('Country of Incorporation').locator('..').getByRole('combobox').click();
    await page.getByPlaceholder('Search countries...').fill('United States');
    await page.getByPlaceholder('Search countries...').press('Enter');
    await gettingPaid.locator('#input-legalName').fill(payee.legalEntity.legalName);
    await gettingPaid.locator('#input-name').fill(payee.legalEntity.name);
    await gettingPaid.locator('#input-slug').fill(payee.legalEntity.slug);
    await gettingPaid.getByText('I am legally registered as an administrator').click();
    await gettingPaid.getByRole('button', { name: 'Create Organization Account' }).click();
    await expect(toast(page, 'Organization account created')).toBeVisible();
    await expect(gettingPaid.locator(`button[role="radio"][value="${payee.legalEntity.slug}"]`)).toBeChecked();
    await expect(gettingPaid.getByText('I would like to get paid through a legal entity')).toHaveCount(0);
  } else if ('profile' in payee) {
    const option = gettingPaid.locator(`button[role="radio"][value="${payee.profile.slug}"]`);
    await option.click();
    await expect(option).toBeChecked();
  } else if ('slug' in payee.invitee) {
    await gettingPaid.getByText('Invite someone').click();
    await gettingPaid.getByRole('combobox').click();
    await page.keyboard.type(payee.invitee.slug);
    await pickProfile(page, payee.invitee.slug);
  } else {
    await gettingPaid.getByText('Invite someone').click();
    await gettingPaid.getByRole('combobox').click();
    // The picker lists this button inside a disabled option, which only means the option cannot be selected.
    // Forcing the click skips the wait for the menu to stop moving, so repeat it until the contact form opens.
    const inviteByEmail = page.getByRole('button', { name: 'Invite someone to submit an expense' });
    await expect(async () => {
      if (await inviteByEmail.isVisible()) {
        await inviteByEmail.click({ force: true, timeout: 2_000 });
      }
      await expect(gettingPaid.getByLabel('Contact name')).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await gettingPaid.getByLabel('Contact name').fill(payee.invitee.name);
    await gettingPaid.getByLabel('Email address').fill(payee.invitee.email);
  }
}

/** Drops a local image onto an item's receipt zone and waits until the product has stored it. */
export async function attachReceipt(item: Locator, name: string) {
  await dropFiles(item.getByText('Drag & drop'), [imageFile(name)]);
  await expect(item.getByText('Clear')).toBeVisible();
  await expectStoredUpload(item.getByRole('link', { name: 'Uploaded file preview' }));
}

async function fillItem(
  item: Locator,
  kind: ExpenseKind,
  values: { description: string; date: string; amount: string; receipt: string },
) {
  await item.getByLabel('Item Description').fill(values.description);
  await item.getByLabel('Date').fill(values.date);
  await item.getByLabel('Amount').fill(values.amount);
  if (kind === 'reimbursement') {
    await attachReceipt(item, values.receipt);
  }
}

/** Submits the open expense form, new, duplicated or invited, and waits for the product to confirm it. */
export async function sendExpense(page: Page) {
  await page.locator('form').getByRole('button', { name: 'Submit Expense' }).click();
  await expect(page.getByText('has been submitted successfully!')).toBeVisible();
}

/**
 * Completes the new-expense form the way a submitter does and submits it:
 * two items (the second in BRL, converted to the USD reference currency),
 * genuine uploads, and a check of every figure on the summary before sending.
 * Starts on the open form and ends back on the page the form was opened from.
 */
export async function submitExpense(page: Page, submission: ExpenseSubmission) {
  const { kind, account, payee } = submission;
  const paidDirectly = !('invitee' in payee);

  const paying = section(page, 'WHO_IS_PAYING');
  await paying.getByText('Find account').click();
  await paying.getByRole('combobox').click();
  await page.keyboard.type(account.slug);
  await pickProfile(page, account.slug);

  await choosePayee(page, payee);

  if ('payoutMethod' in payee) {
    await addPayoutMethod(page, payee.payoutMethod);
  } else {
    await expect(section(page, 'PAYOUT_METHOD').getByText(INVITEE_PAYOUT_NOTICE)).toBeVisible();
  }

  await chooseExpenseType(page, kind, { attachInvoice: paidDirectly });

  const items = section(page, 'EXPENSE_ITEMS');
  const listed = items.getByRole('listitem');
  await fillItem(listed.nth(0), kind, {
    description: 'First item description',
    date: '2025-09-29',
    amount: '125',
    receipt: 'receipt0.jpg',
  });
  await items.getByText('Add item').click();
  await fillItem(listed.nth(1), kind, {
    description: 'Second item description',
    date: '2024-09-29',
    amount: '500',
    receipt: 'receipt1.jpg',
  });
  await listed.nth(1).getByText('USD').click();
  await page.getByPlaceholder('Search...').fill('BRL');
  await page.getByPlaceholder('Search...').press('Enter');
  // Two currencies are involved: the submitter picks the one the expense is expressed in.
  await items.getByTestId('reference-currency-option-USD').click();
  await items
    .getByText('Additional Attachments')
    .setInputFiles([imageFile('attachment0.jpg'), imageFile('attachment1.jpg')]);
  if (submission.vat) {
    await items.getByText('Apply Value-added tax').click();
    await items.getByLabel('VAT identifier').fill('EU000011111');
    await items.getByLabel('VAT rate').fill('20');
    await expect(items.getByText('$135.00 USD')).toBeVisible();
    await expect(items.getByText('$810.00 USD')).toBeVisible();
  }

  const details = section(page, 'ADDITIONAL_DETAILS');
  // The title defaults to the first item's description.
  await details.locator('input[value="First item description"]').fill(submission.title);
  await details.getByText('Add tag').click();
  await page.getByPlaceholder('Add tag').fill('A tag');
  await page.getByPlaceholder('Add tag').press('Enter');

  const summary = section(page, 'SUMMARY');
  await expect(summary.getByText(submission.title)).toBeVisible();
  await expect(summary.getByText('a tag', { exact: true })).toBeVisible();
  const summaryItems = summary.locator('label', { hasText: 'Items' }).locator('..');
  const firstItem = summaryItems.getByRole('listitem').filter({ hasText: 'First item description' });
  const secondItem = summaryItems.getByRole('listitem').filter({ hasText: 'Second item description' });
  await expect(firstItem).toContainText('$125.00 USD');
  // Converted at the environment's fixed exchange rate (1.1) to the reference currency.
  await expect(secondItem).toContainText('$550.00 USD');
  await expect(secondItem).toContainText('R$500.00 BRL');
  if (kind === 'reimbursement') {
    await expect(firstItem.getByRole('link')).toHaveCount(1);
    await expect(secondItem.getByRole('link')).toHaveCount(1);
  }
  await expect(summaryItems).toContainText('$675.00 USD');
  if (submission.vat) {
    await expect(summaryItems).toContainText('$135.00 USD');
    await expect(summaryItems).toContainText('$810.00 USD');
  }
  if (kind === 'invoice') {
    const invoice = summary.locator('label', { hasText: 'Invoice' }).locator('..');
    if (paidDirectly) {
      await expect(invoice).toContainText('INV0001');
      await expect(invoice.getByRole('link')).toHaveCount(1);
    } else {
      await expect(invoice).toContainText('Invoice will be generated once you submit the expense');
    }
  }
  await expect(summary.getByText('Requesting money from').locator('..')).toContainText(account.name);
  if ('profile' in payee) {
    await expect(summary.getByText('Recipient').locator('..')).toContainText(payee.profile.slug);
  } else if ('legalEntity' in payee) {
    await expect(summary.getByText('Recipient').locator('..')).toContainText(payee.legalEntity.name);
  }
  await expect(summary.getByText('Payout Method', { exact: true }).first().locator('..')).toContainText(
    'payoutMethod' in payee ? payee.payoutMethod.name : INVITEE_PAYOUT_NOTICE,
  );

  if (submission.recurring) {
    const recurrence = summary.getByText('Expense Recurrence').locator('..');
    await recurrence.getByText('Edit recurrence frequency').click();
    await recurrence.getByTestId('expense-frequency').click();
    await page.getByTestId('expense-frequency-option').filter({ hasText: 'Monthly' }).click();
    await recurrence.locator('#expenseRecurrenceEndAt').fill('2125-09-29');
    await expect(recurrence).toContainText(
      'Once submitted, you will also be prompted to review and submit a copy of this expense every month. The prompts will stop on Sep 29, 2125',
    );
  }

  await sendExpense(page);
  await page.getByRole('button', { name: 'View all expenses' }).click();
}
