# Rendering e prestazioni

## Politica di rendering

- **`client:idle`, non `client:visible`, per tutto ciò che monta dentro un portale.** Un dialog
  chiuso rende un portale vuoto — un nodo di dimensione zero — e l'IntersectionObserver di
  `client:visible` può non scattare mai su di lui.
- Le view transition sono attive sulle pagine prerenderizzate: `<ClientRouter />` nell'`<head>` del
  layout, che è la posizione documentata perché emette dei meta tag. Una pagina resa a richiesta non
  lo porta, per la sua CSP (`deploy-ops.md` § Content-Security-Policy). Conseguenze per gli script:
  quelli inline non rigirano alla navigazione (si ascolta `astro:after-swap`, come fa lo script del
  tema), e quelli a modulo girano una volta per modulo, non per pagina.
- **La 500 è resa nella funzione**, con `prerender = false` in `src/pages/500.astro`. Quando una
  pagina a richiesta fallisce, Astro va a scaricare una 500 prerenderizzata dall'origin della
  richiesta e, senza `security.allowedDomains`, ripiega su `http://localhost`, che dentro la
  funzione di Vercel non risponde: l'errore arriverebbe con il corpo vuoto
  (`core/errors/default-handler.js`). Resa a richiesta, la 500 passa dal middleware e prende la
  sua CSP, sta fuori da `ClientRouter` e il budget di bundle la misura dal manifest della build. La
  404 resta prerenderizzata: la serve Vercel.
- **[HARD] Tutto ciò che emette un custom element va nel `<body>`, mai nell'`<head>`** — il caso
  tipico sono Vercel Analytics e Speed Insights (`<vercel-analytics>`,
  `<vercel-speed-insights>`). Un custom element nell'head non è valido, quindi il parser chiude
  l'head in quel punto: il `<link>` del foglio di stile finisce nel body e viene ricreato da zero a
  ogni view transition, che è un lampo di contenuto senza stile a ogni navigazione.

### Il costo di `<ClientRouter />`

Misure sul build del template con Astro 7.2.7, in byte gzip come li conta
`pnpm perf:bundle`:

- **Il chunk del router pesa 4.762 byte**, 13.922 non compressi: circa due terzi della chiusura
  statica di `/`, 7.104 byte, che `pnpm run perf:bundle` stampa come 7,2 KB perché ci aggiunge lo
  script di modulo inline del focus, 0,2 KB nella colonna `INLINE`. Il resto sono
  `prefetch` (1.153), `mobile-nav` (941), `binding` (137), `page` (67) e `client` (44).
- **Il prefetch si conta a parte.** Il router lo importa, ma lo importa anche l'ingresso `page` che
  Astro aggiunge a ogni pagina quando `astro.config.mjs` accende `prefetch`: togliere il router
  toglie il suo chunk, e il prefetch resta finché resta quella configurazione.
- **Ogni pagina porta anche due `<style>` inline**, per `transition:name` su `site-header`
  (`src/components/layout/header.astro`) e su `site-footer` (`src/components/layout/footer.astro`):
  2.347 byte non compressi ciascuno, 317 e 318 gzip. Vengono da quegli attributi, non dal router:
  restano finché restano gli attributi, e stanno nell'HTML, dove nessuno dei due budget guarda.

Quattro regole del template esistono per il router, e senza di lui smettono di servire. Nessuna
porta `[HARD]`:

- **il focus dopo lo scambio** — `src/lib/a11y/route-focus.ts`, `ui-components.md` § Pattern di
  accessibilità nell'arredo;
- **l'idempotenza del setup** — `src/lib/motion/binding.ts`, § Sistema di animazione
  (`src/lib/motion/`) qui sotto;
- **l'unione degli hash CSP fra le pagine** — `src/lib/csp/integration.ts`, `deploy-ops.md`
  § Content-Security-Policy;
- **gli script inline che non rigirano** e ascoltano `astro:after-swap` —
  `src/components/head/js-flag.astro` e `src/components/head/theme-script.astro`, e la voce sulle
  view transition qui sopra.

## Budget di bundle (`officina check bundle`)

`pnpm perf:bundle`, che la CI lancia subito dopo la build. Attraversa `dist/client` e per ogni rotta
emessa misura la **chiusura statica** — i chunk che la pagina raggiunge seguendo solo gli archi
`import`, più gli script di modulo che Astro scrive nell'HTML — in byte gzip, e la confronta col
budget della rotta. Un'uscita con codice 1 fa fallire il
job.

- **Statica, non totale.** Un chunk raggiungibile solo tramite `await import()` viene riportato
  nella colonna `DEFERRED` e non costa niente al budget: si carica dopo il paint, dietro una guardia
  a runtime. Spostare una dipendenza pesante dietro un import dinamico è quindi il modo standard per
  rientrare nel budget.
- **Il default è 20 KB gzip**, circa una volta e mezza la rotta più pesante di partenza
  (`/contatti`, 13,4 KB: router, prefetch, nav mobile e form di contatto). È tarato per prendere
  una *dipendenza* che entra nel percorso critico, non i singoli KB.
- **Una classe di rotte più pesante** si dichiara in `bundle.budgets` di `officina.config.ts` con
  il suo `matches`: i budget del progetto vengono prima del default, nell'ordine in cui sono
  scritti, e vince la prima corrispondenza. Una pagina che monta una libreria di animazione sta lì,
  e non in un default globale alzato, così il resto del sito tiene il budget stretto.
- **Le rotte attese si leggono da `src/pages`**, non si elencano a mano: una pagina prerenderizzata
  che non emette HTML fa fallire il gate, e anche un `dist/client` vuoto lo fa fallire. Senza quello
  i controlli per rotta fallirebbero verso l'aperto — iterano sulle pagine emesse, quindi non
  misurare niente passerebbe.
- **Il CSS ha un tetto suo per rotta**, `bundle.cssMaxGzip` di `officina.config.ts`, 12 KB gzip di
  default: la somma dei fogli che la rotta collega, ognuno contato una volta. Il rapporto ha una
  riga per combinazione di fogli, perché le rotte che collegano gli stessi pesano uguale, e nel
  template è una sola: `main.css` su tutte le rotte. Sta nel gate perché il foglio è insieme l'asset
  più pesante consegnato e l'unico che blocca il rendering: l'output di Tailwind cresce una utility
  alla volta, quindi un progetto scivola verso l'alto senza che nessuna singola modifica sembri
  costosa.
- **Il CSS costruito non porta media query in sintassi di intervallo**, come `(width>=40rem)`:
  Safari le legge solo dalla 16.4, e più indietro scarta ogni breakpoint, quindi un sito scritto
  mobile-first si impagina come su un telefono. `check bundle` le boccia, nei fogli di
  `dist/client/_astro` e negli `<style>` delle pagine. Le abbassa Lightning CSS, che minifica il CSS
  della build, con i browser di `vite.build.cssTarget` in `astro.config.mjs`: senza, riceve
  l'`esnext` di Astro, non abbassa niente e toglie anche i prefissi, come `-webkit-backdrop-filter`.
  La base è Safari e iOS 15.4, i primi a leggere `@layer`, con Chrome ed Edge 111 e Firefox 114.
  `astro dev` non minifica: il difetto si vede solo nel CSS costruito.
- **Le pagine che si sfilano con `prerender = false`** non emettono HTML, e il budget le legge dal
  manifest che Astro scrive in `.vercel/output/_functions`, con gli stessi tetti delle pagine
  statiche: è così che `/500` compare nel rapporto. Il manifest è un formato interno di Astro, e
  quando officina non lo riconosce lo dice e fallisce invece di misurare meno.

### Cosa il budget non vede

Misura i chunk emessi e gli script di modulo che Astro elabora e poi scrive nell'HTML invece di farne
un chunk, perché dopo l'impacchettamento non importano niente e stanno sotto `assetsInlineLimit`:
nelle pagine statiche i `<script type="module">` senza `src`, nelle rotte rese a richiesta le voci di
`inlinedScripts` del manifest. Il rapporto ne mostra il gzip nella colonna `INLINE`, già compreso
nello `STATICO`: lo script del focus su `#main-content` porta 0,2 KB su ogni pagina, e `/500` ne
porta 1,4. Il resto gli è invisibile. Non è un buco da tappare — è la forma della misura, e vale la
pena conoscerla prima di leggere un rapporto verde come «questa pagina è leggera»:

- **gli script `is:inline` classici.** Lo script del tema è inline in ogni pagina e Astro lo passa
  **tale e quale**: non impacchettato, non minificato, commenti compresi. Costa byte a ogni risposta
  HTML e non compare in nessuno dei numeri. Tienilo corto, e nel corpo di uno script `is:inline` non
  scrivere commenti: un fatto che serve va nel frontmatter o in un `{/* … */}` sopra lo script, che
  non arrivano nell'HTML;
- **il CSS dentro l'HTML.** Il tetto del CSS pesa i fogli che la rotta collega, non i `<style>`
  della pagina, come i due di `transition:name` qui sopra;
- **immagini e font.** Lì il peso lo governano `astro:assets` e l'API dei font, non questo.

### Tenere un modulo condiviso sicuro per il client

L'unica regressione che il budget prende in modo affidabile: un modulo importato da uno script
client che si tira dietro una libreria pesante. Una chiamata a livello di modulo come `z.string()`
**non** è eliminabile dal tree shaking — importare una sola costante da quel file spedisce l'intera
libreria.

L'esempio svolto è l'honeypot, diviso fra `src/lib/forms/honeypot.ts` (costante e predicato, zero
import) e `honeypot-schema.ts` (la forma zod). Rimetterli insieme è stato misurato: `/contatti` da
9,8 a 22,1 KB gzip, budget fallito.

La regola che ne segue: **un modulo importato da uno script client può contenere costanti, tipi e
funzioni pure, ma nessuna chiamata a una dipendenza a livello di modulo.** Quando serve un nome
condiviso da entrambe le parti, si divide il file, non il nome.

## Audit Lighthouse

`output: 'static'` e `trailingSlash: 'never'` sono ciò che rende sensato un audit locale:
`dist/client` servito piatto è byte per byte quello che serve la CDN. Una pagina sfilata con
`prerender = false` non lo è, e l'audit locale non la vede.

- `pnpm run lhci:local` fa tutto il giro: costruisce con `VERCEL_ENV=production`, si rifiuta di
  proseguire se `robots.txt` non dice `Allow: /`, serve `dist/lh-prod/client` piatto, trova un
  Chrome per Linux e stampa il punteggio mediano per URL. Non aggiunge niente alle dipendenze:
  `@lhci/cli` e `serve` passano da `pnpm dlx`.
- **Quali pagine misura non sta in `.lighthouserc.json`**: `officina check lighthouse` le deriva da
  `src/pages` con `auditRoutes()`, la stessa fonte che alimenta `pnpm smoke:prod`, e le inietta in
  una copia temporanea del file di configurazione. Restano nel file le soglie, il server e il
  numero di run. Una pagina nuova entra nell'audit senza che nessuno se ne ricordi; le pagine di
  errore ne restano fuori, dichiarate in `ERROR_PAGES`.
- In CI, `.github/workflows/lighthouse.yml` afferma quello che dice `.lighthouserc.json`:
  settimanale sul branch di default, e su una PR solo quando porta la label `lighthouse`.
  `continue-on-error: true` di proposito — è informativo, mai un gate, perché i numeri di un runner
  condiviso si muovono da soli.
- **[HARD] Il rapporto della CI viene caricato su `temporary-public-storage`**, il bucket pubblico
  di Google: chiunque abbia l'URL lo legge, e dentro c'è uno screenshot della pagina. Innocuo per un
  sito vetrina pubblico, sbagliato per qualsiasi cosa dietro deployment protection — lì si mette
  `upload.target` a `filesystem`.

- **`astro preview` non funziona con l'adapter Vercel** («does not support the preview command»), ed
  è il motivo per cui la build viene servita da un server statico qualunque. Non ricorrere nemmeno
  allo `staticDistDir` di LHCI: serve attraverso `express.static`, che fa un 301 da `/pagina` a
  `/pagina/` e inquina l'audit `redirects` su un sito con `trailingSlash: 'never'`.
- **[HARD] Sotto WSL, fissa un Chrome per Linux.** `chrome-launcher` trova il Chrome *di Windows*
  attraverso l'interoperabilità e lo preferisce; quel binario legge una user-data-dir Linux come un
  percorso UNC, non risolve `%LOCALAPPDATA%` (da cui percorsi tipo
  `undefined:\Users\undefined\...`), non prende nessun lock e muore con «Unable to connect to
  Chrome». L'indizio nel log è un riferimento a `crashpad\...\file_io_win.cc`. Valida il binario
  con `--version` prima di usarlo: una cache può contenere build per un'altra architettura (un
  binario puppeteer `linux_arm-*` è x86-64, e su aarch64 fallisce con `Exec format error`).
- **Sotto WSL anche un Chrome per Linux lascia cartelle `C:\Users\…\lighthouse.*` nella radice del
  progetto**, e fanno fallire `biome ci`. La causa è `chrome-launcher` (1.2.2), non Chrome: ricava
  dal `PATH` la cartella `C:\Users\<utente>\AppData\Local`, ci crea la cartella temporanea e passa
  a Chrome `--user-data-dir=` convertito con `wslpath -w`; un Chrome per Linux legge quel percorso
  come relativo e crea il profilo nella cartella corrente. `pnpm run lhci:local` non le lascia più
  da officina 0.16.0 (officina#111): sotto WSL avvia Chrome da una cartella sotto `$TMPDIR` e la
  toglie alla fine. `pnpm run lhci <url>` invece non ha quel passaggio, e con un `CHROME_PATH` per
  Linux le lascia ancora. Quelle già create si trovano con `git status --short --ignored` e si
  tolgono a mano.
- **Non lasciare che Lighthouse generi processi sotto WSL.** Un `pnpm` lanciato da lui eredita quel
  `LOCALAPPDATA` fasullo; corepack lo usa come radice della propria cache anche su Linux, non trova
  pnpm, prova a riscaricarlo sotto `/mnt/undefined/...` e muore con `EACCES`. Avvia tu il server e
  passa a Lighthouse una configurazione senza `startServerCommand`: passare `--collect.url` da riga
  di comando *non* disattiva quello nel file di configurazione.
- **Il punteggio è un limite superiore, non un numero di campo.** Il server locale non manda
  compressione, non c'è CDN e non ci sono le intestazioni di `vercel.json`, e con le variabili di
  tracciamento non impostate non si caricano né il CMP né GTM. Va letto come segnale di regressione
  rispetto al giro precedente.
- Il preset di default emula il **mobile**, che è il viewport da cui dipendono quasi tutte le
  questioni di LCP.
- Per identificare l'elemento LCP serve il rapporto JSON: il terminale stampa solo i punteggi. L'id
  dell'audit è **`lcp-discovery-insight`** (frammento dell'elemento più
  `requestDiscoverable`/`eagerlyLoaded`/`priorityHinted`); ha sostituito
  `largest-contentful-paint-element` in Lighthouse 13, e chiedere il vecchio id con `--only-audits`
  restituisce un rapporto in cui **manca in silenzio**.

## Resource hint

Il template emette hint per una cosa sola: le origini di consenso e analytics, da dentro il gate di
`getTrackingConfig()` (`src/components/head/tracking.astro`), così un progetto senza tracciamento
non ne emette nessuno. Regole per aggiungerne altri:

- **`preconnect` solo per origini caricate senza condizioni.** Apre TCP e TLS in anticipo; su
  un'origine che potrebbe non essere mai contattata è un socket sprecato. Il CMP rientra senza
  dubbi: si carica su ogni pagina, prima del consenso per definizione.
- **`dns-prefetch` per le origini dietro il consenso.** **[HARD]** Un `preconnect` a
  `www.googletagmanager.com` manda l'SNI e l'IP del visitatore a Google *prima* del consenso, il che
  rompe l'invariante per cui esiste tutto il gate (`deploy-ops.md` § Tracciamento e Consent Mode
  v2). `dns-prefetch` interroga solo il resolver del visitatore, quindi la risoluzione è calda senza
  nessun contatto con terzi.
- **Dove sta il gate lo decide l'origine, non il fornitore.** Qualcosa che viene contattato a
  prescindere dal consenso — una CDN di immagini, per dire — deve avere il suo hint *fuori* dal gate
  del tracciamento, altrimenti mancherebbe in sviluppo e su ogni preview senza quelle variabili
  d'ambiente, che è esattamente dove quell'origine viene comunque contattata.
- **Mai `crossorigin` su un hint per una richiesta non CORS.** Apre una connessione *anonima* che un
  semplice `<script src>` non riuserà: due socket, zero guadagno. Riservalo ai font e alle `fetch`
  CORS.
- Accompagna ogni `preconnect` con un `dns-prefetch` sulla stessa origine, come ripiego per i
  browser che ignorano il primo; quelli che li supportano entrambi scartano il doppione.
- Gli hint non richiedono una voce nella CSP (`default-src` non li governa), ma ci si aspetta che
  l'origine sia comunque nella policy, dato che prima o poi da lì si carica qualcosa.

## Sistema di animazione (`src/lib/motion/`)

- `index.ts` è l'UNICO punto di import per chi consuma (`@/lib/motion`); i moduli interni importano
  direttamente i fratelli, mai il barrel (rischio di ciclo).
- **[HARD]** `prefers-reduced-motion: reduce` disattiva TUTTE le animazioni. Le guardie
  (`prefersReducedMotion()`, `isDesktopViewport()`, `hasFinePointer()`) sono sicure in SSR, e
  `prefersReducedMotion()` è la prima riga di ogni impostazione di animazione. Il cambio della
  preferenza a pagina aperta sta in un punto solo, `createAnimationBinding`: nessun modulo registra
  da sé un ascoltatore `matchMedia` per il reduced motion.
- Convenzione sul comportamento lato client: ogni componente interattivo tiene la sua logica in un
  modulo `.ts` fratello (`select-behavior.ts`, `lib/motion/reveal.ts`, …) che esporta
  `bindX = createMotionBinding(setup, cleanup)`, o `createAnimationBinding` se anima; lo script del
  file `.astro` fa solo `import { bindX } … bindX()`. Tiene il markup sottile, garantisce la pulizia
  e rende la logica testabile a unità (vitest e happy-dom).
- `createMotionBinding(setup, cleanup)` è il contratto di ciclo di vita per gli effetti per
  componente con `<ClientRouter />`:
  - `setup` gira subito **e** `astro:page-load` scatta anche al caricamento iniziale, quindi su un
    caricamento a freddo può girare due volte e **deve essere idempotente**;
  - `cleanup` gira su `astro:before-swap` (osservatori e cicli rAF si smontano prima dello scambio
    del DOM, altrimenti perdono memoria da una navigazione all'altra);
  - gli ascoltatori si registrano esattamente una volta anche se lo script del componente rigira.
- `createAnimationBinding(setup, cleanup, onReduce = cleanup)` è lo stesso contratto più la reazione
  al cambio di `prefers-reduced-motion`: «reduce» acceso chiama `onReduce`, spento rilancia `setup`.
- **Quale dei due.** Ciò che anima da JavaScript passa da `createAnimationBinding`. Un comportamento
  che non è un'animazione — form, select, menu mobile, tracciamento dei link — resta su
  `createMotionBinding`: con l'altro, accendere «reduce» lo spegnerebbe.
- **Un `onReduce` proprio** serve dove smontare tutto è sbagliato: un'entrata a metà si porta alla
  fine, o il contenuto resta a mezza opacità; un carosello ferma l'avanzamento automatico, ma i suoi
  indicatori devono continuare a rispondere.

## Rivelazione allo scroll (`src/lib/motion/reveal.ts` e `src/components/ui/reveal.astro`)

- Guidata dagli attributi: l'IntersectionObserver gira `data-reveal-ready`, e la transizione è CSS
  puro in `globals.css`, con un doppio gate su `html.js` (senza JS il contenuto è visibile; la
  classe la mette prima del paint `src/components/head/js-flag.astro`, di proposito separato dallo
  script del tema) e su `@media (prefers-reduced-motion: no-preference)` (con reduce resta statico).
- Due osservatori: il primo usa `rootMargin '0px 0px -15% 0px'`; gli elementi che non possono mai
  attraversare quel confine ristretto (l'ultimo 15% circa della pagina al massimo scroll) passano a
  un ripiego senza margine — senza, resterebbero nascosti per sempre.
- **Variante a cascata, senza il componente contenitore**: `data-reveal-stagger` su un contenitore
  più `style="--i: {indice}"` su ogni figlio li fa entrare in sequenza; `--reveal-stagger`
  sovrascrive il passo di 0,08s. Stesso doppio gate e stessi osservatori: il contenitore prende
  `data-reveal-ready`, i figli ereditano il ritardo.
- **[HARD] Dentro `<ul>`, `<ol>` e `<dl>` la variante a cascata è l'unica forma ammissibile.**
  `<Reveal>` rende un `<div>`, e un `<div>` fra una lista e i suoi `<li>` rompe la semantica della
  lista: le tecnologie assistive smettono di annunciare il numero di voci.
- Per estendere le animazioni: si costruisce su `createAnimationBinding` e sulle guardie, tenendo lo
  stato iniziale del CSS dietro lo stesso gate. Nello scaffold di base non c'è nessuna libreria di
  animazione.

## Animazioni: effetti una tantum ed effetti continui

Tutti e due passano da `createAnimationBinding`, che al cambio di `prefers-reduced-motion` smonta e
riaggancia. **[HARD]** «reduce» disattiva TUTTE le animazioni, comprese quelle già in corso.

- Un effetto **una tantum** (una rivelazione) è irreversibile una volta scattato: con «reduce» acceso
  si staccano gli osservatori di ciò che non è ancora avvenuto, e il CSS mostra tutto. Quando
  «reduce» si spegne il `setup` li riarma, altrimenti il gate CSS nasconde contenuto che nessun
  osservatore rivelerà mai.
- Un effetto **continuo o vivo** (un pinning allo scroll, una parallasse, un ciclo rAF in esecuzione)
  si smonta in diretta: il `cleanup` lo distrugge per intero, e il `setup` lo ricostruisce da zero.
- `cleanup` deve distruggere qualunque cosa la libreria di terze parti abbia creato (osservatori,
  cicli rAF, controller di scroll): il contratto della binding garantisce che la pulizia venga
  eseguita, non che la libreria si sia smontata da sola.
- **Testare**: quando un effetto dipende da layout, rAF o geometrie vere (che happy-dom non può
  fornire), si simula la libreria di terze parti invece dei moduli interni e si verifica il
  contratto del ciclo di vita contro il numero di chiamate — creato al setup, ucciso o distrutto al
  cleanup, idempotente, bidirezionale sul reduced motion — non il risultato visivo.

## Immagini

Due strade, decise da chi cambia l'immagine. Quelle dei contenuti le cambia il cliente dal
pannello: stanno su Cloudinary, con lo schema del pacchetto, e le rende
`src/components/ui/panel-image.astro`. Quelle del sito, come un logo o un'illustrazione fissa,
vivono in `src/assets/**` e passano da `astro:assets` (`import { Image } from 'astro:assets'`):
l'ottimizzazione la fa il servizio Sharp di default di Astro, e le pagine prerenderizzate emettono
in **fase di build** varianti responsive già generate in `dist/client/_astro/`, servite come file
statici.

- **`panel-image.astro` chiede a Cloudinary la larghezza giusta.** Un indirizzo
  `https://res.cloudinary.com/…/image/upload/…` diventa un `srcset` con una variante per ogni
  valore di `widths`, con `f_auto,q_auto,c_limit,w_<n>` inserito dopo `/upload/`: formato e qualità
  li sceglie Cloudinary per il browser, e `c_limit` non ingrandisce mai l'originale. Un percorso del
  sito, come un segnaposto in `public/`, si serve com'è, senza varianti. Lo schema conserva solo
  `src`, quindi il componente non conosce le dimensioni: dove lo spazio conta, lo fissa il
  contenitore, con un `aspect-ratio` o con `object-cover` come lo sfondo dell'hero. L'host sta
  nell'`img-src` di `src/lib/csp/directives.ts`.

- **`sharp` sta in `dependencies`, non in `devDependencies`.** Una pagina `prerender = false` che
  rende `<Image>` non ha varianti di build: le chiede a `/_image`, che gira nella funzione `_render`
  e carica `sharp` a runtime. Il pacchetto nativo entra nella funzione solo se il build lo risolve
  dalla radice del progetto; come semplice dipendenza opzionale di astro resta fuori.

- Di proposito NON si usa `imageService: true` dell'adapter Vercel: le varianti statiche generate in
  build tengono il template portabile su host diversi da Vercel e fuori dalla quota di runtime della
  sua Image Optimization. Nel momento in cui un progetto lo accende cambiano quattro cose, tutte
  silenziose: in build non viene più emessa nessuna variante (il sorgente viene copiato byte per
  byte e `<Image>` emette `/_vercel/image?url=…` risolto per richiesta); **`format` smette di
  entrare nell'URL** — Vercel sceglie AVIF o WebP dall'header `Accept`, quindi un `<picture>` con un
  `srcset` AVIF e uno WebP emette due sorgenti identiche; **`quality` torna a 100** se non passata;
  e **`widths` viene filtrato contro l'elenco dell'adapter**, non arrotondato ad esso — `[640, 1024,
  1600, 2400]` sopravvive come `[640]`, lasciando un lightbox a schermo intero con una sola sorgente
  da 640w, senza che niente fallisca.
- **Un host remoto vuole l'allowlist giusta per la strada che prende.** Attraverso `<Image>` e
  `getImage()` va in `image.remotePatterns`; se lì manca, `inferRemoteSize` solleva un errore *dopo*
  che le intestazioni sono già partite e la pagina risponde **200 con il corpo vuoto**. Un host
  servito da un `<img>` grezzo non tocca mai il servizio immagini e va invece nell'`img-src` della
  CSP.
- **Asset locali o CDN remoto è una scelta di progetto, e sposta il lavoro.** Con gli asset locali
  trasforma `sharp`, in build o in `/_image`. Con un CDN che trasforma le immagini, come Cloudinary,
  l'URL lo compone un costruttore di URL del progetto e la pagina rende un `<img>` grezzo: `sharp`
  non lavora, l'host va nell'`img-src` di `src/lib/csp/directives.ts`, e trasformazioni, banda e
  quota stanno nel piano del CDN.
- Scrivi `<Image>` con `widths` e `sizes` espliciti (e una `quality` bassa per le foto), così la
  build emette un srcset della dimensione giusta. L'immagine che fa da LCP prende `priority`, che in
  Astro 7 imposta `loading="eager"`, `decoding="sync"` e `fetchpriority="high"`; le altre restano sul
  caricamento pigro di default. `panel-image.astro` non ha `priority`: i tre attributi si passano
  per esteso, come fa l'hero.
- Passa sempre un `alt` che dica qualcosa; la stringa vuota solo per le immagini puramente
  decorative. Un'immagine dei contenuti è `imageSchema()` di `@elia97/pannello`, cioè `{ src, alt }`,
  resa con `alt={image.alt}`: l'alt è obbligatorio e non vuoto, e il pannello lo chiede accanto alla
  foto. Uno sfondo dietro un titolo che dice già la cosa è `backgroundSchema()`, `{ src }` senza alt,
  reso con `alt=""` e `aria-hidden`: è lo sfondo facoltativo dell'hero.
- **Un elenco di immagini di contenuto è `z.array(imageSchema())`, mai `array<string>`.** Nel
  momento in cui l'alt non ha un posto dove stare nello schema, se lo inventa il markup — e un alt
  scritto in un componente è la stessa frase su ogni voce. Dentro una stessa galleria ogni alt
  dev'essere **distinto**: sia i lettori di schermo sia Google Immagini li leggono come una lista.
