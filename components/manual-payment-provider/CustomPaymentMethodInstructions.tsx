import React from 'react';
import type { TransformCallback } from 'interweave';
import { Markup } from 'interweave';
import { escape, truncate } from 'lodash-es';
import { CircleHelp, Smartphone } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import type { IntlShape } from 'react-intl';
import { FormattedMessage, useIntl } from 'react-intl';

import { centsAmountToFloat, formatCurrency } from '@/lib/currency-utils';
import type { Amount } from '@/lib/graphql/types/v2/graphql';
import { Currency } from '@/lib/graphql/types/v2/graphql';
import { cn } from '@/lib/utils';

import type { TEMPLATE_VARIABLES } from './constants';
import { DEFAULT_REFERENCE_TEMPLATE, EPC_REFERENCE_MAX_LENGTH } from './constants';
import { formatAccountDetails } from './utils';

const EPC_QR_WIKI = 'https://wikipedia.org/wiki/EPC_QR_code';

type InstructionValues = {
  amount: Amount;
  collectiveSlug: string;
  /** Name of the collective, used for `{collective}` in instructions (the slug is used in payment references) */
  collectiveName?: string;
  OrderId: number;
  accountDetails?: Record<string, unknown>;
};

type CustomPaymentMethodInstructionsProps = {
  /** HTML instructions template with variables like {account}, {amount}, etc. */
  instructions: string;
  values: InstructionValues;
  /**
   * Plain-text template for the payment reference (`{reference}` in instructions).
   * Defaults to `{contributionId}`. Do not use `{reference}` inside this template.
   */
  referenceTemplate?: string;
  /**
   * The payment reference stored on the contribution by the API when it was created. Takes precedence over
   * `referenceTemplate`, so that the reference matches the one sent by email and shown to the host.
   */
  paymentReference?: string | null;
  /** Additional className for styling */
  className?: string;
};

const transform: TransformCallback = node => {
  if (node.tagName.toLowerCase() === 'ul') {
    node.classList.add('list-disc');
  } else if (node.tagName.toLowerCase() === 'ol') {
    node.classList.add('list-decimal');
  } else if (node.tagName.toLowerCase() === 'li') {
    node.classList.add('list-item', 'list-inside');
  }

  return undefined;
};

type SegmentMode = 'instructionHtml' | 'referencePlain';

/** Renders template segments; `{account}` is only available in instructions, where it is rendered as HTML. */
const renderTemplateSegment = (
  key: string,
  values: InstructionValues,
  intl: IntlShape,
  mode: SegmentMode,
): string | undefined => {
  switch (key as TEMPLATE_VARIABLES) {
    case 'amount':
      // The API always returns a currency for an amount
      return formatCurrency(values.amount.valueInCents, values.amount.currency as Currency | undefined, {
        locale: intl.locale,
        currencyDisplay: 'symbol',
      });
    case 'collective':
      // Instructions show the collective name; payment references keep the bank-safe slug
      return mode === 'instructionHtml'
        ? escape(values.collectiveName || values.collectiveSlug)
        : values.collectiveSlug;
    case 'OrderId':
    case 'contributionId':
      return values.OrderId.toString();
    case 'account':
      // Multi-line account details are not supported in the payment reference (they would break the EPC QR code)
      return mode === 'instructionHtml' ? formatAccountDetails(values.accountDetails, { asSafeHTML: true }) : undefined;
    default:
      return undefined;
  }
};

/**
 * Resolves the payment reference string from the host-configured template.
 */
export const resolvePaymentReferenceFromTemplate = (
  referenceTemplate: string | undefined,
  values: InstructionValues,
  intl: IntlShape,
): string => {
  const effective = referenceTemplate?.trim() ? referenceTemplate.trim() : DEFAULT_REFERENCE_TEMPLATE;
  return effective.replace(/{([^\s{}][\s\S]*?)}/g, (match, key: string) => {
    if (key === 'reference') {
      return match;
    }
    const segment = renderTemplateSegment(key, values, intl, 'referencePlain');
    return segment !== undefined ? segment : match;
  });
};

/**
 * Replaces variables in HTML instructions with formatted values.
 * Escapes HTML in variable values to prevent XSS and ensure they're displayed as text.
 */
const replaceVariablesInHTML = (
  instructions: string,
  values: InstructionValues,
  intl: IntlShape,
  resolvedReference: string,
): string => {
  if (!instructions) {
    return '';
  }

  return instructions.replace(/{([^\s{}][\s\S]*?)}/g, (match, key) => {
    if (key === 'reference') {
      return escape(resolvedReference);
    }
    const segment = renderTemplateSegment(key, values, intl, 'instructionHtml');
    if (segment !== undefined) {
      return segment;
    }
    return match;
  });
};

/**
 * Creates an EPC QR-Code. Returns `{ error: 'REFERENCE_TOO_LONG' }` when the reference does not fit in the
 * EPC remittance field: truncating it would make the QR code carry a different reference than the instructions.
 */
const formatQrCode = (
  bankAccountData: Record<string, unknown> | undefined,
  amount: Amount,
  reference: string,
): { data: string } | { error: 'REFERENCE_TOO_LONG' } | undefined => {
  // The account details are the bank account data generated by the Wise form
  const bankAccount = bankAccountData as
    { accountHolderName?: string; details?: { IBAN?: string; BIC?: string } } | undefined;
  // Amounts from the API always have a value
  const valueInCents = amount.valueInCents as number;
  if (!bankAccount?.details?.IBAN || !bankAccount.details.BIC || amount.currency !== Currency.EUR || valueInCents < 1) {
    return;
  }

  if (reference.length > EPC_REFERENCE_MAX_LENGTH) {
    return { error: 'REFERENCE_TOO_LONG' };
  }

  // See https://en.wikipedia.org/wiki/EPC_QR_code / https://www.europeanpaymentscouncil.eu/document-library/guidance-documents/standardisation-qr-codes-mscts for format specification
  const data = [
    'BCD', // Service Tag - Bank Customer Data
    '002', // Version
    '1', // Character Set
    'SCT', // Identification Code - SEPA Credit Transfer
    bankAccount.details.BIC, // BIC of the Beneficiary Bank
    truncate(bankAccount.accountHolderName, { length: 70 }), // Name of the Beneficiary
    bankAccount.details.IBAN, // Account number of the Beneficiary
    `EUR${(centsAmountToFloat(valueInCents) ?? 0).toFixed(2)}`, // Amount of the Credit Transfer in Euro
    '', // Reason (4 chars max)
    '', // Remittance Information (structured)
    reference, // Remittance Information (unstructured)
    '', // Beneficiary to originator information
  ].join('\n');
  return { data };
};

/**
 * Component to render custom payment method instructions as HTML.
 * Supports variable replacement (e.g., {account}, {amount}, {reference}, {collective})
 * and renders the result using Interweave with a custom matcher for variable replacement.
 */
export const CustomPaymentMethodInstructions = ({
  instructions,
  className,
  values,
  referenceTemplate,
  paymentReference,
}: CustomPaymentMethodInstructionsProps) => {
  const intl = useIntl();
  const resolvedReference = React.useMemo(
    () => paymentReference || resolvePaymentReferenceFromTemplate(referenceTemplate, values, intl),
    [paymentReference, referenceTemplate, values, intl],
  );

  const rendered = React.useMemo(
    () => replaceVariablesInHTML(instructions, values, intl, resolvedReference),
    [instructions, values, intl, resolvedReference],
  );
  if (!rendered) {
    return null;
  }

  const qrCode = formatQrCode(values.accountDetails, values.amount, resolvedReference);
  const qrCodeData = qrCode && 'data' in qrCode ? qrCode.data : undefined;
  return (
    <div>
      <div
        className={cn(
          'rounded border-l-4 border-blue-400 bg-gray-50 px-5 py-5 text-sm whitespace-pre-wrap shadow lg:text-base [&_a]:text-blue-600 [&_a:hover]:underline',
          className,
        )}
      >
        <Markup content={rendered} transform={transform} />
      </div>
      {qrCode && 'error' in qrCode && (
        <p className="mt-4 text-sm text-gray-600" data-cy="qr-code-reference-too-long">
          <FormattedMessage
            id="CustomPaymentMethod.QRCodeReferenceTooLong"
            defaultMessage="No QR code is available for this payment because its reference is longer than the {maxLength} characters supported by SEPA QR codes. Please enter the reference above manually."
            values={{ maxLength: EPC_REFERENCE_MAX_LENGTH }}
          />
        </p>
      )}
      {qrCodeData && (
        <div
          className={cn(
            'relative mt-6 overflow-hidden rounded-xl border border-oc-blue-tints-050 bg-oc-blue-tints-050 p-4 sm:p-5',
          )}
        >
          <div className="relative grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-start md:gap-8">
            <div className="min-w-0 py-3 text-start">
              <div className="mb-3 flex items-start gap-2.5">
                <Smartphone className="mt-0.5 h-5 w-5 shrink-0 text-oc-blue-tints-700" aria-hidden />
                <h3 className="text-base font-semibold text-gray-900">
                  <FormattedMessage defaultMessage="Scan to pay" id="eE6omW" />
                </h3>
              </div>
              <p className="text-sm leading-relaxed text-gray-600">
                <FormattedMessage
                  defaultMessage="This QR code carries the data for a SEPA credit transfer. Many banking apps in Europe let you scan it to fill in the payee, amount, and reference."
                  id="CustomPaymentMethod.QRCodeDescription"
                />
              </p>
              <p className="mt-2">
                <a
                  href={EPC_QR_WIKI}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex max-w-full items-center gap-1.5 text-xs text-gray-500 underline decoration-gray-400/50 underline-offset-2 transition-colors hover:text-oc-blue-tints-700 hover:decoration-oc-blue-tints-700/40"
                >
                  <CircleHelp className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden />
                  <FormattedMessage defaultMessage="Learn more about EPC QR" id="7SKbnh" />
                </a>
              </p>
            </div>
            <div className="flex justify-center md:justify-end">
              <div className="rounded-lg border border-gray-200/80 bg-white p-4 shadow-sm">
                <QRCodeSVG value={qrCodeData} size={192} level="L" data-cy="qr-code" />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
