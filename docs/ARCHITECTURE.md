# Architettura

## Stack

- **Framework**: [Astro](https://astro.build) 7, `output: "static"` (prerenderizzato di default) con `@astrojs/vercel` come adapter di deploy — è lui a fornire il server, quindi l'azione di contatto e ogni rotta `prerender = false` sono on-demand a prescindere dalla modalità di output. La toolchain e le regole che la governano — pnpm e corepack, Node, Biome, `astro/tsconfigs/strictest`, la deroga `prerender = false` — stanno in `CLAUDE.md` § Stack e convenzioni.
- **`@types/node` è una devDependency diretta di proposito**, anche se nessuno lo importa a mano. Il tipo `UserConfig` di Vite lo tiene come peer: lasciato alla risoluzione transitiva, pnpm installa una copia di Vite per astro e un'altra per vitest, e la chiave `test` che `vitest/config` aggiunge a `UserConfig` non arriva mai al tipo che `getViteConfig()` accetta — a quel punto `vitest.config.ts` non passa il typecheck con «'test' does not exist in type 'UserConfig'». Dichiararlo fissa un peer solo per entrambi. Non toglierlo come inutilizzato.
- **Deploy**: Vercel. La produzione esce solo da un tag di release, mai da un push su `main`: `ignoreCommand` in `vercel.json` lancia `scripts/vercel-ignore-build.sh`, quindi l'integrazione git produce soltanto preview. Vedi `docs/guides/deploy-ops.md` § Modello di deploy.
- **Pannello dei contenuti**: `@elia97/pannello`, una dipendenza con sorgenti e test in `Elia97/pannello`, inietta `/pannello`, reso a richiesta, da cui il cliente aggiorna testi, immagini e liste e salva con la GitHub App del sito su un ramo `content/`. Il sito porta i due registri in `src/lib/panel/`, che i generatori di officina estendono, il layout del canvas di anteprima, le Action sotto la chiave `panel`, le variabili nello schema `env` e le etichette `.meta()` sugli schemi. Vedi `docs/guides/content-collections.md` § Il pannello dei contenuti.
- **Immagini**: quelle dei contenuti stanno su Cloudinary, con lo schema dell'immagine del pannello, e le rende `src/components/ui/panel-image.astro`; quelle del sito vanno sotto `src/assets/**` e passano da `astro:assets`, con `sharp` in `dependencies`. `src/assets/**/*.svg` è già escluso dalla formattazione, dal preset che `biome.json` estende. Vedi `docs/guides/rendering-performance.md` § Immagini.
- **Gate di qualità**: cinque, e ognuno copre un momento che gli altri non coprono; niente arriva in produzione senza passarli tutti. Vedi `docs/guides/deploy-ops.md` § La catena dei gate.
- **I gate `check:*`, i generatori di `pnpm gen`, `doctor` e le verifiche di build e di produzione — `perf:bundle`, `smoke:prod`, `analytics:verify`, `lhci` e `gen:icons` — vengono da `@elia97/officina`**, una devDependency con sorgenti e test in `Elia97/officina`: si correggono lì e arrivano qui aggiornando la dipendenza, mai con una copia in `scripts/`, che divergerebbe alla prima modifica. Dallo stesso pacchetto arrivano le due configurazioni che ogni progetto avrebbe identiche — `biome.json` e `lefthook.yml` non fanno che estenderne i preset — e i passi dei workflow, che sono composite action riferite a un tag di versione: girano dentro il job che le chiama, quindi il nome del check, l'`environment` e i segreti restano di questo repository. Quello che cambia da un progetto all'altro — URL del sito, colore delle icone, budget di bundle, intestazioni attese, controlli di smoke propri — si dichiara in `officina.config.ts` alla radice, e qui bastano `siteUrl`, `icons.background` e le `features` perché per il resto i default del pacchetto sono i valori di questo template. `doctor`, dentro `pnpm run ci`, misura quanto di tutto questo è davvero in piedi: agganci dei generatori, ancoraggi dell'iniezione, script, dipendenze e strumenti, residui di ciò che è uscito, preset, workflow con il riferimento fissato e Dependabot, e `officina.config.ts`. Cosa invece resta al pre-volo dei generatori sta in `docs/guides/content-collections.md` § Punti di iniezione dei generatori.
- **Protezione dagli abusi**: tre livelli sull'azione pubblica, dal più economico — honeypot applicativo, rate limit in memoria e Vercel BotID Basic (in sola osservazione finché `BOTID_ENFORCE=true`). Vedi `docs/guides/forms-email.md` § Protezione dagli abusi.
- **Politica di scansione**: `src/lib/seo/crawl-policy.ts`, con le sue due liste in `crawl-paths.ts`, è la fonte unica di verità su cosa resta fuori dalla ricerca, letta dal filtro della sitemap, da `robots.txt`, dalla head (il meta `noindex` e gli hreflang) e dal middleware. Vedi `docs/guides/seo.md` § Sitemap e robots.
- **Consenso e analytics**: spenti se non configurati — senza **entrambi** un id di container GTM e un id di sito iubenda il layout non rende nessun CMP, nessun tag e nessun cookie. Accenderli non richiede nessuna modifica alla CSP: gli host di GTM, GA4 e iubenda stanno già in `src/lib/csp/directives.ts`. Un tag che il cliente aggiunge dopo, dal pannello GTM, può invece caricare host che lì non ci sono: la tabella tag → host sta nella guida. Vedi `docs/guides/deploy-ops.md` § Tracciamento e Consent Mode v2.
- **Regione delle funzioni**: `fra1` (`vercel.json`). Lasciata vuota, Vercel usa `iad1` e ogni rotta SSR e ogni azione attraversano l'Atlantico due volte.
- **Discendenza**: spinoff di `vetrina` per gli ecommerce. La base che questo file descrive viene da lì; dello strato ecommerce ci sono il livello dati con il catalogo, l'autenticazione con i ruoli, le pagine di accesso, gli ordini con i corrieri e il pannello che li gestisce. Vedi § Il rapporto con vetrina, qui sotto.
- **Database**: Postgres su [Neon](https://neon.tech), con `drizzle-orm` sul driver `neon-http` e le migrazioni di `drizzle-kit`. `drizzle-orm` fra le dipendenze accende `features.database` di officina, e con lei le verifiche di `doctor` sugli script `db:*`, su `drizzle.config.ts`, sui workflow e su `DATABASE_URL` in `env.schema`. Vedi § Il livello dati.
- **Autenticazione**: [Better Auth](https://www.better-auth.com) ospitato dal progetto, con email e password, la verifica dell'email obbligatoria e un ruolo per utente. `better-auth` fra le dipendenze accende `features.auth` di officina, e con lei la verifica di `doctor` su `BETTER_AUTH_SECRET` in `env.schema`. Vedi § L'autenticazione.

## Il rapporto con vetrina

La base si cambia in `vetrina` e scende qui con il cherry-pick dei suoi commit, a partire dal commit
scritto in `.upstream`. Qui la base si tocca soltanto nei punti di aggancio, elencati in § I punti di
aggancio dei template derivati, qui sotto: lo strato ecommerce li estende aggiungendo in coda. Ogni
altra modifica alla base si scrive in `vetrina` e scende da lì: da qui non sale mai. La procedura
del giro — i commit da portare, quelli che non scendono, la verifica — sta in
`README.md` § Allineamento a vetrina.

## Struttura del repository

Ogni percorso porta uno di cinque ruoli. Le etichette esistono per quello che permettono di
**saltare**: la machinery è circa due terzi dell'albero, e un progetto nuovo non la tocca.

- `machinery` — il template che funziona. Si apre quando qualcosa si rompe, non prima.
- `config` — la forma resta, i valori sono tuoi.
- `chrome` — arredo di pagina che si tiene e si ristila.
- `seed` — dove comincia il tuo codice. Non è una demo da cancellare: i generatori scrivono
  esattamente in questi percorsi, quindi `pnpm gen:section` li estende.
- `example` — un riferimento svolto, da riscrivere o cancellare del tutto.

`seed` ed `example` sono la distinzione che vale la pena capire, perché tirano in direzioni
opposte. `src/content/homepage/hero.yml` è example: il copy vero lo sostituisce.
`src/lib/schemas/homepage/` è seed: `gen:section` aggiunge un file in quella cartella e inietta nel
barrel accanto. Cancellare un percorso seed non sfoltisce il progetto, rompe un generatore.

```text
src/
  pages/       # routing basato sui file                                 example
               #   robots.txt, site.webmanifest, 404, 500                machinery
  layouts/     # document.astro: guscio (lang, head, tema, router)       machinery
               #   main.astro: header, footer e tracciamento sul guscio  chrome
               #   admin.astro: il pannello dello staff sul guscio       chrome
  components/
    head/      # metadati, icone, manifest, script pre-paint             machinery
    ui/        # design system (cva + cn), zero JS lato client           machinery
               #   panel-image: le foto del pannello, aggancio di gen    machinery
               #   non usate dal template, pronte per i progetti:
               #   badge, breadcrumb, cta-banner, reveal, select         machinery
    forms/     # binder di invio, errori di campo, honeypot, BotID       machinery
    layout/    # header, footer, nav mobile, skip-link                   chrome
               #   chrome.ts: da dove main.astro prende header e footer  config
    contact/   # riferimento svolto: un form dietro un'azione            example
    legal/     # riferimento svolto: una pagina legale                   example
    homepage/  # le sezioni della homepage                               example
    admin/     # i form, le tabelle e i comportamenti del pannello       machinery
  lib/         # logica senza markup — strati foglia (regola sotto)
    seo/       #   json-ld, crawl-policy, manifest                       machinery
               #   crawl-paths: fuori dalla ricerca, sitemap in più      config
    forms/     #   honeypot, honeypot-schema, rate-limit, form-fields    machinery
               #   identity-fields: nome, cognome ed email               machinery
    emails/    #   layout: cornice, escapeHtml, detailRow                chrome
    overlay/   #   trap-focus, scroll-lock                               machinery
    motion/    #   ciclo di vita delle animazioni lato client            machinery
    a11y/      #   route-focus (ripristino del focus dopo lo swap)       machinery
    consent/   #   gate del consenso e CMP iubenda                       machinery
    analytics/ #   GTM dietro il gate, ponte verso dataLayer             machinery
    csp/       #   direttive, hash degli script inline, integrazione     machinery
    legal/     #   documenti legali ospitati (iubenda)                   machinery
    content/   #   lettori di sezioni e voci consapevoli della lingua    machinery
    vendor/    #   client di terze parti (brevo)                         machinery
    db/        #   client Neon e schema Drizzle                          machinery
    admin/     #   openAdminPage e le schede del prodotto                machinery
    schemas/   #   schemi delle content collection                       seed
    panel/     #   pages, collections: i registri del pannello           seed
               #   image-url, route                                      machinery
    site.ts    #   identità del sito, fonte unica                        config
    site-url.ts #  SITE_URL, il ripiego e il sito in prova               machinery
    company.ts #   soggetto giuridico, fonte unica                       config
    utils.ts   #   cn()                                                  machinery
    contact.ts, homepage.ts # i moduli di dominio dell'esempio svolto    seed
  types/       # dichiarazioni ambient di Window per i global del browser machinery
  i18n/        # href, locales, path, route-segments, translate, ui      machinery
               #   strings/<lingua>.ts, segments-by-locale.ts            config
  actions/     # l'azione di contatto; gli handler sono esportati per
               #   nome, così l'orchestrazione è testabile               seed
               #   guards.ts: admitSubmission(), le guardie condivise    machinery
               #   admin/: le azioni del pannello, solo per lo staff     machinery
  emails/      # le email delle azioni, una per modulo                   seed
  content/     # dati delle collection                                   example
  styles/      # tokens.css — la superficie del rebranding               config
               #   light, dark, globals, sources                         machinery
  middleware.ts # X-Robots-Tag, e la CSP dell'HTML reso a richiesta      machinery
test/          # infrastruttura di test, mai inclusa nel bundle          machinery
  stubs/       # i moduli virtuali astro:*, risolti dagli alias di vitest
  helpers/     # fixture e mock condivisi (handler delle azioni)
  pages/       # i test delle rotte di src/pages/, dove Astro li costruirebbe come pagine
  fixtures/    # pagine .astro di prova, che i test rendono con la Container API
  container.ts # helper della Container API per rendere i componenti .astro
  integration/ # i test sul branch Neon della corsa, saltati senza TEST_DATABASE_URL
drizzle/       # le migrazioni, scritte da `pnpm db:generate`                machinery
public/        # asset statici serviti così come sono (favicon, icone del manifest, og-default.png segnaposto)
docs/          # i documenti tecnici del progetto: ROADMAP (milestone, sotto-task, giornate) e
               #   questo file. Brief, decisioni, stima e verbali stanno nel sistema di lavoro,
               #   fuori dal repo; i blueprint delle milestone li porta il plugin `metodo`
  guides/      # riferimenti di pattern per dominio, consultati dagli agenti verticali (sotto)
scripts/       # bootstrap-github, vercel-ignore-build, vercel-build — mai importati da src/
.claude/       # settings.json, i comandi permessi e vietati; agenti, skill e hook
               #   arrivano dal plugin `metodo`
```

### I domini

Percorsi, agente e guida coincidono per costruzione, ed è il percorso a dire chi possiede un file.

**[HARD] Questa tabella esiste qui e in nessun altro posto.** La leggono `/metodo:milestone` per suggerire
un agente per issue, `/metodo:pr` per sceglierlo, e `metodo.md` del plugin per dire quale guida serve:
tutti e tre ci rimandano invece di ricopiarla, perché tre copie da tenere allineate a mano sono tre
copie che divergono.

| Dominio | Percorsi | Agente | Guida |
|---|---|---|---|
| Content collection, schemi Zod, MDX/Markdown, i18n | `src/content/**`, `src/lib/content/**`, `src/lib/schemas/**`, `src/lib/panel/**`, `src/i18n/**` | `content-agent` | `content-collections.md` |
| Componenti, isole interattive, markup e accessibilità | `src/components/**` (non di contenuto), `src/layouts/**`, `src/lib/overlay/**`, `src/lib/a11y/**`, `src/styles/**` | `ui-agent` | `ui-components.md` |
| Meta tag, JSON-LD, sitemap e robots, OG | `src/lib/seo/**`, `src/components/head/**` | `seo-agent` | `seo.md` |
| Form, Astro Action, email | `src/actions/**`, `src/emails/**`, `src/lib/emails/**`, `src/lib/forms/**`, `src/lib/vendor/**` | `forms-agent` | `forms-email.md` |
| Prerender e SSR, immagini, animazioni, bundle | `astro.config.mjs`, `src/lib/motion/**`, `prerender` | `perf-rendering-agent` | `rendering-performance.md` |
| Vercel, variabili d'ambiente, deploy, consenso, CSP | `vercel.json`, `scripts/vercel-ignore-build.sh`, `scripts/vercel-build.sh`, `src/middleware.ts`, `src/lib/csp/**`, `src/lib/consent/**`, `src/lib/analytics/**`, `src/lib/legal/**` | `ops-agent` | `deploy-ops.md` |
| Livello dati, schema e migrazioni, autenticazione | `src/lib/db/**`, `drizzle/**`, `drizzle.config.ts`, `src/lib/auth/**`, `src/pages/api/auth/**` | `general-purpose` | — |
| Nessuno dei precedenti | refactor generico, tooling | `general-purpose` | — |

La regola per un dominio nuovo: **la machinery va nella cartella del suo dominio; la configurazione
trasversale e il seed restano piatti.** E se nasce un dominio, nasce con la sua riga qui.

Cosa resta piatto, e perché non è una svista:

- `site.ts` e `company.ts` sono le due fonti uniche di configurazione, importate da ovunque: una
  cartella aggiungerebbe un salto ai file più letti del repo;
- `utils.ts` è `cn()`, importato da quasi ogni componente;
- `contact.ts`, gli strati dati delle pagine a sezioni come `homepage.ts` e `schemas/` restano piatti
  perché sono `seed`, non perché spostarli costerebbe: i generatori li raggiungono per percorso,
  derivato dal nome della collection, e quei percorsi sono dove atterrano le sezioni di un progetto
  vero. Metterli sotto qualcosa tipo `example/` farebbe scrivere a `pnpm gen:section` del codice di
  progetto dentro una cartella che si chiama come una demo.

**[HARD]** I ruoli sono un aiuto alla lettura, non un confine di import: il codice `example` importa
`machinery` liberamente, e a vincolare la direzione sono le regole di stratificazione della sezione
seguente. Non trasformare un'etichetta in una regola di lint — le etichette descrivono un'intenzione
per una persona, ed è esattamente l'intenzione che un progetto nuovo cambia.

## Stratificazione dei sorgenti

`src/` è il confine di tutto ciò che la build dell'applicazione mette nel bundle: il codice di
runtime non vive mai fuori di lì, gli strumenti non vivono mai dentro. Dentro `src/` le dipendenze
vanno in una direzione sola:

- `lib/` — strati foglia: nessun import dall'albero di rendering (niente `.astro`, niente layout o
  pagine). `site.ts` è la fonte unica dei metadati del sito e dei contenuti della chrome; `motion/`
  possiede il ciclo di vita delle animazioni lato client. Fanno eccezione i due registri del
  pannello, `panel/pages.ts` e `panel/collections.ts`: portano il componente di ogni sezione per il
  canvas di anteprima, quindi sono una zona loro, che importa da `lib/` e da `components/` e che
  nessun'altra zona può importare.
- `components/` consuma `lib/`. `components/layout/` è l'arredo di pagina, guidato interamente da
  `SITE` (nav, CTA, legali, microcopy) e da `COMPANY` (l'identità legale): nessun contenuto fisso.
- `layouts/` compone i componenti nel guscio del documento; `pages/` parla ai layout, mai
  direttamente a `head.astro`.

**[HARD]** Non è solo descritto, è imposto: `boundaries` in `.fallowrc.jsonc` mappa queste zone e
`pnpm run check:deadcode`, dentro `pnpm run ci`, fallisce su un attraversamento. La direzione che conta è quella che la
prosa continuava a perdere: un componente non può risalire dentro un layout. Farlo inverte la
composizione e rende il componente inutilizzabile in qualsiasi altro layout — che è esattamente
come le pagine legali erano andate alla deriva prima che il controllo esistesse.

## I punti di aggancio dei template derivati

Un template derivato, come `ecommerce`, riceve la base con il cherry-pick dei commit di vetrina e
la estende solo nei punti qui sotto. In ognuno aggiunge **in coda**, una voce per riga, così un
allineamento successivo non tocca le righe di vetrina; header e footer sono l'unico punto che si
sostituisce invece di allungarsi. Ogni altra modifica alla base si fa in vetrina, e arriva al
template derivato con il cherry-pick.

- **Azioni**: `src/actions/index.ts` è il solo registro, `server`. Un'azione nuova sta in un suo
  `src/actions/<nome>.ts`, nasce da `defineSafeAction` (`src/lib/forms/action-boundary.ts`, che
  Biome impone al posto del `defineAction` di Astro: `docs/guides/forms-email.md` § Politica d'errore)
  e si registra in coda a `server` (`docs/guides/forms-email.md` § Un form nuovo dietro un'azione).
- **Dizionari di dominio**: i testi di un dominio stanno in `src/i18n/<dominio>/<lingua>.ts`,
  raccolti in `src/i18n/<dominio>/index.ts`, accanto ai dizionari del sito e fuori da `strings/`.
  `useTranslations(locale, domain)` li risolve insieme a quelli del sito
  (`docs/guides/content-collections.md` § Dizionari di dominio).
- **Layout delle email**: `layout`, `detailRow` ed `escapeHtml` stanno in
  `src/lib/emails/layout.ts`. Un'email nuova li importa da un suo modulo di `src/emails/`, come
  `contact.ts` (`docs/guides/forms-email.md` § Rendering delle email).
- **Guscio del documento**: `src/layouts/document.astro` porta `<html>`, la head, il tema,
  `ClientRouter` e il focus dopo la navigazione. Ha lo slot `head`, lo slot del corpo e la prop
  `class` per `<html>`. Un layout nuovo lo compone con il suo arredo, come fa `main.astro`, e rende
  `<main id="main-content" tabindex="-1">`.
- **Header e footer**: `main.astro` li prende da `src/components/layout/chrome.ts`, che nella base
  esporta `Header` e `Footer` da `header.astro` e `footer.astro`. Un template derivato con una
  chrome sua riscrive quelle due righe verso i suoi componenti, e la ricevono tutte le pagine che
  usano `main.astro`, 404 e 500 comprese. All'header `main.astro` passa `heroOverlay`,
  `overlayChrome`, `locales` e `languagePrefetch`, e se quello del derivato non le accetta tutte
  `astro check` si ferma su `main.astro`. La chrome della base resta dov'è, come base del
  cherry-pick, e `.fallowrc.jsonc` la tiene fra gli ingressi: `check:deadcode` non la segnala
  quando nessuno la importa più. Tailwind invece la scansiona ancora, e le sue classi finirebbero
  nel foglio di ogni pagina: insieme a `chrome.ts` il derivato aggiunge in coda a
  `src/styles/sources.css` una riga per file, `@source not "../components/layout/header.astro";`,
  e così per `footer.astro`, `mobile-nav.astro`, `language-switcher.astro` e `nav-link.astro`.
  `skip-link.astro` e `company-address.astro` restano nella scansione: li montano anche
  `main.astro` e `contact-details.astro`.
- **CSP a richiesta**: `src/middleware.ts` scrive la policy nell'HTML di ogni pagina con
  `prerender = false`, sugli script che porta. Una pagina nuova non aggiunge niente
  (`docs/guides/deploy-ops.md` § Content-Security-Policy).
- **Origini della CSP**: `BASE` in `src/lib/csp/directives.ts` ha una voce per riga, sotto un
  `biome-ignore format`. Un fornitore nuovo aggiunge le sue origini in coda alla direttiva che gli
  serve, e una direttiva nuova va in coda a `BASE`
  (`docs/guides/deploy-ops.md` § Content-Security-Policy).
- **Liste di configurazione**: `features` in `officina.config.ts`, `coverage.include` e `astroTests`
  in `vitest.config.ts` hanno una voce per riga. `coverage.include` porta un `biome-ignore format`,
  perché Biome riporta su una riga un array che ci sta. In `astroTests` un template derivato aggiunge
  in coda la cartella di un test che importa un `.astro` fuori da quelle della base.
- **Politica di scansione**: `ROBOTS_DISALLOWED_PATHS` e `NOINDEX_PATHS` stanno da sole in
  `src/lib/seo/crawl-paths.ts`, una voce per riga sotto un `biome-ignore format`, così un file che
  cresce con le voci non porta sopra la soglia di `check:comments --strict` i commenti della
  politica, che restano in `crawl-policy.ts`. Un template derivato vi aggiunge in coda i percorsi che restano fuori dalla ricerca, come l'accesso, il
  back-office o le pagine non ancora tradotte, e il resto li segue senza altre modifiche: da
  `ROBOTS_DISALLOWED_PATHS` la sitemap e `robots.txt`, da `NOINDEX_PATHS` la sitemap, il meta
  `noindex`, gli hreflang e `X-Robots-Tag` (`docs/guides/seo.md` § Sitemap e robots).
- **Sitemap aggiuntive**: `CUSTOM_SITEMAP_PATHS` sta in `src/lib/seo/crawl-paths.ts`, con la stessa
  forma delle due liste della politica di scansione. Un template derivato vi aggiunge in coda il
  percorso di una sitemap che emette da una sua rotta, come quella delle schede di un catalogo rese
  a richiesta. `astro.config.mjs` lo risolve su `SITE.url` con `customSitemapUrls()` e lo passa a
  `customSitemaps`, e `sitemap-index.xml`, che `robots.txt` annuncia, lo elenca accanto alle sitemap
  generate (`docs/guides/seo.md` § Sitemap e robots).

## Primitive di interfaccia — niente React o Radix nello scaffold di base

`src/components/ui/` contiene primitive `.astro` native (button, badge, alert, card, input,
textarea) costruite con le varianti di `cva` e `cn()`: la forma dell'API di shadcn con zero runtime
lato client. È una scelta: sui progetti veri l'attrito di shadcn su Astro veniva specificamente dai
componenti Radix *con stato e basati su portali* dentro le isole, non dallo strato di presentazione.

Se un progetto ha davvero bisogno di un componente con stato (Dialog, Calendar, Accordion), tirare
dentro React e Radix **per quella singola isola** va bene — tenendo a mente questi modi di fallire
già noti, incontrati in produzione e da non riscoprire:

- usa `client:idle`, non `client:visible`, per il contenuto di un portale che da chiuso ha
  dimensione zero: un Dialog chiuso non interseca mai niente, quindi `client:visible` non lo idrata;
- la CSP di Astro ha bisogno di `unsafe-inline` in `style-src` (o della via d'uscita
  `styleDirective`) per gli stili che Radix inietta a runtime;
- le isole non condividono stato: il ponte fra markup statico e isola si fa esplicitamente con
  attributi `data-*`.

## Pianificazione e agenti verticali

Le milestone si seminano come issue GitHub (`/metodo:milestone`) e si implementano una issue alla volta
(`/metodo:pr <numero-issue>`) grazie agli agenti verticali del plugin `metodo` — vedi la sezione «Pianificazione e
agenti verticali» di `metodo.md`, nel plugin.

## Il livello dati

`getDb()` di `src/lib/db/client.ts` apre il client alla prima chiamata, con `DATABASE_URL`, l'indirizzo
con pooling, e senza quella si ferma invece di restituire un client rotto. Lo schema sta in
`src/lib/db/schema/`, un file per area, riuniti in `schema` da `index.ts`; nel template ci sono le
tabelle dell'autenticazione, in `auth.ts`, quelle del catalogo e quelle degli ordini, e le altre
arrivano con le funzionalità che le chiedono.

Il catalogo:

- **Prodotti e varianti** (`catalog.ts`): un prodotto ha un codice unico, nasce non pubblicato e ha
  i testi per lingua, con lo slug unico dentro la lingua. Le varianti incrociano due assi
  facoltativi, taglia e colore, e una combinazione esiste una volta sola anche con un asse assente;
  ognuna ha uno SKU unico. Un prodotto senza assi ha una variante sola.
- **Listini e prezzi** (`pricing.ts`): un prezzo è un importo in centesimi di una variante su un
  listino, nella valuta del listino. Un solo listino è quello di default, e un cliente può averne uno
  suo, che `resolvePriceList()` preferisce al default.
- **Categorie** (`taxonomy.ts`): codice, testi per lingua con lo slug unico dentro la lingua, e i
  collegamenti ordinati con i prodotti.
- **Misure** (`measurement.ts`): valori in millimetri per prodotto, per taglia o per tutte, dei tipi
  di `MEASUREMENT_KINDS`, che il vincolo della tabella ripete.

Gli ordini:

- **Ordini** (`orders.ts`): un ordine nasce completo, con il numero da una sequenza, l'email, la
  lingua, l'indirizzo di spedizione, quello di fatturazione tutto o niente, e gli importi in
  centesimi, con merce più spedizione uguale al totale. Le righe tengono SKU, nome e prezzo della
  vendita, e sopravvivono alla variante.
- **Stati e transizioni**: `preparing → shipped → delivered`, con le coppie ammesse in
  `ORDER_TRANSITIONS`, che il vincolo di `order_transition` ripete; ogni passaggio scrive chi l'ha
  fatto, nella stessa istruzione che cambia lo stato (`order-write.ts`). Uno spedito ha corriere e
  codice di tracking.
- **Corrieri** (`shipping.ts`): codice unico, nome e indirizzo di tracking https con `{codice}`,
  che `src/lib/shipping/tracking.ts` trasforma nel link della spedizione.

Gli ordini li scrive il checkout del progetto: carrello, checkout, pagamenti, IVA e gli stati che ne
dipendono, come `held`, `refunded` e `declined`, restano ai progetti.

Letture e scritture stanno in `src/lib/db/`, un modulo per area, e ricevono il client come
argomento. Restano ai progetti le scelte del cliente: giacenze e magazzini, mercati, integrazioni
con un gestionale, spedizioni (peso, imballo, spedizione gratuita), attributi, immagini e contenuti
di prodotto.

Le migrazioni stanno in `drizzle/`, scritte da `pnpm db:generate`, e le applica `pnpm db:migrate`
con l'indirizzo diretto, `DATABASE_URL_UNPOOLED`, che `drizzle.config.ts` preferisce a quello con
pooling.

- **Dove girano.** In CI le applica `actions/ci` di officina al branch Neon della corsa, figlio del
  branch vuoto `test`, che `ci.yml` crea prima dell'action e cancella alla fine; al deploy le
  applica `actions/deploy` alla produzione, con il segreto `PRODUCTION_DATABASE_URL`
  dell'environment `production`, prima della build. Le PR da fork e di Dependabot non ricevono
  `NEON_API_KEY`: il branch non nasce, e i test d'integrazione si saltano. Ogni deploy di preview
  ha un branch suo, figlio del branch di produzione, che l'integrazione di Neon su Vercel crea e
  passa al deploy con `DATABASE_URL` e `DATABASE_URL_UNPOOLED`: lo migra `scripts/vercel-build.sh`,
  lanciato dall'Override del Build Command, prima di `astro build` e solo con `VERCEL_ENV=preview`,
  perché lo stesso Override arriva a `vercel build --prod` del deploy, dove la produzione è già
  migrata. Così ogni migrazione si prova sui dati della produzione prima della release, e quei dati,
  personali compresi, arrivano a ogni preview: prima che la produzione ne porti, le preview restano
  dietro la Deployment Protection di Vercel.
- **Lo schema non torna indietro.** Un rollback promuove un deployment vecchio, ma le migrazioni
  applicate restano: ogni migrazione deve reggere il codice già in produzione, e una colonna si
  toglie solo quando nessun deployment che si potrebbe promuovere la legge più. È la regola
  «Migrazioni compatibili con la produzione» del README di officina.
- **Un tempo massimo.** Ogni migrazione comincia con `SET LOCAL lock_timeout`, che
  `pnpm db:generate` non scrive e che `src/lib/db/schema/index.test.ts` pretende: una migrazione che
  aspetta un lock ferma, finché non lo ottiene, le query di produzione su quella tabella. Il job di
  deploy ha il suo `timeout-minutes`.

Le prove stanno su tre livelli, e nessuno sostituisce gli altri: `src/lib/db/client.test.ts` con il
driver finto, `src/lib/db/schema/index.test.ts` sulla forma dello schema e delle migrazioni, senza
database, e `test/integration/` contro il branch della corsa, con l'indirizzo in
`TEST_DATABASE_URL`. `pnpm test:integration` lancia solo questi ultimi, ed è lo script che il
percorso del gate di officina pretende per saltare in CI la suite intera.

## L'autenticazione

`getAuth()` di `src/lib/auth/server.ts` costruisce Better Auth alla prima chiamata, con
`drizzleAdapter` sulle quattro tabelle di `src/lib/db/schema/auth.ts`, e
`src/pages/api/auth/[...all].ts` gli passa ogni richiesta sotto `/api/auth/`, resa a richiesta.
Prima la filtra `src/lib/auth/request-screen.ts`: l'iscrizione, il nuovo invio della verifica e la
richiesta del link di reimpostazione hanno il honeypot e il rate limit dei form, e una richiesta
scartata riceve la stessa risposta di una accolta.

- **Il ruolo.** `user.role` è uno di `ROLES` in `src/lib/auth/roles.ts`, `staff` o `customer`.
  L'iscrizione non lo scrive: Better Auth lo dichiara con `input: false`, e un `role` nel corpo
  della richiesta viene ignorato. Ogni utente nasce `customer`; un altro ruolo lo assegna lo staff,
  con una scrittura sul database, finché il pannello non ne avrà una sua.
- **La guardia.** `requireRole()` di `src/lib/auth/guard.ts` protegge una pagina resa a richiesta:
  un visitatore senza sessione va a `/accedi`, con il percorso di partenza in `next`, e un ruolo
  fuori dall'elenco riceve 403. `assertRole()` protegge un'azione, e solleva `UNAUTHORIZED` o
  `FORBIDDEN` con i testi del dizionario `src/i18n/account/`.
- **Le pagine.** `/accedi` porta l'accesso e l'iscrizione, `/reimposta-password` la richiesta del
  link e, con il `token` che il link porta, la password nuova; i componenti stanno in
  `src/components/account/`, e i form parlano con `/api/auth/` da `account-behavior.ts`. Sono rese
  a richiesta, quindi fuori da `ClientRouter` e con la CSP dei soli loro script
  (`docs/guides/deploy-ops.md` § Content-Security-Policy), e `pnpm smoke:prod` le visita come ogni
  pagina con `prerender = false`; stanno in `NOINDEX_PATHS`. Il ritorno dopo l'accesso, e dopo la
  conferma dell'email, è il `next` di `requireRole()` passato da `safeNextPath()` di
  `src/lib/auth/next-path.ts`: un indirizzo esterno, un protocollo relativo o un percorso che il
  parser normalizza in `//` lasciano la home.
- **La reimpostazione.** La mail sta accanto a quella di verifica e parte allo stesso modo; il link
  vale un'ora, una volta sola, e la password nuova chiude ogni sessione aperta. A chi chiede il link
  la pagina risponde uguale che l'indirizzo esista o no.
- **La verifica dell'email.** Nessuna sessione si apre prima: un accesso con l'email non
  verificata la rimanda. La mail sta in `src/lib/auth/account-email.ts`, sul layout di
  `src/lib/emails/layout.ts`, e non in `src/emails/`: la chiama Better Auth da `src/lib/`, che
  § Stratificazione dei sorgenti tiene foglia. Parte con Brevo dopo la risposta, con `waitUntil` di
  `@vercel/functions`: rispondere dopo l'invio direbbe, con il tempo, quali email sono registrate.
- **Il segreto.** `BETTER_AUTH_SECRET` firma le sessioni. In produzione `authSecret()` rifiuta un
  segreto sotto i 32 caratteri, dove Better Auth si limita a un avviso, e su Vercel la variabile si
  crea Config (`README.md` § Alla creazione).
- **Le origini.** Better Auth accetta solo le richieste da `SITE_URL` e dagli host del deploy
  Vercel, `VERCEL_URL`, `VERCEL_BRANCH_URL` e `VERCEL_PROJECT_PRODUCTION_URL`; in sviluppo anche
  dall'origine della richiesta, su qualunque porta.

Le prove: i test di unità accanto a ogni modulo, `src/lib/db/schema/auth.test.ts` che confronta le
tabelle con quelle che Better Auth si aspetta, e `test/integration/auth.test.ts`, che sul branch
della corsa iscrive un utente con `role: 'staff'` nel corpo e trova un `customer` senza sessione.

## Il pannello

Il back-office dello staff sta sotto `/admin`, su `src/layouts/admin.astro`, che compone il guscio
del documento con la sua barra laterale: le sezioni, l'utente e l'uscita, che passa da
`bindAccount()` di `src/components/account/account-behavior.ts` come nelle pagine di accesso. Le
pagine sono rese a richiesta e cominciano con `openAdminPage()` di `src/lib/admin/admin-page.ts`,
che passa da `requireRole(request, ['staff'])`; `/admin` rimanda ai prodotti, e il sottoalbero sta
in `NOINDEX_PATHS`. I percorsi delle sezioni stanno in `src/lib/admin/paths.ts`.

Non è il pannello dei contenuti, `/pannello`, che arriva da vetrina (§ Stack): quello cambia testi e
foto del sito con una PR, questo scrive catalogo e ordini nel database, e ognuno ha il suo accesso.

- **Prodotti** (`/admin/prodotti`): l'elenco, con il filtro dei prodotti a cui manca il testo in una
  lingua, la creazione e la scheda, divisa in Dati, Categorie, Taglie e colori, Misure e Prezzi
  (`src/lib/admin/product-tabs.ts`). Prezzi è la griglia delle varianti su un listino scelto, con lo
  SKU e il prezzo di ogni combinazione.
- **Categorie** (`/admin/categorie`): la creazione, con codice e ordine, poi i testi per lingua.
- **Listini** (`/admin/listini`): la creazione, il codice e la valuta, che non cambia più quando il
  listino ha prezzi, il predefinito e la cancellazione di un listino vuoto e non assegnato.
- **Ordini** (`/admin/ordini`): l'elenco filtrato per stato e la scheda, con cliente, indirizzi,
  righe e importi, la spedizione, la sua correzione, la consegna e lo storico.
- **Corrieri** (`/admin/corrieri`): la creazione, con il codice che poi non cambia, il nome e
  l'indirizzo di tracking.

Le azioni stanno in `src/actions/admin/`, registrate come `admin` in coda a `server`, e nascono da
`defineAdminAction()` di `boundary.ts`, che aggiunge da sé la `locale`. Ogni handler comincia da
`assertRole(request, ['staff'])`: la guardia della pagina non protegge l'azione, che si chiama anche
da fuori. Gli schemi stanno accanto, in `*-input.ts`, e i loro messaggi, come ogni testo del
pannello, nel dizionario di dominio `src/i18n/admin/`. I form parlano con le azioni dagli script dei
loro componenti in `src/components/admin/` e, salvato, ricaricano la pagina con `?salvato`.

Uno scrittore di `src/lib/db/` che può urtare un vincolo risponde con un esito invece di lasciar
risalire l'errore: `'code-taken'`, `'slug-taken'`, `'sku-taken'`, `'not-found'`. Dove un'istruzione
sola può guardare prima, come `takenSlugs` delle categorie, lo fa; in un `db.batch`, che è una
transazione, l'esito si legge dall'errore di Postgres con `outcomeOf()` di `violations.ts`, che
conosce i vincoli per nome e rilancia quelli che lo scrittore non nomina. L'azione traduce l'esito
in `CONFLICT` o `NOT_FOUND` con un testo del dizionario, e il pannello mostra il testo di tutti e
due; ogni altro errore resta il 500 generico di `guardHandler`.

Restano ai progetti le giacenze, le foto, i contenuti e i prodotti correlati della scheda, le
impostazioni del negozio e la gestione degli utenti: un ruolo `staff` si assegna ancora sul
database.
