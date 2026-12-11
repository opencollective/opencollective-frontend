import React from 'react';
import { ChevronDown, CircleHelp, TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { Amount } from '@/lib/graphql/types/v2/graphql';
import { cn } from '@/lib/utils';

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/Collapsible';

import { resolvePaymentReferenceFromTemplate } from './CustomPaymentMethodInstructions';
import { CustomPaymentMethodInstructionsVariablesHelp } from './CustomPaymentMethodInstructionsVariablesHelp';

type VariableRow = { variable: string; description: ReactNode };

type ManualPaymentDialogTemplateVariablesCollapsibleProps = {
  variables: VariableRow[];
  className?: string;
};

/**
 * Collapsible list of template variables (expanded by default), shared above payment reference + instructions.
 */
export function ManualPaymentDialogTemplateVariablesCollapsible({
  variables,
  className,
}: ManualPaymentDialogTemplateVariablesCollapsibleProps) {
  return (
    <Collapsible
      defaultOpen={true}
      className={cn('group rounded-md border border-slate-200 bg-slate-50/60', className)}
    >
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className="flex w-full flex-col gap-2 px-3 py-2.5 text-left text-sm font-medium text-gray-800 hover:bg-slate-100/80"
        >
          <div className="flex w-full items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CircleHelp className="h-4 w-4 shrink-0 text-gray-500" />
              <FormattedMessage
                defaultMessage="Available template variables"
                id="CustomPaymentMethod.Variables.CollapsibleLabel"
              />
            </div>
            <ChevronDown className="h-4 w-4 shrink-0 text-gray-500 transition-transform duration-200 group-data-[state=open]:rotate-180" />
          </div>
          <div className="text-xs text-gray-500">
            <FormattedMessage
              defaultMessage="A list of variables that can be used in the fields below."
              id="CustomPaymentMethod.Variables.Description"
            />
          </div>
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent>
        <div className="border-t border-slate-200 px-3 pt-1 pb-3">
          <CustomPaymentMethodInstructionsVariablesHelp variables={variables} />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

type PreviewValues = {
  amount: Amount;
  collectiveSlug: string;
  collectiveName?: string;
  OrderId: number;
  accountDetails?: Record<string, unknown>;
};

type PaymentReferenceTemplatePreviewHintProps = {
  referenceTemplate: string;
  previewValues: PreviewValues;
};

/**
 * Characters allowed in SEPA credit transfers (EPC basic Latin character set). Some banks reject or replace others.
 * Currency symbols (\p{Sc}) and space separators (\p{Zs}) are also accepted so that what `{amount}` produces
 * (e.g. `€10.00` or `10,00 €` with a non-breaking space) never triggers the warning.
 */
const EPC_ALLOWED_CHARACTER = /[\p{Sc}\p{Zs}A-Za-z0-9/\-?:().,'+]/u;

const getCharactersOutsideEpcSet = (value: string): string[] =>
  Array.from(new Set(Array.from(value).filter(char => !EPC_ALLOWED_CHARACTER.test(char))));

/**
 * Example resolved text for the payment reference template (same sample values as the instructions preview),
 * with a soft warning when it contains characters that SEPA transfers may not support.
 */
export function PaymentReferenceTemplatePreviewHint({
  referenceTemplate,
  previewValues,
}: PaymentReferenceTemplatePreviewHintProps) {
  const intl = useIntl();
  const preview = resolvePaymentReferenceFromTemplate(referenceTemplate, previewValues, intl);
  const unsupportedCharacters = getCharactersOutsideEpcSet(preview);

  return (
    <React.Fragment>
      <div className="mt-2 text-xs text-gray-700" data-cy="payment-reference-template-preview">
        <span className="font-medium text-gray-600">
          <FormattedMessage defaultMessage="Preview" id="TJo5E6" />
          {': '}
        </span>
        <span className="font-mono break-all text-gray-900 italic">{preview}</span>
      </div>
      {unsupportedCharacters.length > 0 && (
        <div
          className="mt-2 flex items-start gap-1.5 text-xs text-amber-700"
          data-cy="payment-reference-template-charset-warning"
        >
          <TriangleAlert className="mt-px h-3.5 w-3.5 shrink-0" />
          <span>
            <FormattedMessage
              id="CustomPaymentMethod.ReferenceTemplate.CharsetWarning"
              defaultMessage="Some banks may reject or change these characters in a SEPA transfer reference: {characters}. Prefer letters, digits, spaces and {allowed}"
              values={{
                characters: <span className="font-mono">{unsupportedCharacters.join(' ')}</span>,
                allowed: <span className="font-mono">{"/ - ? : ( ) . , ' +"}</span>,
              }}
            />
          </span>
        </div>
      )}
    </React.Fragment>
  );
}
