/**
 * Helpers for generating payment method labels and expiry info.
 *
 * The fact that we use these labels inside `<select/>` options prevent us
 * from implementing this as a React component as for now React does not
 * support having components inside `<option/>` tags, even if the component
 * returns only strings.
 *
 * [This message](https://github.com/facebook/react/issues/13586#issuecomment-419490956)
 * explains why its not supported (though it has been in the past) and why
 * it may not be in a near future.
 *
 */

import dayjs from 'dayjs';
import { get, padStart } from 'lodash-es';

import { PAYMENT_METHOD_SERVICE, PAYMENT_METHOD_TYPE } from './constants/payment-methods';

/**
 * Generate a pretty string for payment method expiryDate or return an empty
 * string if payment method has no expiry date.
 * @param {PaymentMethod} pm
 */
export function paymentMethodExpiration(pm: { expiryDate?: string | Date | null; data?: unknown }): string {
  /* The expiryDate field will show up for prepaid cards */
  const expMonth: unknown = get(pm, 'data.expMonth');
  return pm.expiryDate
    ? dayjs(pm.expiryDate).format('MM/YYYY')
    : get(pm, 'data.expMonth') || get(pm, 'data.expYear')
      ? // The month is a number, `padStart` converts it
        `${padStart(expMonth as string, 2, '0')}/${get(pm, 'data.expYear')}`
      : '';
}

/**
 * Format a credit card brand for label, truncating the name if too long
 * or using abreviations like "AMEX" for American Express.
 * @param {string} brand
 */
function formatCreditCardBrand(brand: string): string | null {
  brand = brand.toUpperCase();

  if (brand === 'UNKNOWN') {
    return null;
  } else if (brand === 'AMERICAN EXPRESS') {
    return 'AMEX';
  } else if (brand.length > 10) {
    brand = `${brand.slice(0, 8)}...`;
  }
  return brand;
}

/**
 * Format payment method name
 */
export const getPaymentMethodName = ({
  name,
  data,
  service,
  type,
}: {
  name?: string;
  data?: unknown;
  service?: string;
  type?: string;
}): string => {
  if (type === PAYMENT_METHOD_TYPE.GIFTCARD) {
    return name?.replace('card from', 'Gift Card from') || 'Gift card';
  } else if (type === PAYMENT_METHOD_TYPE.PREPAID) {
    return `Prepaid: ${name}`;
  } else if (type === PAYMENT_METHOD_TYPE.CREDITCARD) {
    const cardData = data as { brand?: string } | null | undefined; // Credit card data has the brand
    const brand = cardData && cardData.brand && formatCreditCardBrand(cardData.brand);
    return `${brand || 'Credit card'} **** ${name || ''}`;
  } else if (service === PAYMENT_METHOD_SERVICE.PAYPAL) {
    return 'PayPal';
  } else if (type === PAYMENT_METHOD_TYPE.MANUAL) {
    return 'Bank transfer';
  } else if (!type || type === PAYMENT_METHOD_TYPE.PAYMENT_INTENT) {
    return '';
  } else if (type === PAYMENT_METHOD_TYPE.SEPA_DEBIT) {
    return `SEPA ${name}`;
  } else if (type === PAYMENT_METHOD_TYPE.US_BANK_ACCOUNT) {
    return `ACH ${name}`;
  } else if (type === PAYMENT_METHOD_TYPE.BACS_DEBIT) {
    return `Bacs ${name}`;
  } else if (type === PAYMENT_METHOD_TYPE.BANCONTACT) {
    return `Bancontact ${name}`;
  } else {
    return name || `${service} - ${type}`;
  }
};
