// @ts-check

import sitemap from '@astrojs/sitemap'
import vercel from '@astrojs/vercel'
import panel from '@elia97/pannello'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, envField } from 'astro/config'

import { cspIntegration } from './src/lib/csp/integration'
import { PANEL_ROUTE } from './src/lib/panel/route'
import { customSitemapUrls, isExcludedFromSitemap } from './src/lib/seo/crawl-policy'
import { sitemapAlternates } from './src/lib/seo/sitemap-alternates'
import { createLastmodResolver, withLastmod } from './src/lib/seo/sitemap-lastmod'
import { DEFAULT_LOCALE, SITE } from './src/lib/site'

const sitemapLocales = { defaultLocale: DEFAULT_LOCALE, locales: { ...SITE.localeTags } }
const alternates = sitemapAlternates(sitemapLocales)
const lastmod = withLastmod(createLastmodResolver())

export default defineConfig({
  site: SITE.url,
  output: 'static',
  // Il default 'ignore' di Astro risolve sia /pagina sia /pagina/, dando alle due forme
  // canonical concorrenti. localeAgnosticPath() in src/i18n/path.ts normalizza su questo valore.
  trailingSlash: 'never',
  prefetch: { prefetchAll: true, defaultStrategy: 'viewport' },

  // Sopra REQUEST_TIMEOUT_MS di src/lib/vendor/brevo.ts e sotto il default di piattaforma, che è
  // di minuti. Vale per l'unica funzione `_render`, che serve anche /_image.
  adapter: vercel({ maxDuration: 20 }),
  i18n: {
    defaultLocale: DEFAULT_LOCALE,
    locales: [DEFAULT_LOCALE],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  integrations: [
    // Prima dell'adapter: riscrive l'HTML sotto dist/client, che l'adapter poi copia
    // in .vercel/output/static.
    cspIntegration(),
    // Emette sitemap-index.xml, a cui src/pages/robots.txt.ts indirizza i crawler.
    sitemap({
      filter: alternates.keep((page) => !isExcludedFromSitemap(page)),
      serialize: (item) => lastmod(alternates.link(item)),
      customSitemaps: customSitemapUrls(SITE.url),
      i18n: sitemapLocales,
    }),
    panel({
      pages: './src/lib/panel/pages.ts',
      collections: './src/lib/panel/collections.ts',
      layout: './src/layouts/document.astro',
      route: PANEL_ROUTE,
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    // Senza cssTarget Lightning CSS lascia le media query a intervallo, che Safari legge dalla 16.4.
    // Safari e iOS 15.4 sono i primi a leggere `@layer`, su cui poggia il CSS di Tailwind.
    build: { cssTarget: ['chrome111', 'edge111', 'firefox114', 'safari15.4', 'ios15.4'] },
  },
  env: {
    schema: {
      // Senza la chiave src/lib/vendor/brevo.ts non fa niente in sviluppo e rifiuta in produzione.
      BREVO_API_KEY: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      STAGING_EMAIL_RECIPIENTS: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      CONTACT_FROM_EMAIL: envField.string({
        context: 'server',
        access: 'public',
        default: 'no-reply@example.com',
      }),
      CONTACT_FROM_NAME: envField.string({
        context: 'server',
        access: 'public',
        default: '<PROJECT_NAME>',
      }),
      CONTACT_TO_EMAIL: envField.string({
        context: 'server',
        access: 'public',
        default: 'info@example.com',
      }),
      // Sul piano gratuito di iubenda l'API dei documenti risponde 403.
      IUBENDA_DOCUMENTS_API: envField.boolean({
        context: 'server',
        access: 'public',
        default: false,
      }),
      // Non è un interruttore: BotID classifica comunque, questo sceglie solo cosa
      // succede a una richiesta che chiama bot — false osserva e registra, true rifiuta.
      BOTID_ENFORCE: envField.boolean({
        context: 'server',
        access: 'public',
        default: false,
      }),
      // @elia97/pannello le legge da process.env, non da astro:env.
      PANEL_SESSION_SECRET: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_ALLOWED_EMAILS: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_EMAIL_FROM: envField.string({ context: 'server', access: 'secret', optional: true }),
      CLOUDINARY_URL: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_GITHUB_APP_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_GITHUB_INSTALLATION_ID: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_GITHUB_PRIVATE_KEY: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_GITHUB_PRIVATE_KEY_PATH: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_GITHUB_REPO: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_BASE_BRANCH: envField.string({ context: 'server', access: 'secret', optional: true }),
      PANEL_CONTENT_BRANCH: envField.string({ context: 'server', access: 'secret', optional: true }),
      // Su Vercel si creano Config, mai Secret: una variabile Secret arriva a un
      // pull prebuilt come la stringa letterale "[SENSITIVE]".
      PUBLIC_GTM_ID: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      PUBLIC_IUBENDA_SITE_ID: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      PUBLIC_IUBENDA_COOKIE_POLICY_ID: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      PUBLIC_IUBENDA_COOKIE_POLICY_IDS: envField.string({
        context: 'client',
        access: 'public',
        optional: true,
      }),
      // Endpoint con pooling e `?sslmode=require`: Neon applica TLS e rifiuta la connessione
      // senza, e l'endpoint diretto esaurisce le connessioni sotto le funzioni.
      DATABASE_URL: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
      BETTER_AUTH_SECRET: envField.string({
        context: 'server',
        access: 'secret',
        optional: true,
      }),
    },
  },
})
