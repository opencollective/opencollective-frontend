// This file sets a custom webpack configuration to use your Next.js app
// with Sentry.
// https://nextjs.org/docs/api-reference/next.config.js/introduction
// https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/
const { withSentryConfig } = require('@sentry/nextjs');
const CopyPlugin = require('copy-webpack-plugin');
const { WebpackManifestPlugin } = require('webpack-manifest-plugin');
const path = require('path');
const { SENTRY_APPLICATION_KEY } = require('./sentry.constants.ts');
require('./env.ts');
const { REWRITES } = require('./rewrites.ts');

/** Limit static/page-data workers on memory-constrained CI/Vercel (see scripts/build_next.sh). */
function getBuildWorkerCpus() {
  if (process.env.NEXT_BUILD_CPUS) {
    return Number(process.env.NEXT_BUILD_CPUS);
  } else if (process.env.VERCEL || process.env.CI) {
    return 2;
  }
  return undefined;
}

const buildWorkerCpus = getBuildWorkerCpus();

const nextConfig = {
  useFileSystemPublicRoutes: true,
  productionBrowserSourceMaps: true,
  reactStrictMode: true,
  // React Compiler, opt-in per component or hook with the 'use memo' directive for now.
  // See https://github.com/opencollective/opencollective/issues/9201
  reactCompiler: {
    compilationMode: 'annotation',
    // Keep the guarantees of existing useMemo/useCallback (the compiler's default, set explicitly as Next.js advises)
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
  // Pages Router leaves node_modules external; sanitize-html is CJS and
  // require()s htmlparser2@12 (ESM-only), which Vercel's runtime cannot load.
  // Bundle Pages deps like the App Router, and allow webpack CJS↔ESM interop.
  bundlePagesRouterDependencies: true,
  transpilePackages: [
    'sanitize-html',
    'htmlparser2',
    'domhandler',
    'domutils',
    'domelementtype',
    'dom-serializer',
    'entities',
  ],
  experimental: {
    esmExternals: 'loose',
    ...(buildWorkerCpus !== undefined ? { cpus: buildWorkerCpus } : {}),
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  compiler: {
    styledComponents: {
      displayName: ['ci', 'test', 'development', 'e2e'].includes(process.env.OC_ENV),
    },
  },
  images: {
    disableStaticImages: true,
  },
  outputFileTracingIncludes: {
    '/_document': ['./.next/language-manifest.json'],
  },
  outputFileTracingExcludes: {
    '*': [
      'node_modules/@swc/core-linux-x64-gnu',
      'node_modules/@swc/core-linux-x64-musl',
      'node_modules/canvas/build', // https://github.com/wojtekmaj/react-pdf/issues/1504#issuecomment-2007090872
    ],
  },
  allowedDevOrigins: ['localhost', '127.0.0.1', '::1', '*.ngrok-free.dev'],
  webpack: (config, { webpack, isServer, dev }) => {
    config.resolve.alias['@sentry/replay'] = false;
    config.resolve.alias['canvas'] = false; // https://github.com/wojtekmaj/react-pdf?tab=readme-ov-file#nextjs
    // Keep the cache object built by Next.js (cacheDirectory, version,
    // buildDependencies, and `maxMemoryGenerations: 0` which disables
    // webpack's in-memory cache in dev). Replacing it resets those to webpack
    // defaults, moving the cache to node_modules/.cache and keeping cache
    // generations in memory across recompiles.
    if (typeof config.cache !== 'boolean') {
      config.cache = { ...config.cache, type: 'filesystem', compression: 'brotli' };
    }

    config.plugins.push(
      // Ignore __tests__
      new webpack.IgnorePlugin({ resourceRegExp: /[\\/]__tests__[\\/]/ }),
      // Only include our supported locales
      new webpack.ContextReplacementPlugin(/moment[\\/]locale$/, /en|fr|es|ja/),
      // Set extra environment variables accessible through process.env.*
      // Will be replaced by webpack by their values!
      new webpack.EnvironmentPlugin({
        OC_ENV: null,
        API_KEY: null,
        API_URL: null,
        PDF_SERVICE_URL: null,
        ML_SERVICE_URL: null,
        EXPENSE_CATEGORY_PREDICTION_ORG_SLUGS: '',
        DISABLE_MOCK_UPLOADS: false,
        DYNAMIC_IMPORT: true,
        WEBSITE_URL: null,
        VERCEL_ENV: null,
        NEXT_IMAGES_URL: null,
        REST_URL: null,
        SENTRY_DSN: null,
        WISE_PLATFORM_COLLECTIVE_SLUG: null,
        WISE_ENVIRONMENT: 'sandbox',
        HCAPTCHA_SITEKEY: false,
        TURNSTILE_SITEKEY: false,
        CAPTCHA_ENABLED: false,
        CAPTCHA_PROVIDER: 'HCAPTCHA',
        SENTRY_TRACES_SAMPLE_RATE: null,
        OC_APPLICATION: null,
        HEROKU_SLUG_COMMIT: null,
        LEDGER_SEPARATE_TAXES_AND_PAYMENT_PROCESSOR_FEES: true,
        DISABLE_CONTACT_FORM: false,
      }),
    );

    if (['ci', 'test', 'development'].includes(process.env.OC_ENV)) {
      const CircularDependencyPlugin = require('circular-dependency-plugin');
      config.plugins.push(
        new CircularDependencyPlugin({
          include: /components|pages|server/,
          failOnError: true,
          cwd: process.cwd(),
          exclude: /node_modules/,
        }),
      );
    }

    if (!dev) {
      config.plugins.push(
        new webpack.DefinePlugin({
          'globalThis.__DEV__': false,
        }),
      );
    }

    // The worker and cMaps must come from the pdfjs-dist that react-pdf uses: another dependency can hoist a
    // different major (pdf-parse pulls pdfjs-dist 5), and pdf.js refuses a worker whose version differs from its API.
    const reactPdfPdfjsDir = path.dirname(
      // eslint-disable-next-line n/no-extraneous-require
      require.resolve('pdfjs-dist/package.json', { paths: [path.dirname(require.resolve('react-pdf/package.json'))] }),
    );
    // Copying cMaps to get non-latin characters to work in PDFs (https://github.com/wojtekmaj/react-pdf#support-for-non-latin-characters)
    config.plugins.push(
      new CopyPlugin({
        patterns: [
          {
            from: path.join(reactPdfPdfjsDir, 'cmaps'),
            to: path.join(__dirname, 'public/static/cmaps'),
          },
          {
            // The legacy build bundles polyfills (e.g. `Promise.withResolvers`) for browsers like Safari < 17.4
            from: path.join(reactPdfPdfjsDir, 'legacy/build/pdf.worker.min.mjs'),
            to: path.join(__dirname, 'public/static/scripts/pdf.worker.min.mjs'),
            info: { minimized: true },
          },
        ],
      }),
    );

    // generates a manifest of languages and the respective webpack chunk url
    config.plugins.push(
      new WebpackManifestPlugin({
        fileName: 'language-manifest.json',
        generate(seed, files) {
          return files.reduce((manifest, file) => {
            const match = file.name.match(/i18n-messages-(.*)-json.js$/);
            if (match) {
              manifest[match[1]] = file.path;
            }
            return manifest;
          }, seed);
        },
        filter(file) {
          return file.isChunk && file.name.match(/^i18n-messages-.*/);
        },
      }),
    );

    // Put the Codecov webpack plugin after all other plugins
    if (['ci', 'e2e'].includes(process.env.OC_ENV)) {
      const { codecovWebpackPlugin } = require('@codecov/webpack-plugin');
      config.plugins.push(
        codecovWebpackPlugin({
          enableBundleAnalysis: process.env.CODECOV_TOKEN !== undefined,
          bundleName: 'opencollective-frontend',
          uploadToken: process.env.CODECOV_TOKEN,
        }),
      );
    }

    config.module.rules.push({
      test: /\.md$/,
      use: ['raw-loader', 'markdown-loader'],
    });

    // Configuration for images
    config.module.rules.unshift({
      test: /\.(jpg|gif|png|svg)$/,
      use: {
        loader: 'file-loader',
        options: {
          publicPath: '/_next/static/images/',
          outputPath: 'static/images/',
          name: '[name]-[hash].[ext]',
          esModule: false,
        },
      },
      include: [path.resolve(__dirname, 'public')],
    });

    // Configuration for static/marketing pages
    config.module.rules.unshift({
      test: /public[\\/].*\.(html)$/,
      loader: 'html-loader',
      options: {
        esModule: false,
      },
    });

    // Load images in base64 (only for very small assets; larger files become URLs)
    config.module.rules.push({
      test: /\.(svg|png|jpg|gif)$/,
      use: {
        loader: 'url-loader',
        options: {
          limit: 8192,
        },
      },
      include: [path.resolve(__dirname, 'components')],
    });

    if (['ci', 'e2e'].includes(process.env.OC_ENV)) {
      config.optimization.minimize = false;
    }

    // mjs
    config.module.rules.push({
      test: /\.mjs$/,
      include: /node_modules/,
      type: 'javascript/auto',
    });

    if (!isServer && !dev) {
      config.optimization.splitChunks.cacheGroups.appCommon = {
        name: 'appCommon',
        chunks(chunk) {
          return chunk.name === 'pages/_app';
        },
        test(module) {
          return /node_modules[/\\]/.test(module.nameForCondition() || '');
        },
        enforce: true,
      };
    }

    return config;
  },
  async rewrites() {
    return REWRITES;
  },
  async headers() {
    return [
      // Prevent indexing of non-production deployments
      {
        source: '/(.*?)',
        headers: [
          {
            key: 'x-robots-tag',
            value: 'none',
          },
        ],
        missing: [
          {
            type: 'header',
            key: 'host',
            value: 'opencollective.com',
          },
          {
            type: 'header',
            key: 'original-hostname',
            value: 'opencollective.com',
          },
        ],
      },
      // Exception for "Next images", if on the configured domain
      {
        source: '/_next/image(.*?)',
        headers: [
          {
            key: 'x-robots-tag',
            value: 'all',
          },
        ],
        has: [
          {
            type: 'header',
            key: 'host',
            value: 'next-images.opencollective.com',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Legacy security.txt location, see RFC 9116
      {
        source: '/security.txt',
        destination: '/.well-known/security.txt',
        permanent: true,
      },
      // Legacy settings (/edit)
      {
        source: '/:slug/edit/:section*',
        destination: '/dashboard/:slug/:section*',
        permanent: false,
      },
      {
        source: '/:parentCollectiveSlug/events/:eventSlug/edit/:section*',
        destination: '/dashboard/:eventSlug/:section*',
        permanent: false,
      },
      // Legacy host dashboard (/host/dashboard)
      {
        source: '/:slug/dashboard/:section*',
        destination: '/dashboard/:slug/:section*',
        permanent: false,
      },
      // Legacy admin panel
      {
        source: '/:parentCollectiveSlug?/:collectiveType(events|projects)?/:slug/admin/:section?/:subpath*',
        destination: '/dashboard/:slug/:section*/:subpath*',
        permanent: false,
      },
      // Legacy manage subscriptions URLs
      {
        source: '/subscriptions',
        destination: '/dashboard/me/outgoing-contributions',
        permanent: false,
      },
      {
        source: '/:slug/subscriptions',
        destination: '/dashboard/:slug/outgoing-contributions',
        permanent: false,
      },
      {
        source: '/:slug/recurring-contributions/:tab(recurring|processing)?',
        destination: '/dashboard/:slug/outgoing-contributions',
        permanent: false,
      },
      {
        source: '/manage-contributions/:tab(recurring|processing)?',
        destination: '/dashboard/me/outgoing-contributions',
        permanent: false,
      },
      {
        source: '/:slug/manage-contributions/:tab(recurring|processing)?',
        destination: '/dashboard/:slug/outgoing-contributions',
        permanent: false,
      },
      // Update payment method page
      {
        source: '/:collectiveSlug/paymentmethod/:paymentMethodId/update',
        destination: '/paymentmethod/:paymentMethodId/update',
        permanent: false,
      },
      // Legacy support page
      {
        source: '/support',
        destination: '/help',
        permanent: true,
      },
      // Redirect /hosts to /search page with hosts filter applied
      {
        source: '/hosts',
        destination: '/search?isHost=true',
        permanent: true,
      },
      // Redirect legacy /discover page link to new /search page
      {
        source: '/discover',
        destination: '/search',
        permanent: true,
      },
      // Redirect legacy /create/opensource to new OSC apply flow
      {
        source: '/create/opensource/:step*',
        destination: '/opensource/apply/intro',
        permanent: true,
      },
    ];
  },
};

let exportedConfig = nextConfig;

if (process.env.SENTRY_AUTH_TOKEN) {
  exportedConfig = withSentryConfig(nextConfig, {
    org: 'open-collective',
    project: 'oc-frontend',
    authToken: process.env.SENTRY_AUTH_TOKEN,
    applicationKey: SENTRY_APPLICATION_KEY,
    silent: true,
    // By default only `static/chunks/pages/**` and `static/chunks/app/**` are uploaded, so frames in shared
    // chunks (`static/chunks/<id>-<hash>.js`, `appCommon`, `main`) stay minified in Sentry.
    widenClientFileUpload: true,
    sourcemaps: {
      deleteSourcemapsAfterUpload: true,
    },
  });
} else if (process.env.OC_ENV === 'production') {
  // eslint-disable-next-line no-console
  console.warn('[!!! WARNING !!!] SENTRY_AUTH_TOKEN not found. Skipping Sentry configuration.');
}

if (process.env.ANALYZE) {
  const withBundleAnalyzer = require('@next/bundle-analyzer')({
    enabled: true,
  });
  exportedConfig = withBundleAnalyzer(exportedConfig);
}

module.exports = exportedConfig;
