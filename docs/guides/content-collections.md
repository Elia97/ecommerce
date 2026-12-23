# Content collection

## Scegliere l'archetipo

Tre forme, e si sceglie dalla struttura del contenuto, non dal suo argomento.

- **Singleton diviso in sezioni** — una pagina sola costruita da blocchi eterogenei. Lo schema è una
  `z.discriminatedUnion` su un campo `section`, un file per sezione, dietro una funzione di accesso
  dedicata (`get<Nome>Sections(locale?)`) che assembla la pagina. Non si replica a mano: la crea
  `pnpm gen:collection` rispondendo sì alla pagina a sezioni, e `pnpm gen:section` le aggiunge
  sezioni. La homepage qui sotto è la prima.
- **Piatta a schema condiviso** — molte voci che condividono UNA sola forma di schema, ognuna una
  pagina o un record completo. Si leggono direttamente, con chiave sul `generateId` del file (lo
  slug) e senza uno strato di accesso ai dati per collection: `getCollection` per il listing, e
  `loadLocalizedEntry(collection, id, locale)` di `src/lib/content/localized-entry.ts` per una voce
  sola, cercata nella cartella della sua lingua. Il percorso lista → dettaglio completo (schema,
  listing, `[slug]`, SEO) è il blueprint `content-section` del plugin `metodo`, e il percorso
  visibile lo rende `Breadcrumb` di `src/components/ui/breadcrumb/`.
- **Documento** (`gen:collection` in modalità documento) — l'unica forma con un `body` renderizzabile
  (MDX o MD). Il frontmatter è uno schema piatto come nella forma a schema condiviso; il corpo si
  rende con `render(entry)` → `<Content />`.

Regola di decisione: si tira in ballo una **collection dedicata solo quando ci sono molte voci
intercambiabili**. Un blocco fisso e unico su una pagina singleton è una **sezione**, non una
collection: non montarne una per lui.

## Homepage: singleton diviso in sezioni

- Un `.yml` per sezione sotto `src/content/homepage/` (forma DATI: solo `entry.data`, nessun corpo
  renderizzabile). Lo schema è una `z.discriminatedUnion` sul campo `section`
  (`src/lib/schemas/homepage/index.ts`), un file di schema per sezione (`hero.ts`, …), e le
  primitive condivise in `src/lib/schemas/common.ts`.
- L'accesso passa SOLO da `getHomepageSections(locale?)` in `src/lib/homepage.ts`, mai da
  `getCollection('homepage')` chiamato direttamente da una pagina. La catena della fonte unica è
  schema Zod → `CollectionEntry<'homepage'>['data']` → `SectionedPage<'homepage'>` di
  `src/lib/content/localized-sections.ts`, esportato come `HomepageSections` → Props del componente
  (`type Props = HomepageSections['hero']`), così una modifica allo schema si propaga ai tipi dei
  componenti senza una riga di duplicazione scritta a mano.
- I componenti di sezione vivono in `src/components/homepage/`, uno per sezione, e si agganciano in
  `src/pages/index.astro`.
- Ogni altra pagina a sezioni ha la stessa forma, con i nomi derivati da quello della collection:
  `src/lib/schemas/<nome>/index.ts` con `<nome>CollectionSchema`, `src/lib/<nome>.ts` con
  `get<Nome>Sections` e `<Nome>Sections`, i contenuti in `src/content/<nome>/`, i componenti in
  `src/components/<nome>/`, e i marcatori `@gen:<nome>-*` nella pagina, che può stare a qualunque
  percorso sotto `src/pages/`.

## Disposizione per lingua (segue la decisione sul routing i18n nativo)

- Il contenuto nella lingua di default è PIATTO: `src/content/homepage/hero.yml` (id della voce:
  `hero`). Le lingue in più vanno in una sottocartella, `src/content/homepage/<lingua>/hero.yml`
  (per l'inglese l'id diventa `en/hero`). Aggiungere una lingua è puramente additivo: i file della lingua di default non si
  spostano mai.
- `getHomepageSections()` ricade su `DEFAULT_LOCALE` di `src/lib/site.ts`; dalle pagine si passa
  `Astro.currentLocale`. Le voci lette con `loadLocalizedEntry()` seguono la stessa disposizione, e
  come per le sezioni una voce della lingua di default finita nella cartella di quella lingua ferma il
  build.

## Dizionari di dominio

I testi dell'interfaccia stanno nei dizionari del sito, `src/i18n/strings/<lingua>.ts`, registrati
in `src/i18n/ui.ts`. Quelli di un dominio che un template derivato aggiunge, come l'accesso o il
pannello, stanno in `src/i18n/<dominio>/<lingua>.ts`, e non in `strings/`: lì `gen:page` scrive le
chiavi delle pagine, e officina legge ogni file come il dizionario di una lingua. Ogni file esporta
`const <lingua> = { … } as const`, come quelli del sito, e `src/i18n/<dominio>/index.ts` li registra:

```ts
import type { DomainDictionaries } from '@/i18n/translate'

import { it } from './it'

export const account = { it } satisfies DomainDictionaries<keyof typeof it>
```

- `useTranslations(Astro.currentLocale, account)` risolve le chiavi del dominio accanto a quelle del
  sito, con la stessa ricaduta sulla lingua di default. Un traduttore porta un dominio solo: un
  componente che ne usa due chiama `useTranslations` una volta per ciascuno.
- Il compilatore pretende un dizionario per ogni lingua registrata in `ui.ts`, le stesse chiavi in
  ogni lingua e nessuna chiave del sito, perché un dominio aggiunge testi e non riscrive quelli del
  sito. Una lingua nuova registrata in `ui.ts` ferma il type-check finché ogni dominio non ha il suo
  dizionario.
- Le sottocartelle di `src/i18n/` portano solo dizionari, e `vitest.config.ts` le tiene fuori dalla
  copertura come dati: il codice di `src/i18n/` sta al primo livello.

## Il contratto del fallire rumorosamente

- Una sezione dichiarata nell'oggetto di ritorno di `get<Nome>Sections` ma senza il suo file di
  contenuto solleva un errore in fase di build (`pick()`), così un file dimenticato rompe la CI
  invece di spedire una pagina rotta. Lo stesso errore copre le sezioni duplicate dentro una lingua
  e i file della lingua di default finiti per sbaglio in una cartella di lingua. Una sezione
  dell'unione che manca dall'oggetto di ritorno la ferma `astro check`, perché `SectionedPage`
  vuole una chiave per ogni sezione.
- La garanzia in fase di build regge perché ogni consumatore di `get<Nome>Sections` è
  prerenderizzato (il default). Un consumatore che si fosse sfilato con `prerender = false`
  trasformerebbe questi errori in 500 a runtime: le pagine a sezioni restano prerenderizzate.
- **Non togliere il `generateId` personalizzato delle collection a sezioni**: quello di default
  slugifica i segmenti e onora una chiave `slug` nello YAML, il che fa atterrare il contenuto in
  silenzio nella lingua sbagliata (le ragioni sono fissate accanto al loader in
  `src/content.config.ts`). È specifico dell'archetipo e non una regola di casa: `gen:collection` lo
  emette per una collection **dati** o **a sezioni**, che si rileggono per cartella di lingua, e lascia di
  proposito quello di default per una collection **documento**, il cui id diventa lo slug della
  rotta e che quindi *vuole* la slugificazione e uno `slug` nel frontmatter.
- **[HARD] Gli schemi di contenuto usano `z.strictObject`, mai `z.object`.** Un oggetto normale
  scarta le chiavi sconosciute, quindi un campo scritto male o rinominato sparisce dalla pagina con
  la build verde: è l'unico guasto di contenuto che gli errori qui sopra non prendono, ed è proprio
  quello che produce davvero chi scrive i contenuti senza essere tecnico. La strettezza sopravvive a
  `z.discriminatedUnion`, è fissata in `src/lib/schemas/homepage/hero.test.ts`, e i template di
  entrambi i generatori la emettono.
- **Trappola della cache locale (verificata)**: con lo store del content layer già caldo, cancellare
  un file di contenuto può NON far fallire una `pnpm run build` in locale, perché la voce vecchia
  arriva da `node_modules/.astro/data-store.json`. La CI è sempre fredda, quindi lì la garanzia
  regge. Se una build locale si comporta in modo sospetto dopo aver aggiunto o tolto file di
  contenuto, svuota `node_modules/.astro` (e `.astro/`).

## Collection piatte a schema condiviso

- Le sotto-sezioni oltre la prima e l'ultima si rendono **facoltative**, così una voce più leggera
  (per esempio una pagina indice che riusa solo il blocco d'apertura e la chiamata all'azione
  finale) valida contro lo stesso schema senza portarsi dietro blocchi centrali vuoti.
- Uno strato sottile di accesso ai dati si aggiunge **solo** quando entra in gioco un filtro di
  visibilità, e allora ci passano sia il listing sia il dettaglio (vedi *Regole di dominio
  testabili*).

## Collection di documenti (MDX e MD)

L'unico archetipo con un `body` renderizzabile. Si impalca con `gen:collection` in modalità
documento e poi si sistema a mano: il generatore fissa un glob `**/*.md` e una regex `generateId`
corrispondente.

- **MDX richiede modifiche in più.** Dopo la generazione, cambia il glob e la regex di `generateId`
  in `**/*.mdx` e `\.(mdx)$` dentro `content.config.ts`, e registra l'integrazione `@astrojs/mdx` in
  `astro.config.mjs`. Se l'integrazione manca, la build fallisce con un errore di **estensione non
  riconosciuta** e non con un errore di schema: non metterti a debuggare lo schema.
- **Rendere il corpo.** Su una rotta di dettaglio prerenderizzata (un `getStaticPaths` che enumera
  le voci), `const { Content } = await render(entry)` (`render` da `astro:content`, la Content Layer
  API) restituisce un `<Content />` per il corpo. Un documento legale scritto in una collection si
  veste come quelli di iubenda: il contenitore di `<Content />` prende `legalProseClass` da
  `@/components/legal/legal-prose`, la stessa tipografia di `legal-doc.astro`, invece di
  ricopiarne le classi.
- **`{…}` in MDX è JavaScript.** Qualunque marcatore di redazione (un suggerimento di layout su un
  titolo, la dimensione di un'immagine, …) va in **testo semplice**, mai come `{.classe}`, che viene
  letto come espressione JS e rompe la build.
- **I plugin del processore e di rehype non si ricaricano a caldo.** Sono importati dalla
  configurazione (`markdown.processor: unified({ rehypePlugins: [...] })`, l'API non deprecata),
  quindi modificare un plugin locale richiede il **riavvio del server di sviluppo**: la pagina non
  riflette la modifica al salvataggio.
- **La bozza è un 404 gratis.** Se il filtro di visibilità (sotto) toglie le bozze da
  `getStaticPaths` in una build di produzione e non c'è nessun `fallback`, gli slug delle bozze non
  vengono mai generati e a servirli è il `404.astro` nativo di Astro. Zero codice di 404 scritto a
  mano: una rotta mai enumerata in produzione semplicemente non viene costruita. Lo stesso contratto
  copre la sitemap — vengono emesse solo le rotte prerenderizzate, quindi l'URL di una bozza non
  costruita non può trapelare (nessun `filter` necessario).

## Listing paginati (quando un progetto ne aggiunge uno)

Un archivio pagina con `paginate()` da `getStaticPaths`, e una faccetta (categoria, tag, anno) è
**un altro insieme di rotte generate**, mai un filtro lato client. Sotto `output: 'static'` niente
altro sopravvive alla paginazione: uno script che filtra la pagina corrente perde in silenzio le
voci della seconda pagina, e con loro tutto quello che sta oltre la prima esce dall'indice.

- **La prima pagina non ha segmento di pagina.** `[...page].astro` emette `/news`, mai `/news/1`, e
  il canonical deve seguirlo (`currentPage === 1` → il percorso nudo). Qualunque cosa legga le rotte
  come pattern deve ammettere il segmento finale **vuoto**: il budget di bundle di
  `@elia97/officina` lo fa, e un test del pacchetto lo fissa, perché senza quello un archivio di una
  pagina sola verrebbe riportato come una rotta che non ha emesso niente.
- **Non annotare il tipo di ritorno.** Restituisci `paginate(...)` così com'è: `PaginateFunction`
  porta `page: Page<T>` più le tue prop fino ad `Astro.props`, e un'annotazione
  `GetStaticPathsResult` cancella entrambe — a quel punto la rotta vede `unknown`.
- **`page.url.prev` e `page.url.next` portano già il prefisso di lingua**, essendo costruiti dalla
  rotta in cui il file si trova: i link di paginazione non hanno bisogno di `localizedHref()`.
- **Un guscio, N rotte.** Indice e faccetta rendono la stessa pagina con una fetta diversa, quindi
  il markup vive in un componente solo e ogni file di rotta è un `getStaticPaths` più il montaggio.
  Le copie di una pagina di listing divergono.
- **Una faccetta genera solo i valori davvero in uso**, altrimenti il filtro offre link a pagine
  vuote; un valore per cui l'interfaccia non ha un'etichetta si scarta, non si stampa grezzo.
- Il miglioramento lato client (un feed infinito che accoda la pagina successiva) sta **sopra** le
  rotte generate e non le sostituisce mai: senza lo script lo stesso elemento resta un link vero, ed
  è quello che i crawler seguono.

## Regole di dominio testabili

Ogni predicato con dei rami (visibilità delle bozze, filtri legati all'ambiente, …) si **estrae in
un modulo puro** che riceve l'ambiente come parametro — `isPublished(entry, isProd)`, non una
funzione che legge `import.meta.env` al suo interno. Due proprietà lo rendono testabile:

- **riceve** l'ambiente, quindi un test fissa sia produzione sia sviluppo senza toccare i global;
- **non** importa `astro:content`, quindi il test lo importa direttamente senza nessuna collection
  da simulare — la stessa ragione per cui la logica SEO della head sta in un `.ts` normale accanto
  al componente `.astro`.

Ogni consumatore passa da **un solo** helper condiviso (filtro del listing, `getStaticPaths` del
dettaglio, tutto quello che sta a valle), così la regola non può divergere fra i punti di chiamata.

## Convenzioni sulla forma degli schemi

- **Campi guidati da stringa → schema lasco.** Per un campo che seleziona per nome un'opzione di un
  componente (`icon`, `variant`, …) si usa un `z.string()` semplice, mai `z.enum`. La mappa
  nome→valore e la sua type guard vivono nel **componente**; un valore sconosciuto degrada a un
  **nulla di fatto** (non rende niente, o rende un default), mai a un errore di build. Lo schema
  resta stabile mentre l'insieme delle opzioni evolve: aggiungere o rinominare un'opzione tocca solo
  la mappa del componente, e il contenuto rimasto sul nome vecchio fallisce in modo morbido.
- **Un bottone solo si annida sotto `action`, non sotto `cta`.** Un blocco già chiamato col suo
  scopo altrimenti si legge `cta.cta`; `action` toglie la balbuzie. Vale per qualunque blocco che
  avvolga una singola chiamata all'azione, in entrambi gli archetipi.

## Il pannello dei contenuti

Il cliente aggiorna testi, immagini e liste da solo, in `/pannello`: è `@elia97/pannello`, una
dipendenza del sito, con il README che ne descrive per intero accesso, moduli, immagini e
salvataggio. Qui sta ciò che il sito porta dal suo lato.

- **I due registri.** `src/lib/panel/pages.ts` elenca le pagine a sezioni, con
  `definePanelPages`: per ogni sezione il titolo nel menu, il file del contenuto nella lingua di
  default, lo schema e il componente che la rende. `src/lib/panel/collections.ts` elenca le
  collection di dati e di documenti, con `definePanelCollections`: cartella, formato `yaml` o
  `markdown` e schema, con un componente facoltativo per il canvas. Li legge
  l'integrazione in `astro.config.mjs`, e li scrivono i generatori (§ Punti di iniezione): a mano si
  tocca solo il titolo che il generatore ha dedotto dal nome.
- **Le etichette.** Il modulo nasce dallo schema, e ogni campo che chi scrive vede porta
  `.meta({ label })`, in italiano: un campo senza etichetta compare con il nome della chiave. Un
  testo lungo prende `widget: 'textarea'`, un suggerimento `hint`. Il discriminante `section` non si
  etichetta, perché il pannello non lo mostra. Un messaggio d'errore scritto nello schema arriva a
  chi scrive così com'è: va scritto per lui, in italiano.
- **Le immagini.** Uno schema di contenuto usa `imageSchema()` e `backgroundSchema()` del pacchetto,
  mai `image()` di Astro, che accetta solo file locali e che il pannello non sa compilare. `src` è
  un indirizzo di Cloudinary o un percorso del sito che comincia con `/`, e il componente lo rende
  con `src/components/ui/panel-image.astro` (`docs/guides/rendering-performance.md` § Immagini).
- **Il canvas di anteprima.** Accanto al modulo il pannello mostra la sezione com'è sul sito, e la
  aggiorna mentre si scrive: è un iframe su `/pannello/anteprima`, che rende il `component` del
  registro dentro il `layout` dato all'integrazione, `src/layouts/document.astro`, il guscio senza
  header, footer e tracciamento. Una sezione registrata senza `component` resta senza canvas, e il
  test dei registri la ferma. Nel canvas i testi portano in coda il nome del campo in caratteri
  invisibili: un componente non confronta un testo libero con un valore fisso, per quello lo schema
  ha `z.enum`. L'iframe lo ammettono la CSP e un'eccezione di `vercel.json` (`deploy-ops.md`
  § Content-Security-Policy).
- **Le Action** si registrano in `src/actions/index.ts` con la chiave `panel`, che la pagina del
  pannello chiama per nome.
- **Fuori dall'indice.** `/pannello` sta in `NOINDEX_PATHS` di `src/lib/seo/crawl-paths.ts`, quindi
  fuori dalla sitemap e con `X-Robots-Tag` sulle sue risposte; non sta in `robots.txt`, che lo
  annuncerebbe a chiunque lo legga. La sua CSP, scritta dal middleware, ammette
  `https://api.cloudinary.com` fra le connessioni e `'self'` fra gli iframe, che le altre pagine non
  hanno.

### Le variabili e la GitHub App di un sito

Le variabili stanno nello schema `env` di `astro.config.mjs`, tutte segrete e facoltative: senza,
il pannello resta spento, e da fuori risponde 403. Il pacchetto le legge da `process.env`, e il
loro significato sta nel suo README.

| Che cosa accende | Variabili |
|---|---|
| l'accesso con il link via email | `PANEL_SESSION_SECRET` (`openssl rand -base64 32`), `PANEL_ALLOWED_EMAILS`, `PANEL_EMAIL_FROM`, più `BREVO_API_KEY` del form di contatto |
| il caricamento delle foto | `CLOUDINARY_URL`, dall'account Cloudinary del committente |
| il salvataggio fuori da `astro dev` | `PANEL_GITHUB_APP_ID`, `PANEL_GITHUB_INSTALLATION_ID`, `PANEL_GITHUB_PRIVATE_KEY` (o `PANEL_GITHUB_PRIVATE_KEY_PATH` in locale), `PANEL_GITHUB_REPO`; `PANEL_BASE_BRANCH` e `PANEL_CONTENT_BRANCH` solo se diversi da `main` e `content/pannello` |

Con `astro dev` e senza la App il pannello scrive sui file del sito, da loopback: è il modo di
provarlo in locale. In produzione salva con una **GitHub App del sito**, una per sito, creata
dall'account che possiede la repo:

1. *Settings → Developer settings → GitHub Apps → New GitHub App*, con il nome del sito, senza
   webhook e installabile solo da quell'account.
2. Permessi sulla repo: **Contents** e **Pull requests** in lettura e scrittura, **Deployments** in
   lettura, per il link all'anteprima di Vercel. Nient'altro.
3. Una chiave privata, generata dalla pagina della App: il `.pem` va in `PANEL_GITHUB_PRIVATE_KEY`,
   con gli a capo scritti `\n`, e non si conserva altrove.
4. L'installazione sulla sola repo del sito: il numero in fondo all'indirizzo della pagina
   dell'installazione è `PANEL_GITHUB_INSTALLATION_ID`, l'*App ID* della pagina della App è
   `PANEL_GITHUB_APP_ID`.
5. Le variabili su Vercel, in produzione e nelle preview, come **Config**, e in `.env.example` i
   loro nomi (`deploy-ops.md` § Variabili d'ambiente).
6. La creazione dei deployment di GitHub accesa sul progetto Vercel,
   `gitProviderOptions.createDeployments` a `enabled`: il pannello trova il link all'anteprima nei
   deployment del commit, e con l'opzione spenta Vercel scrive soltanto lo stato del commit, così
   il link non compare mai. Non si dichiara in `vercel.json`: la accende il passo 4/5 di
   `scripts/bootstrap-github.sh`, rilanciato con `VERCEL_TOKEN` nell'ambiente dopo il collegamento
   del progetto, e la rilegge per conferma.

Pubblica apre una PR dal ramo dei contenuti con l'unione automatica, e la rifiuta se il ruleset di
`main` non chiede il controllo `ci`: è la regola che `scripts/bootstrap-github.sh` scrive, insieme
all'unione automatica permessa nelle impostazioni della repo, senza la quale Pubblica fallisce.
Senza il controllo obbligatorio la PR si unirebbe prima della CI. Unita la PR, il suo
`fix(content)` arriva in produzione con la release, che si unisce da sola quando accanto ai
contenuti non c'è altro codice rilasciabile (`deploy-ops.md` § Flusso di release).

## Punti di iniezione dei generatori

Marcati con commenti `INJECTION POINT` e verificati dai generatori (che sollevano un errore, mai un
silenzioso nulla di fatto):

- `src/content.config.ts` — `gen:collection` (già presente). Il contratto è
  `export const collections = { … }`: **esportato** (Astro ignora in silenzio un oggetto non
  esportato) e inizializzato con un letterale. Duplicati e collisioni di identificatori (import o
  variabili) sollevano errori descrittivi in un pre-volo, prima che venga scritto un solo file. Il
  commento INJECTION POINT sta DENTRO il letterale: le istruzioni iniettate sopra la dichiarazione
  staccherebbero un commento in testa. Una collection a sezioni importa `<nome>CollectionSchema` dal
  suo barrel.
- `gen:section` (già presente) chiede la collection a sezioni, di default `homepage`, e verifica tre
  punti di aggancio in un pre-volo, prima che venga scritto un solo file, e su ciascuno solleva un
  errore descrittivo. I nomi derivano da quello della collection:
  1. `src/lib/schemas/<nome>/index.ts` — la chiamata `z.discriminatedUnion` dentro
     `<nome>CollectionSchema`;
  2. `src/lib/<nome>.ts` — il letterale dell'oggetto di ritorno di `get<Nome>Sections`;
  3. l'unica pagina sotto `src/pages/` che porta i marcatori `// @gen:<nome>-imports` e
     `{/* @gen:<nome>-sections */}` e legge le sezioni in `const content`; per la homepage è
     `src/pages/index.astro`. **Il lato dell'inserimento è parte del contratto: si inserisce SOPRA il
     marcatore.** Verificato: inserendo sotto `@gen:homepage-imports`, l'`organizeImports` di Biome
     adotta il marcatore come trivia iniziale del nuovo import e lo sposta dentro il blocco ordinato.

  **L'opzione immagine.** Se la sezione porta una foto, lo schema ha il campo
  `image: imageSchema().meta({ label: 'Foto' })` del pannello, il contenuto parte da
  `src: '/<IMAGE_SRC>'`, che lo schema accetta e `check:placeholders` ferma al deploy, e il
  componente la rende con `src/components/ui/panel-image.astro`. Lo schema non riceve il contesto
  di Astro, e nell'unione la sezione entra come `<nome>SectionSchema()`.

  **Il pannello.** `gen:section` aggiunge la sezione nel `sections` della sua pagina in
  `src/lib/panel/pages.ts`, con il titolo, il file del contenuto nella lingua di default e lo schema;
  se la pagina non c'è ancora, la apre.
- `gen:collection` con la pagina a sezioni crea la collection insieme alla sua prima sezione, perché
  i tipi di zod vogliono almeno un membro nell'unione. La registra in `src/content.config.ts` con il
  `generateId` della homepage, scrive barrel e strato dati, la pagina al percorso scelto con l'`h1`
  dal dizionario e i due marcatori, e la sezione con i template di `gen:section`. Titolo e
  descrizione della pagina entrano nei dizionari come per `gen:page`. Il pre-volo verifica che
  pagina, barrel, strato dati e file della sezione non esistano, che nessuna pagina porti già i
  marcatori e che le chiavi dei dizionari siano libere. Nel pannello apre la pagina in
  `src/lib/panel/pages.ts`, con il titolo dal percorso e la prima sezione; una collection di dati o
  di documenti entra invece in `src/lib/panel/collections.ts`, con cartella, formato e schema.
- `gen:page` scrive le chiavi della pagina in ogni dizionario di `src/i18n/strings/`:
  `page.<nome>.title`, e per una pagina statica anche `page.<nome>.description`, che nasce
  `'<PAGE_DESCRIPTION>'` e che `check:placeholders` ferma al deploy. Le scrive in tutti perché
  `src/i18n/ui.ts` li tipizza sulle chiavi di `it.ts`, e una lingua a cui ne manca una fa fallire il
  type-check. Il pre-volo verifica che la pagina non esista, che ogni dizionario esporti
  `const <lingua> = { … } as const` e che nessuno abbia già le chiavi.

I generatori stanno in `@elia97/officina`, e le verifiche qui sopra le fa il loro pre-volo, cioè
solo quando li lanci. Dentro `pnpm run ci` gira `pnpm run doctor` (`officina doctor`), che di questa
sezione controlla i moduli e le cartelle su cui i generatori contano, e gli ancoraggi su cui
l'iniezione conta: `<nome>CollectionSchema` con la sua unione discriminata, il `return` di primo
livello di `get<Nome>Sections`, i marcatori `@gen:<nome>-*` della pagina a sezioni e la forma dei
dizionari. Una loro rinomina si ferma al gate. Al pre-volo resta ciò che dipende dal nome di quello
che sta per nascere — la sezione già nell'unione, l'identificatore già preso, la chiave già nel
dizionario, il file che esiste già — e che quindi si può chiedere solo al lancio.
