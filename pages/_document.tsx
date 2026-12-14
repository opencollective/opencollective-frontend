import '../env';

import fs from 'fs';
import path from 'path';

import React from 'react';
import * as Sentry from '@sentry/nextjs';
import type { Request } from 'express';
import { pick } from 'lodash-es';
import type { DocumentContext, DocumentProps } from 'next/document';
import Document, { Head, Html, Main, NextScript } from 'next/document';
import Script from 'next/script';
import { createIntl, createIntlCache } from 'react-intl';
import { ServerStyleSheet } from 'styled-components';
import { v4 as uuid } from 'uuid';

import type { initClient } from '../lib/apollo-client';
import { APOLLO_STATE_PROP_NAME } from '../lib/apollo-client';
import { getTokenFromCookie } from '../lib/auth';
import { DASHBOARD_THEME_INIT_SCRIPT } from '../lib/hooks/useDashboardTheme';
import { getIntlProps, getLocaleMessages } from '../lib/i18n/request';
import { parseToBoolean } from '../lib/utils';
import { getCSPHeader } from '../server/content-security-policy';

import { SSRIntlProvider } from '../components/intl/SSRIntlProvider';

// map of language key to module chunk url
let languageManifest: Record<string, string> = {};
try {
  // `next build` writes the manifest to `.next`, `next dev` to `.next/dev`
  const isDev = process.env.NODE_ENV !== 'production';
  const languageManifestPath = path.join(process.cwd(), '.next', ...(isDev ? ['dev'] : []), 'language-manifest.json');
  languageManifest = JSON.parse(fs.readFileSync(languageManifestPath, 'utf-8'));
} catch (e) {
  // In development, the manifest may not be written yet when this module is first loaded: not worth a report
  if (process.env.NODE_ENV === 'production') {
    Sentry.captureException(e);
  }
}

const cspHeader = getCSPHeader();

const cache = createIntlCache();

// The document (which is SSR-only) needs to be customized to expose the locale
// data for the user's locale for React Intl to work in the browser.

// next.js export
// ts-unused-exports:disable-next-line
type IntlDocumentProps = {
  cspNonce?: string;
  preconnectOrigins: string[];
  clientAnalytics: { enabled?: boolean; domain?: string; exclusions?: string; scriptSrc?: string };
  locale: string;
};

// ts-unused-exports:disable-next-line
export default class IntlDocument extends Document<IntlDocumentProps> {
  static async getInitialProps(
    // `req` is the Express request of the custom server, on which `_app` stores the Apollo client
    ctx: DocumentContext & { req?: Request & { apolloClient?: ReturnType<typeof initClient> } },
  ) {
    // Get the `locale` and `messages` from the request object on the server.
    // In the browser, use the same values that the server serialized.
    const intlProps = getIntlProps(ctx);
    const messages = await getLocaleMessages(intlProps.locale);
    const intl = createIntl({ locale: intlProps.locale, defaultLocale: 'en', messages }, cache);

    if (ctx.req && ctx.res) {
      ctx.res.setHeader('Vary', 'Host');
      if (getTokenFromCookie(ctx.req)) {
        ctx.res.setHeader('Cache-Control', 'no-store, no-cache, private, max-age=0');
      } else if (intlProps.locale !== 'en') {
        // Prevent server side caching of non english content
        ctx.res.setHeader('Cache-Control', 'no-store, no-cache, max-age=0');
      } else {
        // When using Cloudflare, there might be a default cache
        // We're setting that for all requests to reduce the default to 1 minute
        ctx.res.setHeader('Cache-Control', 'public, max-age=60');
      }
    }

    const sheet = new ServerStyleSheet();
    const originalRenderPage = ctx.renderPage;

    const clientAnalytics = {
      enabled: parseToBoolean(process.env.CLIENT_ANALYTICS_ENABLED),
      domain: process.env.CLIENT_ANALYTICS_DOMAIN,
      scriptSrc:
        'development' === process.env.OC_ENV
          ? 'https://plausible.io/js/script.manual.tagged-events.exclusions.local.js'
          : 'https://plausible.io/js/script.manual.tagged-events.exclusions.js',
      exclusions: process.env.CLIENT_ANALYTICS_EXCLUSIONS,
    };

    // On server-side, add a CSP header
    let requestNonce;
    if (ctx.res && cspHeader) {
      requestNonce = uuid();
      ctx.res.setHeader(cspHeader.key, cspHeader.value.replace('__OC_REQUEST_NONCE__', requestNonce));
    }

    const apolloClient = ctx.req?.apolloClient;

    try {
      ctx.renderPage = () =>
        originalRenderPage({
          enhanceApp: App => props => {
            return sheet.collectStyles(
              <SSRIntlProvider intl={intl}>
                {/* `apolloClient` is not part of Next's `App` props, `_app` reads it for SSR */}
                <App {...props} {...intlProps} {...{ apolloClient }} />
              </SSRIntlProvider>,
            );
          },
        });

      const initialProps = await Document.getInitialProps(ctx);

      const preconnectOrigins = [
        process.env.API_URL,
        process.env.IMAGES_URL,
        // Plausible loads after hydration: connecting early makes up for most of the delay
        clientAnalytics.enabled ? clientAnalytics.scriptSrc : null,
      ]
        .filter((url): url is string => Boolean(url))
        .map(url => {
          try {
            const { origin } = new URL(url);
            // Skip localhost / loopback origins - preconnect is only useful for remote hosts
            return origin.includes('localhost') || origin.includes('127.0.0.1') ? null : origin;
          } catch {
            return null;
          }
        })
        .filter(Boolean);

      return {
        ...initialProps,
        clientAnalytics,
        cspNonce: requestNonce,
        preconnectOrigins,
        ...intlProps,
        styles: (
          <React.Fragment>
            {initialProps.styles}
            {sheet.getStyleElement()}
          </React.Fragment>
        ),
        [APOLLO_STATE_PROP_NAME]: apolloClient?.cache.extract(),
      };
    } finally {
      sheet.seal();
    }
  }

  constructor(
    props: IntlDocumentProps &
      Omit<DocumentProps, '__NEXT_DATA__' | 'locale'> & {
        language?: string;
        [APOLLO_STATE_PROP_NAME]?: unknown;
        // `cspNonce` and `env` are our own additions to the data serialized for the client
        __NEXT_DATA__: DocumentProps['__NEXT_DATA__'] & { cspNonce?: string; env?: Record<string, string | undefined> };
      },
  ) {
    super(props);
    if (props.cspNonce) {
      props.__NEXT_DATA__.cspNonce = props.cspNonce;
    }

    props.__NEXT_DATA__.props.locale = props.locale;
    props.__NEXT_DATA__.props.language = props.language;
    props.__NEXT_DATA__.props[APOLLO_STATE_PROP_NAME] = props[APOLLO_STATE_PROP_NAME];

    // We pick the environment variables that we want to access from the client
    // They can later be read with getEnvVar()
    // Please, NEVER SECRETS!
    props.__NEXT_DATA__.env = pick(process.env, [
      'IMAGES_URL',
      'PAYPAL_ENVIRONMENT',
      'STRIPE_KEY',
      'SENTRY_DSN',
      'WEBSITE_URL',
      'GOOGLE_MAPS_API_KEY',
      'RECAPTCHA_SITE_KEY',
      'RECAPTCHA_ENABLED',
      'WISE_ENVIRONMENT',
      'HCAPTCHA_SITEKEY',
      'TURNSTILE_SITEKEY',
      'DISABLE_CONTACT_FORM',
      'NEW_PRICING',
      'NEW_PLATFORM_TIP_FLOW_ROLLOUT_PERCENTAGE',
      'CAPTCHA_ENABLED',
      'CAPTCHA_PROVIDER',
      'DISABLE_MOCK_UPLOADS',
      'LEDGER_SEPARATE_TAXES_AND_PAYMENT_PROCESSOR_FEES',
      'OC_ENV',
    ]);
  }

  render() {
    return (
      <Html lang={this.props.locale}>
        <Head nonce={this.props.cspNonce}>
          {this.props.preconnectOrigins.map(origin => (
            <React.Fragment key={origin}>
              <link rel="preconnect" href={origin} />
              <link rel="dns-prefetch" href={origin} />
            </React.Fragment>
          ))}
          {languageManifest[this.props.locale] && (
            // Rendered with `defer` before the Next.js scripts, so the messages are available before hydration
            <Script
              strategy="beforeInteractive"
              nonce={this.props.cspNonce}
              src={languageManifest[this.props.locale]}
            />
          )}
          <link rel="icon" href="/static/images/favicon.ico.png" />
          <script nonce={this.props.cspNonce} dangerouslySetInnerHTML={{ __html: DASHBOARD_THEME_INIT_SCRIPT }} />
        </Head>
        <body>
          <Main {...({ nonce: this.props.cspNonce } as Record<string, unknown>)} />
          <NextScript nonce={this.props.cspNonce} />
          {this.props.clientAnalytics.enabled && (
            // Page views are queued by `lib/analytics/plausible` until the script loads. No `id`: an element with
            // `id="plausible"` would be exposed as `window.plausible`, which the analytics stub would mistake for the tracker.
            <Script
              strategy="afterInteractive"
              nonce={this.props.cspNonce}
              data-domain={this.props.clientAnalytics.domain}
              data-exclude={this.props.clientAnalytics.exclusions}
              src={this.props.clientAnalytics.scriptSrc}
            />
          )}
        </body>
      </Html>
    );
  }
}
