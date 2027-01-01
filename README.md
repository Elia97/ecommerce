# ecommerce

Template Astro per gli ecommerce, uso personale e freelance: per ogni progetto nuovo si riparte da
qui invece di lavorare dentro `ecommerce` stesso. È il secondo dei tre template del sistema, fra
`vetrina`, di cui è lo spinoff, e `monorepo`.

Ha la base di `vetrina` con tutti i suoi aspetti, e ci aggiunge lo strato ecommerce. **Oggi ci
sono** lo schema del database, l'autenticazione con i ruoli `staff` e `customer`, con le pagine di
accesso, e il pannello `/admin`, da cui lo staff gestisce prodotti, categorie, listini, ordini e
corrieri. **Mancano le pagine pubbliche del negozio**, e carrello, checkout e pagamenti restano ai
progetti (`docs/ARCHITECTURE.md` § Il livello dati). I cambi della base scendono da `vetrina`, dal
commit scritto in `.upstream`, con il cherry-pick (§ Allineamento a vetrina, sotto).

**È pubblico, come `vetrina`.** Dai progetti dei clienti sale soltanto lo strato generico, senza
dati, testi né scelte del cliente.

**È specifico per Vercel.** `vercel.json` porta intestazioni, redirect, rewrite e regione delle
funzioni, l'adapter è `@astrojs/vercel`, il form di contatto passa da Vercel BotID, e la
produzione esce solo da un tag di release (`docs/guides/deploy-ops.md` § Modello di deploy): portarlo
su un altro host non è una riga di configurazione.

**Per avviarlo in locale**, con il Node di `.nvmrc`: `corepack enable && pnpm install`, poi
`pnpm dev`. Gli script stanno in `package.json`; quali girano come gate, e in che ordine, lo dice
`docs/guides/deploy-ops.md` § La catena dei gate.

Il metodo di lavoro — commit e PR, commenti, lingua, pianificazione, agenti verticali — non sta in
questo repository: è il plugin `metodo` e `metodo.md` del repository `Elia97/metodo`, che il sistema
di lavoro importa in ogni progetto. Questo file copre quello che succede *dentro* il repo.

## Come nasce un progetto

Il flusso — cliente, brief, questioni, roadmap, offerta, cancello, trasferimento, milestone — è la
skill `nuovo-progetto` del sistema di lavoro, con il riferimento per stima e domande in
`risorse/conoscenza/avvio-progetto.md`. Qui ci sono solo i passi che avvengono dentro il repo,
che la skill richiama per nome. Il repo nasce **prima** dell'approvazione e non contiene niente di
commerciale: brief, decisioni, stima e verbali stanno nel sistema; qui si scrive solo
`docs/ROADMAP.md`, che arriva come impalcatura vuota di proposito.

### Alla creazione

1. Su GitHub, da `Elia97/ecommerce`, **«Use this template» → «Create a new repository»**, privato,
   sotto il tuo account e non nell'organizzazione del committente (non `git clone`, che si
   trascinerebbe dietro la storia git e i tag di release di questo repo). Con GitHub Free un
   repository privato non ha i ruleset, e senza quello su `main` la PR obbligatoria e il check `ci`
   restano una convenzione. Prima del passo 8 si sceglie quindi una di due strade:
   - **GitHub Pro sull'account**, e il repo resta privato: è la strada di un progetto cliente;
   - **il repository pubblico**, per un progetto senza niente di riservato: GitHub Free i ruleset sui
     repository pubblici li ha. Chiunque vede tutto, non solo il codice di oggi: la storia git
     dall'inizio, con nome ed email degli autori dei commit, `docs/ROADMAP.md`, issue, PR e log
     delle Actions. Ciò che è già in un commit si vede anche se un commit dopo l'ha tolto.
2. Clonalo nella cartella del progetto del sistema (`progetti/<id>/repo/`), poi `corepack enable &&
   pnpm install`: installa dipendenze e hook git (lefthook).
3. **Metti dependabot in pausa**. Il primo giro è già partito: «Use this template» crea il commit
   iniziale con un push su `main`, e GitHub lancia subito Dependabot, un giro per voce di
   `.github/dependabot.yml`, che può aprire una PR prima che la pausa esista. Il template lo tiene
   attivo, quindi la pausa arriva sempre dopo: `open-pull-requests-limit: 0` sul gruppo `officina` e
   sulle due voci che non ne fanno parte (sulle voci del gruppo Dependabot lo rifiuta e scarta
   l'intero file). Poi **committa e pusha**, con release-please già sospeso (passo 4), perché GitHub
   legge quel file dal branch di default e una pausa che resta in locale non mette in pausa niente.
   Pushata la pausa, chiudi le PR del primo giro con `gh pr close <n> --delete-branch`: su uno
   scaffold non personalizzato e senza secret di CI sono rumore. La milestone `foundations` lo
   riattiva.
4. **Sospendi release-please prima del primo push**, cioè prima di pushare la pausa del passo 3. Sul
   commit iniziale è già girato, perché il progetto non è un repository template e il job non salta,
   e non ha aperto niente solo perché «Initial commit» non ha un tipo rilasciabile. Si sospende lato
   GitHub e non nel file, così l'allineamento al template al cancello non trova una differenza
   spuria: `gh workflow disable release-please.yml`. Prima del cancello non c'è niente da
   rilasciare, e fino al passo 8 le Actions non hanno il permesso di aprire la release PR: al primo
   commit rilasciabile la workflow fallirebbe.
5. Nessuna riga di codice applicativo e niente `bootstrap-github.sh`: lo scaffold resta com'è, e il
   ruleset che quello script installa rifiuterebbe i commit diretti su `main` della fase di piano.

**Il database.** Ogni corsa della CI migra un branch Neon suo, e il deploy migra la produzione
prima della build (`docs/ARCHITECTURE.md` § Il livello dati). Chi apre il progetto prepara:

- su Neon, il progetto del cliente, nella regione AWS Europe Central 1 (Francoforte), la stessa di
  `fra1` in `regions` di `vercel.json`: Neon fissa la regione alla creazione del progetto, e un
  database lontano dalle funzioni aggiunge il viaggio a ogni query. Se il progetto sposta le
  funzioni, il database nasce accanto a loro. Nel progetto, un branch `test` vuoto, genitore dei
  branch delle corse, che nessuno migra mai, e una chiave dell'API limitata a quel progetto: crea e
  cancella i suoi branch;
- su GitHub, la chiave nel segreto `NEON_API_KEY`, con `gh secret set NEON_API_KEY`, e l'id del
  progetto nella variabile `NEON_PROJECT_ID`, con `gh variable set NEON_PROJECT_ID --body <id>`. La
  chiave **non** va fra i segreti di Dependabot, che la passerebbe al codice di ogni aggiornamento:
  le sue PR, come quelle da un fork, saltano i test d'integrazione;
- l'environment `production`, in Settings → Environments, con il segreto `PRODUCTION_DATABASE_URL`,
  l'indirizzo diretto alla produzione, senza pooler, e le regole di deploy ristrette a `main` e ai
  tag di release: senza regole lo legge un job su qualunque branch.

Su Vercel il database arriva con l'integrazione di Neon, dal Marketplace, collegata a quel
progetto: inietta `DATABASE_URL`, con pooling, che legge l'applicazione, e `DATABASE_URL_UNPOOLED`,
diretta, che legge `drizzle-kit`. Per ambiente:

- **Production**: il branch di produzione. Le migrazioni non partono dalla build di Vercel: le
  applica prima il deploy di release, con `PRODUCTION_DATABASE_URL` dell'environment `production`.
- **Preview**: nell'integrazione si accendono i branch delle preview, e ogni deploy riceve un
  branch suo, figlio del branch di produzione, con i dati e lo schema di quel momento. Lo migra il
  build: nel progetto Vercel, in Settings → Build and Deployment → Build Command, si accende
  l'Override con `bash scripts/vercel-build.sh`, così una PR che porta una migrazione la prova sulla
  sua preview; in produzione lo stesso script costruisce e basta. I branch delle preview si tengono
  in ordine come in `docs/guides/deploy-ops.md` § Procedure.
- **Development**: niente su Vercel. In locale le due variabili stanno in `.env`, come in
  `.env.example`, e puntano a un branch `dev`, che si migra con `pnpm db:migrate`.

**Il primo utente dello staff.** Ogni utente nasce `customer`, e un ruolo diverso lo assegna solo una
scrittura sul database (`docs/ARCHITECTURE.md` § L'autenticazione), quindi il primo staff non può
nominarlo nessuno dal sito. Ci si iscrive dalla pagina `/accedi` della produzione, si conferma
l'email dal link, e dall'SQL Editor di Neon, sul branch di produzione, si promuove l'account:

```sql
UPDATE "user" SET role = 'staff' WHERE email = '<email dello staff>';
```

Le preview nate dopo lo ereditano nel loro branch. Gli altri utenti dello staff si promuovono allo
stesso modo, finché il pannello non avrà la gestione degli utenti.

**L'autenticazione.** Better Auth firma le sessioni con `BETTER_AUTH_SECRET`
(`docs/ARCHITECTURE.md` § L'autenticazione): su Vercel, uno per ambiente, generato con
`openssl rand -base64 32` e creato Config con `vercel env add BETTER_AUTH_SECRET <ambiente>
--type config`. In produzione l'applicazione rifiuta un segreto sotto i 32 caratteri, e una
variabile Secret arriverebbe al deploy di release come `[SENSITIVE]`. Le mail di verifica partono
con Brevo, quindi chiedono anche `BREVO_API_KEY`.

### Al cancello

6. Se il committente è un'agenzia e la sua organizzazione ha i ruleset sui repository privati
   (GitHub Team o Enterprise Cloud), trasferisci il repo all'organizzazione, aggiorna `origin`
   (`git remote set-url origin …`) e verifica che l'app Vercel sia installata sull'organizzazione
   di destinazione, altrimenti il collegamento git del progetto si rompe. Con un'organizzazione su
   GitHub Free il repo resta sul tuo account, con la strada scelta al passo 1.
7. Riallinea lo scaffold al template corrente, che nel frattempo è cambiato: `git remote add
   template git@github.com:Elia97/ecommerce.git`, `git fetch template`, `git diff HEAD
   template/main -- ':!docs' ':!README.md' ':!.github/dependabot.yml'`. Le storie sono scorrelate:
   si legge il diff e si riportano a mano le differenze che contano, non si fa merge. Fra queste c'è
   `.upstream`, che si porta così com'è: dice su quale `vetrina` poggia la base.
8. `bash scripts/bootstrap-github.sh` da dentro il clone (serve `gh` autenticato): label di
   dependabot, merge solo in squash, permessi Actions per release-please, e il ruleset su `main` (PR
   obbligatoria, `ci` come check richiesto, branch aggiornato prima del merge, nessun push diretto).
   Su un repository privato il ruleset chiede GitHub Pro sull'account, o GitHub Team
   sull'organizzazione (passi 1 e 6); su uno pubblico basta GitHub Free. Se la strada scelta è il
   repository pubblico, si rende pubblico adesso, prima dello script:
   `gh repo edit --visibility public --accept-visibility-change-consequences`. Senza una delle due
   strade lo script si ferma al passo 5/5, dice che cosa manca ed esce con errore. Si può rilanciare
   quando si vuole, anche dopo l'upgrade o il cambio di visibilità: ogni passo è idempotente. Non
   ricorrere ad `ADMIN_BYPASS=1`: su un progetto cliente rimette `ci` al rango di suggerimento.
9. Collega il repo a un progetto Vercel. L'*Ignored Build Step* non si imposta a mano: lo dichiara
   `ignoreCommand` in `vercel.json`, ed è quello che tiene la produzione legata a un tag di release
   invece che a ogni push. Se il progetto Vercel ce l'ha già impostato dalla dashboard, svuotalo:
   `vercel.json` lo sovrascrive, e due fonti per la stessa regola divergono alla prima modifica.
   **Il primo deployment del progetto esce come produzione**, anche dal push di un branch: per Vercel
   lo è sempre, e resta il live su `*.vercel.app`, in `noindex`, fino al primo tag di release. Dal
   secondo in poi i branch danno preview. Prima di quel push non serve niente, ma il build legge le
   variabili di Production, non quelle impostate solo per Preview: se `BREVO_API_KEY` c'è già, metti
   in Production anche quelle del sito in prova (`docs/guides/deploy-ops.md` § Procedure), così il
   form non scrive a indirizzi veri. Quel build non applica le migrazioni, che in produzione arrivano
   con il deploy di release: fino al primo tag l'accesso e `/admin` trovano il database senza tabelle.
   Collegato il progetto, rilancia `VERCEL_TOKEN=… bash scripts/bootstrap-github.sh`: il passo 4/5
   accende la creazione dei deployment di GitHub sul progetto Vercel, che non si dichiara in
   `vercel.json` e da cui il pannello dei contenuti legge il link all'anteprima. Al primo giro,
   senza il token o senza `.vercel/project.json`, quel passo si salta.
10. Imposta i secret di release (§ Secret di release, sotto): senza `RELEASE_PLEASE_TOKEN` la
    release PR non riceve mai il check `ci` e non si può mergiare. Poi riaccendi ciò che avevi
    spento: `gh workflow enable release-please.yml`. Dependabot no: lo riattiva la milestone
    `foundations`.
11. `/metodo:milestone 1` semina la Milestone 1 — branding, ambienti, design system, SEO, form,
    consenso, contenuti reali, trascritta nella roadmap dal blueprint `foundations` del plugin
    mentre si scriveva il piano — e `/metodo:pr <numero-issue>` implementa ciascuna delle sue
    issue. Si semina una milestone alla volta: una milestone seminata è un piano congelato. **Il
    rebranding avviene lì**, attraverso PR e commit rilasciabili; farlo a mano prima lo farebbe
    atterrare su `main` come lavoro non tracciato e non rilasciabile. La sezione § Cosa tocca il
    rebranding, sotto, è il riferimento che quelle issue leggono.
12. `.release-please-manifest.json` parte da `{".": "0.0.0"}`, che release-please interpreta come
    «non è ancora stato rilasciato niente» e non come una versione precedente vera: la prima PR di
    release propone quindi `1.0.0` direttamente, da sola, e resta aperta aggiornandosi a ogni `feat`
    e `fix` finché non la si merge, una volta finito il primo blocco di milestone. Il manifest arriva
    a `0.0.0` perché il template non si rilascia: in `release-please.yml` il job salta dove il
    repository è un template, altrimenti manifest, versione e `CHANGELOG.md` del template
    passerebbero al progetto. Nel progetto la condizione è sempre vera e non va toccata.

## Cosa tocca il rebranding

La superficie completa, in un posto solo — la milestone `foundations` la distribuisce su tre issue:

- `package.json#name` (e `release-please-config.json`): trapela nel changelog che release-please
  genera, quindi deve corrispondere al progetto nuovo e non restare `ecommerce`;
- `src/lib/site.ts`: nome, voci di nav, CTA e legali (la chrome si rende da qui, e le voci
  portano chiavi i18n, non testo), più i profili di `SITE.social`, che arriva vuoto: ogni profilo
  aggiunto finisce nel footer e nel `sameAs` del JSON-LD;
- `site.description` in `src/i18n/strings/it.ts`: la descrizione del sito, sotto il nome nel footer
  e nella meta description della homepage. Sta nei dizionari perché si traduce con il resto della
  chrome, e il manifest, che è uno per sito, prende quella della lingua di default;
- `src/lib/company.ts`: il soggetto giuridico — ragione sociale, telefono (`phone` in E.164 e
  `phoneDisplay` nella forma che si legge), email, indirizzo e partita IVA, più il `logo`
  facoltativo, un file di `public/` su fondo chiaro. Si vedono nella riga legale del footer e nei
  recapiti di `/contatti`, e alimentano il JSON-LD `Organization` della homepage, con la partita IVA
  come `vatID`;
- `src/styles/tokens.css`: il file del rebranding visivo (primitive oklch grezze), con il margine e
  la larghezza massima del container, `--container-gutter` e `--container-max-width`, ridefiniti per
  breakpoint. In `light.css` e `dark.css` le chiavi dei ruoli restano, e un valore si sposta su un
  altro gradino solo quando il design chiede un altro ruolo (`docs/guides/ui-components.md` § Token
  di design);
- `public/og-default.png`: si sostituisce il segnaposto (1200×630), e con lui le misure in
  `SITE.defaultOgImageSize` e l'alt `seo.defaultOgImageAlt` in `src/i18n/strings/it.ts`;
- `public/favicon.svg` e `public/favicon.ico`: si sostituiscono entrambi, poi `pnpm gen:icons`
  rigenera dall'SVG le tre icone PNG del manifest — `docs/guides/seo.md` § Icone, manifest e
  theme-color dice come sono fatte;
- `SITE.themeColor`: i colori della chrome del browser, da tenere uguali a `--background` in
  `light.css` e `dark.css`;
- `src/lib/site.ts` → `DEFAULT_LOCALE`, se il progetto non parte dall'italiano: la leggono
  `astro.config.mjs` (lingua di default, lingue instradate e sitemap), i moduli che ripiegano sulla
  lingua di default e lo stub dei test. Non copre la chiave di `SITE.localeTags` né il dizionario
  `src/i18n/strings/it.ts`, che si rinomina insieme alla costante che esporta: `src/i18n/ui.ts` ne
  deriva `UIKey` e il tipo di ogni dizionario;
- `SITE_URL` su Vercel, non nel codice: l'indirizzo del sito, che finché è `*.vercel.app` tiene il
  sito in prova, con le mail solo verso `STAGING_EMAIL_RECIPIENTS` (`docs/guides/deploy-ops.md` §
  Procedure);
- `vercel.json`: il redirect da `www.example.com` a `example.com`, sul dominio vero e verso l'host
  canonico scelto (`docs/guides/deploy-ops.md` § Checklist per il go-live);
- `src/content/homepage/hero.yml`: il copy vero della homepage.

Quello che resta lo trova il deploy: `pnpm run check:placeholders` elenca, con file e riga, i
segnaposto rimasti in `src/lib/site.ts`, `src/lib/company.ts` e nei dizionari, poi `SITE_URL` e le
`CONTACT_*` nell'ambiente di produzione, e il deploy si ferma finché ce n'è uno. Un link a `#`, o a una pagina che non esiste, lo ferma prima
la CI, con `pnpm run check:links` sulla build.

## Cosa ti dà lo scaffold

- **Token di design su tre livelli** (`src/styles/`): `tokens.css` (la superficie del rebranding) →
  `light.css` e `dark.css` (nomi semantici) → `globals.css` (l'orchestratore).
- **Primitive di interfaccia** (`src/components/ui/`): `.astro` native, cva e `cn()`, la forma
  dell'API di shadcn, zero JS lato client. Le famiglie composte (card, alert) sono cartelle con un
  barrel `.ts`; il layout vive solo in `Container` e `Section`.
- **Layout di base e SEO** (`src/layouts/`): `document.astro` è il guscio, con la head
  centralizzata, il tema scuro senza FOUC e le view transition; `main.astro` ci aggiunge skip-link,
  header, footer e tracciamento.
- **Pagine a sezioni** (`src/content/homepage/*.yml` per la homepage): un YAML per sezione, accesso
  tipizzato solo tramite `get<Nome>Sections(locale)` — che è anche la cucitura verso un CMS.
  `pnpm gen:collection` ne crea altre.
- **Pannello dei contenuti** (`/pannello`, da `@elia97/pannello`): il cliente aggiorna testi,
  foto e liste da solo, entra con un link via email e pubblica con una PR che si unisce a CI verde.
  La release che ne nasce esce da sola e porta con sé gli aggiornamenti di dipendenze già uniti:
  unirne uno è anche il via alla sua produzione (`docs/guides/deploy-ops.md` § Procedure).
  Le foto vanno su Cloudinary. Per un sito servono la GitHub App e le variabili di
  `docs/guides/content-collections.md` § Il pannello dei contenuti.
- **i18n additiva per costruzione**: la lingua di default tiene per sempre URL senza prefisso e file
  di contenuto PIATTI, quindi una seconda lingua non è mai una ristrutturazione (§ Aggiungere una
  lingua, sotto).
- **Impianto SEO**: head modulare (`head/seo.ts` più i suoi sottocomponenti), sitemap e
  `robots.txt`, costruttori di JSON-LD, `X-Robots-Tag: noindex` sui deploy di preview
  `*.vercel.app`, header di sicurezza in `vercel.json`.
- **Stack del form di contatto**: Astro Action, schema zod, rate limiting, fornitore Brevo (che in
  sviluppo non fa niente e in produzione rifiuta), email transazionali e interfaccia accessibile
  (`/contatti`). Le convenzioni sono in `docs/guides/forms-email.md`, la configurazione qui sotto.
- **Pagine di errore e legali**: 404 e 500, più `privacy`, `cookie-policy` e `termini`. Le prime due
  arrivano da iubenda: con l'id di policy portano al documento ospitato su iubenda.com, e con
  `IUBENDA_DOCUMENTS_API` accesa, su un piano a pagamento, ne scaricano il testo in fase di build.
  Senza id dicono che il documento non è disponibile, invece di mostrare una bozza che sembra una
  policy vera. `termini` non ha un corrispettivo ospitato, quindi porta sezioni segnaposto
  scritte a mano dietro un avviso «bozza, da rivedere legalmente».
- **Consenso e analytics, spenti finché non li configuri**: CMP iubenda e GTM dietro un gate di
  consenso, con i default di Google Consent Mode v2 negati (§ Configurare consenso e analytics,
  sotto).
- **Unit test** (vitest e happy-dom): `pnpm test`, collegato a `pnpm run ci`. I moduli virtuali di
  Astro sono stubbati in `test/stubs/` (env, config, i18n), così la logica pura (head e seo, i18n,
  rate-limit, email, fornitori) si testa in fretta. I test girano a thread in due progetti di
  vitest, e solo quelli che raccoglie `astroTests`, in `vitest.config.ts`, passano dai plugin di
  Astro: un test che importa un `.astro`, anche dal container, sta accanto al componente o in
  `src/layouts/`, `src/styles/` o `test/pages/`. **La soglia del 100% vale su `src/`**, che è la
  logica del prodotto: sotto ci sono i `.ts` più i due `.astro` che portano rami veri, elencati
  nell'`include` di `vitest.config.ts`, e la copertura non guarda altro. Ogni buco voluto porta un
  `v8 ignore` con la sua ragione. La soglia esiste per dare un senso al gate CRAP di `fallow audit`,
  non come numero da inseguire.
- **Analisi di codice morto e architettura** (fallow, solo in sviluppo): `pnpm run check:deadcode`
  e `pnpm run check:health` stanno dentro `pnpm run ci` — `.fallowrc.jsonc` documenta ogni
  esclusione voluta, e il suo blocco `boundaries` trasforma `docs/ARCHITECTURE.md` § Stratificazione
  dei sorgenti in un controllo. `pnpm audit:diff` mette le stesse analisi a gate **limitandole al
  diff di un branch**, ed è quello che lancia `/metodo:pr`; legge la copertura che `pnpm test`
  scrive, e senza quel rapporto la stima dal grafo dei moduli — una funzione che nessun test tocca
  direttamente scende al 40%, e a quel punto basta una complessità di 10 per sforare la soglia CRAP.
  `pnpm run audit:brief` non blocca ed esce sempre 0: va letto.

Il perché e il dettaglio stanno in `docs/guides/*.md` e in `docs/ARCHITECTURE.md`.

## Strumenti di Claude Code

Questo repo non porta agenti, comandi né hook: li fornisce il plugin `metodo` (repository
`Elia97/metodo`, con le istruzioni di installazione nel suo README), attivo a livello utente in ogni
cartella. Il `.claude/settings.json` tiene solo i permessi per chi apre la sessione qui dentro.

## Configurare il form di contatto

In sviluppo il form funziona **senza configurazione**: il client Brevo non fa niente ma lo dice, e
il form «riesce» comunque. Per spedire email vere:

1. Copia `.env.example` in `.env` e riempi i valori `CONTACT_*`.
2. Imposta `BREVO_API_KEY` in locale nel `.env` e, per i deploy, nelle impostazioni del progetto
   Vercel (è un segreto solo lato server, mai in git).
3. Verifica DKIM, SPF e DMARC del dominio mittente in Brevo prima del go-live: senza, la produzione
   rifiuta di spedire — di proposito, così nessun contatto si perde in silenzio.

## Configurare consenso e analytics

Niente parte finché non lo configuri: senza variabili d'ambiente il sito non rende nessun banner,
non carica nessun tag e non scrive nessun cookie non essenziale. Per accenderlo:

1. Crea per il cliente il sito iubenda con la sua cookie policy, e il container GTM.
2. Imposta `PUBLIC_GTM_ID`, `PUBLIC_IUBENDA_SITE_ID` e `PUBLIC_IUBENDA_COOKIE_POLICY_ID` — su Vercel
   come variabili **Config**, mai Secret (una variabile Secret arriva alla build come la
   stringa letterale `[SENSITIVE]`). Sono id pubblici che finiscono nel bundle, non segreti. In un
   sito con più lingue iubenda dà un id di policy per lingua: `PUBLIC_IUBENDA_COOKIE_POLICY_ID`
   resta quello della lingua di default, e `PUBLIC_IUBENDA_COOKIE_POLICY_IDS` porta le altre come
   coppie `lingua:id` separate da virgole, per esempio `en:12345678,de:87654321`.
3. **La CSP non si tocca**: gli host di GTM e iubenda stanno già in `src/lib/csp/directives.ts`, da
   cui la policy si genera in fase di build, e `vercel.json` porta solo `frame-ancestors`. Un
   fornitore in più va in `directives.ts`, mai in `vercel.json`: `docs/guides/deploy-ops.md` §
   Tracciamento e Consent Mode v2.
4. Verifica su una preview, accettando e rifiutando, con GA4 Realtime e la console aperti: prima del
   consenso a Google non deve arrivare niente, e nessuna richiesta deve essere bloccata dalla CSP.

L'id di policy di una lingua è quello che riceve il banner delle sue pagine, e con lui le sue
`/privacy` e `/cookie-policy` portano al documento ospitato su iubenda.com; una lingua senza il suo
id dice che il documento non è disponibile. Tutto questo sta nel piano Free. Con un piano che
comprende l'API dei documenti si imposta anche `IUBENDA_DOCUMENTS_API=true`, e le due pagine portano
il testo della policy. È scaricato in fase di build, quindi una modifica su iubenda arriva sul sito
solo al deploy successivo: i due piani e la procedura sono in `docs/guides/deploy-ops.md`
§ Ricostruire le pagine legali dopo una modifica alle policy.

## Aggiungere un webfont

Il design system legge `--font-stack-base` e `--font-stack-display` (con un fallback a system-ui), e
`--font-stack-mono` (con un fallback allo stack mono di Tailwind), quindi un webfont è solo
configurazione:

1. In `astro.config.mjs` aggiungi la voce `fonts` (API font di Astro) con
   `cssVariable: '--font-stack-base'` (e/o `--font-stack-display`) e
   `fallbacks: ['system-ui', 'sans-serif']`; per il mono `cssVariable: '--font-stack-mono'` e
   `fallbacks: ['ui-monospace', 'monospace']`.
2. Rendi `<Font cssVariable="--font-stack-base" preload />` nell'`<head>` del guscio
   (`src/layouts/document.astro`).

Nessuna modifica ai componenti né al CSS: `--font-sans`, `--font-display` e `--font-mono` in
`globals.css` puntano già a quegli agganci.

## Generatori da riga di comando

`pnpm gen` (menu interattivo) oppure direttamente:

- `pnpm gen:section` — sezione di una pagina a sezioni, di default la homepage: schema Zod, YAML
  piatto e componente, iniettati nell'unione, nello strato dati e nei marcatori `@gen` della pagina.
- `pnpm gen:page` — pagina statica, o dinamica `[slug]` con `getStaticPaths`; i percorsi annidati
  sono supportati (`legal/privacy`). Titolo e descrizione nascono come chiavi di dizionario,
  iniettate in ogni lingua di `src/i18n/strings/`.
- `pnpm gen:component` — componente `.astro` nativo secondo la ricetta cva più `cn()`.
- `pnpm gen:collection` — content collection di dati YAML o di documenti MD, con schema e contenuto
  di esempio, registrata in `content.config.ts`; oppure una pagina a sezioni completa di barrel,
  strato dati, pagina e prima sezione.

I generatori e i loro template arrivano da `@elia97/officina`: i comandi qui sopra chiamano
`officina gen`. Un generatore proprio del progetto va in `officina.generators.mjs`, nella radice, con
la firma di un plopfile (`export default function (plop)`), e compare nel menu accanto a quelli del
pacchetto.

Contratti che vale la pena conoscere (il dettaglio è in `docs/guides/content-collections.md`):

- i generatori **falliscono rumorosamente**: gli input si validano sui valori trasformati, ogni
  punto di aggancio dell'iniezione si verifica in un pre-volo **prima che venga scritto un solo
  file**, e il gate post-generazione (`astro sync` più `pnpm run check`) fa fallire il giro a ogni
  errore;
- se il gate post-generazione fallisce, i file generati restano su disco per essere ispezionati: il
  messaggio d'errore dice come tornare indietro (`gen:section` modifica anche tre file esistenti,
  `gen:page` e la pagina a sezioni di `gen:collection` i dizionari, da riportare con `git checkout`);
- non rinominare gli ancoraggi dell'iniezione (`export const collections`, `<nome>CollectionSchema`,
  `get<Nome>Sections`, i marcatori `@gen:<nome>-*` di ogni pagina a sezioni, la costante esportata
  di ogni dizionario): i generatori li verificano e si fermano con l'errore di contratto, e
  `pnpm run doctor`, dentro `pnpm run ci`, li verifica tutti, quindi una rinomina si ferma al gate
  invece che al lancio del generatore. Gli ancoraggi sono una delle sette sezioni che misura — le
  altre guardano i punti di aggancio dei generatori, script, dipendenze e strumenti, residui di ciò
  che è uscito, preset, workflow e Dependabot, e `officina.config.ts`, e stanno in
  `docs/ARCHITECTURE.md`.

## Aggiungere una lingua

Il template arriva con una lingua sola (`it`) e i binari i18n già posati: una seconda lingua è
puramente additiva.

1. `astro.config.mjs` — aggiungi il codice della lingua a `i18n.locales`.
2. `src/lib/site.ts` — aggiungi il suo tag BCP 47 a `localeTags`.
3. `test/stubs/astro-config-client.ts` — rispecchia il nuovo elenco di lingue. Fa le veci di
   `astro:config/client` negli unit test, quindi uno stub vecchio li lascia verdi mentre asseriscono
   contro la configurazione di prima.
   (I passi da 1 a 3 sono tenuti insieme da `src/i18n/locale-config.test.ts`.)
4. `src/i18n/strings/<lingua>.ts` — esporta un `Record<UIKey, string>`; il compilatore costringe a
   coprire ogni chiave.
5. `src/i18n/ui.ts` — registra il dizionario nuovo in `dictionaries`. Se il progetto ha dizionari di
   dominio, ognuno vuole il suo `src/i18n/<dominio>/<lingua>.ts`, registrato nel suo `index.ts`, e il
   type-check si ferma finché manca (`docs/guides/content-collections.md` § Dizionari di dominio).
6. `src/i18n/segments-by-locale.ts` — mappa i segmenti di URL di primo livello che cambiano
   (`contatti` → `contact`); quelli non mappati passano così come sono.
7. Contenuti: aggiungi i file `src/content/<collection>/<lingua>/…` (il contenuto nella lingua di
   default resta piatto, e i loader lo impongono).
8. Pagine: rispecchia l'albero di default sotto `src/pages/<lingua>/…`;
   `getHomepageSections(Astro.currentLocale)` e `useTranslations(Astro.currentLocale)` risolvono già
   per lingua. 404 e 500 restano fuori: la 404 della radice la serve sempre Vercel, la 500 della
   radice la rende la funzione, e tutte e due dichiarano già la sola lingua di default.
9. Consenso: con iubenda configurato, l'id di policy della lingua nuova va in
   `PUBLIC_IUBENDA_COOKIE_POLICY_IDS` (§ Configurare consenso e analytics, sopra). Senza, le sue
   pagine legali dicono che il documento non è disponibile.

I link della chrome passano da `localizedHref(Astro.currentLocale, path)` (vedi header e footer),
quindi nav e URL legali si localizzano senza toccare i componenti. Le CTA dei contenuti — i bottoni
dell'hero, di `cta-banner` e delle sezioni di `gen:section` — passano da `ctaHref()`, che localizza
i percorsi relativi e lascia come sono ancore, URL esterni, `mailto:` e `tel:`.

Il selettore di lingua compare da solo nell'header e nella nav mobile quando una pagina esiste in
almeno due lingue. Una pagina che non esiste in tutte dichiara le sue con la prop `locales` del
layout, `<MainLayout locales={['it']}>`: alternate hreflang e selettore leggono la stessa lista, come
spiega la politica degli URL in `docs/guides/seo.md`. Una pagina che esiste in una lingua ma non va
indicizzata, come una legale non ancora tradotta, si elenca invece in `NOINDEX_PATHS`
(`src/lib/seo/crawl-paths.ts`): che cosa ne segue lo dice `docs/guides/seo.md` § Sitemap e robots.

## Secret di release

L'automazione di release (`release-please.yml`) ha bisogno di questi secret impostati a mano su
GitHub — `gh secret set <NOME>` da dentro il repo, oppure Settings → Secrets and variables →
Actions:

- `RELEASE_PLEASE_TOKEN` — PAT fine-grained con `contents:write` e `pull_requests:write`. Serve
  perché la CI non gira sulle PR aperte con il `GITHUB_TOKEN` di default (una protezione di GitHub
  Actions contro la ricorsione): senza, la release PR di release-please non riceverebbe mai il check
  `ci`. Nei siti con il pannello accende anche l'unione automatica della release dei contenuti, e il suo
  titolare è la persona che un commento avvisa quando del codice la ferma
  (`docs/guides/deploy-ops.md` § Flusso di release).
- `VERCEL_TOKEN` — token di accesso Vercel (vercel.com/account/tokens).
- `VERCEL_ORG_ID` e `VERCEL_PROJECT_ID` — da `.vercel/project.json`, dopo aver lanciato `vercel
  link` una volta in locale.

Finché i tre secret di Vercel non ci sono tutti, `deploy.yml` si salta in modo pulito, senza
fallire.

## Il lavoro di tutti i giorni

- I pezzi nuovi si cominciano dai generatori (`pnpm gen:*`), che emettono codice già sulle
  convenzioni del progetto (§ Generatori da riga di comando, sopra).
- Le issue di una milestone si seminano con `/metodo:milestone <nome-blueprint>|<N>`, e ognuna si
  implementa con `/metodo:pr <numero-issue>`: nessuno dei due committa, pusha o apre PR di sua
  iniziativa.

Le convenzioni `[HARD]` complete stanno in `metodo.md` del plugin; lo stack in `CLAUDE.md` e la
panoramica in `docs/ARCHITECTURE.md`.

## Allineamento a vetrina

La base di questo repository si cambia in `vetrina` e scende qui con il cherry-pick dei suoi commit.
`.upstream`, alla radice, dice fin dove è arrivata: `repository` è il template da cui scende,
`commit` l'ultimo commit di `vetrina` già letto. Lo aggiornano soltanto le PR di allineamento.

Il giro lo fa questo repository, e allo stesso modo ogni repository che poggia direttamente su
`vetrina` con un suo `.upstream`. Un progetto nato da qui non lo fa: si riallinea a `ecommerce` al
cancello, con il passo 7, e `.upstream` gli resta come dato, perché dice su quale `vetrina` poggia
la base.

Una volta sola, nel checkout:

```bash
git remote add vetrina git@github.com:Elia97/vetrina.git
```

A ogni giro:

1. Si legge che cosa è arrivato in `vetrina` dopo `.upstream`:

   ```bash
   git fetch vetrina
   git log --oneline --reverse "$(sed -n 's/^commit=//p' .upstream)..vetrina/main"
   ```

2. Se l'elenco non è vuoto, si apre una issue `chore(vetrina): allineamento fino a <sha7>`, con
   l'esito di ogni commit: scende, non scende, o scende in parte e perché. Il tipo è `chore` perché
   il template non si rilascia; un repository che si rilascia usa un tipo rilasciabile quando il giro
   porta codice che deve arrivare in produzione.
3. Sul branch della issue si porta un commit alla volta, nell'ordine dell'elenco, con
   `git cherry-pick --no-commit <sha>`. Non scendono:
   - i `chore(deps)` e i `chore(deps-dev)`: le versioni, qui, le porta il Dependabot di questo
     repository;
   - i `docs(roadmap)` che toccano le milestone o la tabella di `docs/ROADMAP.md`: la roadmap di
     `vetrina` non è quella di qui.

   Scende invece un `docs(roadmap)` che tocca l'intestazione di `docs/ROADMAP.md`, cioè il modello
   delle milestone e le regole di stima: è l'impalcatura comune ai due template, e i progetti nati
   da qui la ereditano. Se il commit tocca le due parti, scende soltanto l'intestazione.
4. README e `CLAUDE.md` si portano a mano: le modifiche di `vetrina` si riscrivono nel testo di qui,
   e in un conflitto vale la versione di qui.
5. `pnpm-lock.yaml` resta quello di questo repository e, dopo un commit che cambia le dipendenze, si
   rigenera con `pnpm install`.
6. `.upstream` passa all'ultimo SHA letto, anche quando quel commit non scende.
7. Si verifica con `pnpm run ci`, `pnpm run build`, `pnpm run test:e2e` e `pnpm run doctor`, più
   `git diff --stat vetrina/main HEAD`. Il diff mostra i file dell'identità — questo README,
   `CLAUDE.md`, `docs/ARCHITECTURE.md`, `package.json` e `.upstream` —, lo strato ecommerce e, finché
   i due Dependabot non si pareggiano, versioni diverse in `package.json` e `pnpm-lock.yaml`: il giro
   è a posto quando non mostra nient'altro.

La cadenza: un controllo il lunedì, e un giro obbligatorio prima di far nascere un progetto.
