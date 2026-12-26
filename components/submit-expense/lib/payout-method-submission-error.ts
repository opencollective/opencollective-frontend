import { get } from 'lodash-es';

/** A payout method field the API rejected, with `path` relative to the payout method details (e.g. `address.city`) */
type PayoutMethodFieldError = { path: string; message: string };

/** A submission error caused by the details of the selected payout method, kept in the expense form status */
export type PayoutMethodSubmissionError = {
  /** The payout method that was selected when the submission failed */
  payoutMethodId: string;
  message: string;
  fields: PayoutMethodFieldError[];
};

/** Error codes the API returns when the payout method details are rejected (e.g. Wise validation on expense creation) */
const PAYOUT_METHOD_ERROR_CODES: (string | undefined)[] = ['transferwise.error.validation'];

/** Recipient fields stored at the root of the payout method data, all the others (including `legalType`) live in `data.details` */
const ROOT_DATA_FIELDS = ['accountHolderName', 'currency', 'type'];

/**
 * Returns the payout method error from a failed expense submission, or null if the error is not about the payout method.
 */
export const getPayoutMethodSubmissionError = (
  error: unknown,
  payoutMethodId: string | null | undefined,
): PayoutMethodSubmissionError | null => {
  const graphqlErrors = (get(error, 'graphQLErrors') || []) as { message?: string; extensions?: unknown }[];
  const payoutMethodError = graphqlErrors.find(e =>
    PAYOUT_METHOD_ERROR_CODES.includes(get(e, 'extensions.code') as string | undefined),
  );
  if (!payoutMethodError || !payoutMethodId) {
    return null;
  }

  const fields = (get(payoutMethodError, 'extensions.fields') || []) as PayoutMethodFieldError[];
  return {
    payoutMethodId,
    // GraphQL errors always have a message
    message: payoutMethodError.message!,
    fields: fields.filter(f => typeof f?.path === 'string' && f.path),
  };
};

/** The form field name (relative to the payout method, e.g. `data.details.address.city`) for a rejected field path */
export const getPayoutMethodFieldName = (path: string): string => {
  return ROOT_DATA_FIELDS.includes(path) ? `data.${path}` : `data.details.${path}`;
};
