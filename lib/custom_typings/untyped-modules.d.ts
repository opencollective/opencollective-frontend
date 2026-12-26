// Type declarations for dependencies that don't ship types and have no `@types` package.
// They only cover what the code uses.

declare module 'country-currency-emoji-flags' {
  export function getEmojiByCountryCode(countryCode: string | null | undefined): string | undefined | null;
  export function getEmojiByCurrencyCode(currencyCode: string | null | undefined): string | undefined | null;
}

declare module '@transferwise/approve-api-action-helpers' {
  export const Mode: { readonly PRODUCTION: 'production'; readonly SANDBOX: 'sandbox' };
  export const Flow: { readonly IFRAME: 'iframe'; readonly TAB: 'tab'; readonly POPUP: 'popup' };

  type RequestConfig = {
    mode?: (typeof Mode)[keyof typeof Mode];
    flow?: (typeof Flow)[keyof typeof Flow];
    approvalPageUrl?: string;
    onSCARequired?: () => void;
    onSCACompleted?: () => void;
  };

  /** Rejects with an `HTTPError` (with the failed `response`) when the request fails */
  export function create(
    config?: RequestConfig,
  ): (url: string, params?: RequestInit) => Promise<{ response: Response; metadata: { scaRequired: boolean } }>;
}

declare module 'jsdoc-api' {
  type JsdocDoclet = {
    name: string;
    kind: string;
    memberof?: string;
    access?: string;
    undocumented?: boolean;
    deprecated?: string;
    description?: string;
    defaultvalue?: string;
    examples?: string[];
    meta: { code: { value?: string } };
  };

  const jsdoc: { explain(options: { files: string | string[] }): Promise<JsdocDoclet[]> };
  export default jsdoc;
}

// `@types/styled-system__css` exists, but its `css()` returns styled-system's `CSSObject` (with responsive arrays),
// which styled-components v6 doesn't accept as an interpolation. This module is only used by legacy
// styled-components code, so it stays untyped until that code is migrated.
declare module '@styled-system/css';
