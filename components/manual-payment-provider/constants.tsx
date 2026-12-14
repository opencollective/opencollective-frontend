import type { LucideIcon } from 'lucide-react';
import {
  BadgeDollarSign,
  BadgeEuro,
  BadgeJapaneseYen,
  BadgePoundSterling,
  Banknote,
  Bitcoin,
  Coins,
  CreditCard,
  DollarSign,
  HandCoins,
  Landmark,
  Nfc,
  PiggyBank,
  QrCode,
  Receipt,
  ShoppingCart,
  Smartphone,
  Store,
  Wallet,
  WalletCards,
} from 'lucide-react';
import type React from 'react';
import { FormattedMessage } from 'react-intl';

export const CUSTOM_PAYMEMENT_ICON_MAP: Record<string, LucideIcon> = {
  // 1st row
  BadgeDollarSign,
  BadgeEuro,
  BadgePoundSterling,
  BadgeJapaneseYen,
  // 2nd row
  DollarSign,
  Receipt,
  Nfc,
  Bitcoin,
  // 3rd row
  WalletCards,
  CreditCard,
  QrCode,
  Landmark,
  // 4th row
  Wallet,
  HandCoins,
  Banknote,
  Coins,
  // 5th row
  Store,
  ShoppingCart,
  PiggyBank,
  Smartphone,
};

export type TEMPLATE_VARIABLES =
  | 'amount'
  | 'collective'
  | 'reference'
  | 'account'
  | 'contributionId'
  // @deprecated
  | 'OrderId';

/** Default payment reference template when none is configured. */
export const DEFAULT_REFERENCE_TEMPLATE = '{contributionId}';

/** Must match the API limit (EPC QR code remittance field) */
export const REFERENCE_TEMPLATE_MAX_LENGTH = 140;

/** Max length of the unstructured remittance information in an EPC QR code */
export const EPC_REFERENCE_MAX_LENGTH = 140;

type TemplateVariableInfo = { variable: TEMPLATE_VARIABLES; description: React.ReactNode };

/** Variables usable in both the payment reference template and the instructions */
const REFERENCE_TEMPLATE_VARIABLES: TemplateVariableInfo[] = [
  {
    variable: 'contributionId',
    description: (
      <FormattedMessage
        id="CustomPaymentMethod.referenceTemplate.contributionId"
        defaultMessage="Unique numeric ID of the contribution."
      />
    ),
  },
  {
    variable: 'amount',
    description: (
      <FormattedMessage id="bankaccount.instructions.amount" defaultMessage="Total amount the payer should transfer." />
    ),
  },
  {
    variable: 'collective',
    description: (
      <FormattedMessage
        id="CustomPaymentMethod.Variables.collectiveSlug"
        defaultMessage="Slug (short URL name) of the Collective receiving the funds, in both the instructions and the payment reference. If you only have one Collective, you might not need to include this."
      />
    ),
  },
];

/** Variables for the edit dialogs of non-bank-transfer methods (payment reference template and instructions) */
export const EDIT_DIALOG_UNIFIED_VARIABLES_OTHER: TemplateVariableInfo[] = [
  {
    variable: 'reference',
    description: (
      <FormattedMessage
        id="CustomPaymentMethod.Variables.referenceUnified"
        defaultMessage="For instructions only: the resolved payment reference (from your payment reference template below). Do not use in the payment reference field."
      />
    ),
  },
  ...REFERENCE_TEMPLATE_VARIABLES,
];

/** Same as above, including {account} for bank transfer dialogs. */
export const EDIT_DIALOG_UNIFIED_VARIABLES_BANK: TemplateVariableInfo[] = [
  ...EDIT_DIALOG_UNIFIED_VARIABLES_OTHER,
  {
    variable: 'account',
    description: (
      <FormattedMessage
        defaultMessage="For instructions only: formatted bank account details based on the above account."
        id="CustomPaymentMethod.Variables.accountInstructionsOnly"
      />
    ),
  },
];
