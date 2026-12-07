# Roadmap

> Elenco del codice da scrivere. Modello: **una milestone = una GitHub Milestone = N issue = N PR**
> (una issue = una PR = un commit squash). Ogni sezione `## Milestone N` è **bespoke**; le issue si
> implementano con `/metodo:pr <issue-number>`, mai inline da questo file.
>
> Due modi per aggiungere una milestone. Il **percorso bespoke**: si scrive una sezione
> `## Milestone N` qui sotto, poi `/metodo:milestone <N>` la semina — è la strada per tutto ciò che è
> pianificato in anticipo. Il **percorso rapido**: `/metodo:milestone <nome-template>` istanzia un
> blueprint del plugin `metodo` e lo **accoda** come milestone successiva, per i
> blueprint a cui si arriva a metà progetto e mai contro una sezione già scritta qui, dove creerebbe
> un doppione un numero più avanti.
>
> **Le regole di stima.** Una milestone di **sistema** vale **una giornata**, tranne le fondamenta,
> che valgono **mezza giornata** se il progetto parte dal template, perché il template porta già la
> base che costruirebbero. La **messa online** vale **due giornate** anche partendo dal template: è
> lì che il sito finito si prova per intero, e i difetti che ci emergono il template non li toglie.
> Il **front-end** si conta **mezza giornata per pagina**; una pagina già fatta da rifare su un
> design nuovo conta come nuova, fuori dalla stima già detta. Le **funzionalità con logica** si
> stimano a giudizio, per milestone: dopo le prime 3–5 milestone chiuse il resto si riconta al ritmo
> misurato, e la stima detta resta il tetto. Sono tutte **sforzo minimo** — le giornate
> effettivamente maturate si consolidano a fine periodo. Si stima
> per milestone, mai per sotto-task: sommare le stime dei sotto-task compra precisione apparente e
> costa accuratezza vera.
> La stima, che è un'offerta nel sistema e non un file di questo repo, è derivata dalla colonna
> `gg` qui sotto e non si scrive mai prima.

## Status

| # | Milestone | Fase | gg | Status |
|---|---|:-:|:-:|---|
| 1 | Dati e utenti | 1 | 1,5 | 🟢 done |
| 2 | Catalogo, ordini e back-office | 1 | 2,5 | 🟡 seeded |
| | **TOTALE** | | **4** | |

<!-- Legenda: 🔲 planned (non ancora seminata) · 🟡 seeded (issue aperte su GitHub) · 🟢 done (Milestone GitHub chiusa) -->

Lavoro interno sul template, non preventivato a un cliente: la stima serve a ordinare, non a
fatturare. Lo strato si estrae da oguns, dove esiste già: si porta la parte generica, senza dati,
testi né scelte del cliente, e si aggancia alla base di vetrina. Le funzionalità con logica sono
stimate a giudizio; ordini e listini toccano il denaro, dove «plausibile» e «corretto» si
assomigliano, e lì la stima della Milestone 2 è meno affidabile.

## Dipendenze

Le due milestone poggiano sui punti di aggancio di vetrina (Milestone 2 di `Elia97/vetrina`), già
scesi qui con l'allineamento.

```text
1 (Dati e utenti)
 └→ 2 (Catalogo, ordini e back-office): il pannello chiede l'accesso con i ruoli (1.2), e catalogo
    e ordini il livello dati (1.1)
```

Dentro la Milestone 1, la 1.2 viene dopo la 1.1, e la 1.3 dopo la 1.2. Dentro la
Milestone 2, la 2.3 viene dopo il pannello della 2.2, la 2.4 dopo le migrazioni della 2.1 e della
2.3, e la 2.6 per ultima.

## Milestone 1 — Dati e utenti

**Fonte:** bespoke
**GitHub Milestone:** #1 (https://github.com/Elia97/ecommerce/milestone/1)
**Fase 1** · **1,5 gg**

Un progetto nato dal template ha un database Neon con Drizzle, provato in CI su un branch suo per
ogni corsa, e utenti con ruoli che entrano con email e password e la reimpostano da soli.

| Sotto-task | Issue |
|---|---|
| feat(database): il livello dati su Neon con Drizzle, provato in CI su un branch per corsa | #3 |
| feat(auth): Better Auth con i ruoli | #31 |
| feat(auth): l'accesso e la reimpostazione della password, con il ritorno solo a un percorso interno | #32 |

### 1.1 feat(database): il livello dati su Neon con Drizzle, provato in CI su un branch per corsa

Il client Neon, lo schema Drizzle e le migrazioni in `drizzle/`, estratti da `src/lib/db/` di oguns
senza le tabelle del cliente, insieme alla ricetta dei workflow del README di officina, già adottata
in `ci.yml` di oguns: ogni corsa migra un branch Neon suo, figlio di un branch `test` vuoto, e il
deploy applica le migrazioni prima di `vercel build`. Le due metà stanno in una issue sola perché
`features.database` di officina si accende dalla dipendenza `drizzle-orm`, e da lì `officina doctor`,
dentro `pnpm run ci`, fallisce finché `ci.yml` e `deploy.yml` non passano `migrate` e `database-url`.
La CI del template usa un progetto Neon suo, solo per la CI: le PR da fork non ricevono la chiave e
saltano i test di integrazione.

Checklist:
- [ ] `src/lib/db/` con il client e lo schema di base, `drizzle.config.ts` e gli script `db:*`
- [ ] l'applicazione usa la connection string con pooling, le migrazioni quella diretta
- [ ] i test a tre livelli, come in oguns
- [ ] `ci.yml` e `deploy.yml` sulla ricetta di officina, con `NEON_API_KEY` fra i segreti del
      repository e `NEON_PROJECT_ID` fra le variabili
- [ ] il README, § Alla creazione, dice che cosa prepara chi apre un progetto su Neon e su GitHub
- [ ] `docs/ARCHITECTURE.md` descrive il livello dati e le regole delle migrazioni, e § I domini ha
      la riga di `src/lib/db/**`, `drizzle/**` e `drizzle.config.ts`
- [ ] `officina doctor` non segnala niente sui workflow

### 1.2 feat(auth): Better Auth con i ruoli

dipende da: 1.1

Better Auth ospitato dal progetto, con `drizzleAdapter` sulle tabelle di autenticazione e un campo
`role` che l'iscrizione non può scrivere. Il ruolo di default è quello del cliente; gli altri li
assegna lo staff.

Checklist:
- [ ] lo schema di autenticazione fra le migrazioni del progetto
- [ ] i ruoli e la guardia delle pagine e delle azioni riservate
- [ ] la verifica dell'email obbligatoria, con le mail sul layout condiviso di `src/lib/emails/`
- [ ] `src/lib/auth/**` nella riga del livello dati in `docs/ARCHITECTURE.md` § I domini
- [ ] `features.auth` di officina senza lacune in `doctor`

### 1.3 feat(auth): l'accesso e la reimpostazione della password, con il ritorno solo a un percorso interno

dipende da: 1.2

Le pagine di accesso e di reimpostazione della password, rese a richiesta e a caricamento completo,
fuori da `ClientRouter`, perché la CSP delle pagine a richiesta regge solo così. Dopo l'accesso si
torna alla pagina di partenza solo se è un percorso interno.

Checklist:
- [ ] `/accedi` e `/reimposta-password`, con i testi nei dizionari di dominio
- [ ] il percorso di ritorno rifiuta indirizzi esterni e protocolli relativi
- [ ] lo smoke delle pagine rese a richiesta le copre

## Milestone 2 — Catalogo, ordini e back-office

**Fonte:** bespoke
**GitHub Milestone:** #2 (https://github.com/Elia97/ecommerce/milestone/2)
**Fase 1** · **2,5 gg**

Un progetto nato dal template ha un catalogo con listini, categorie e misure, ordini con i loro
corrieri, e un pannello in cui lo staff li gestisce, con una sola migrazione di base da cui partire.

| Sotto-task | Issue |
|---|---|
| feat(database): catalogo, listini, categorie e misure | #37 |
| feat(admin): il pannello del catalogo, con i testi nei dizionari | #38 |
| feat(admin): ordini e corrieri | #39 |
| refactor(database): una sola migrazione di base | #40 |
| docs: i passi dei progetti con database nel README | #41 |
| docs(roadmap): riporta docs/ROADMAP.md all'impalcatura vuota | #42 |

### 2.1 feat(database): catalogo, listini, categorie e misure

Il modello del catalogo di oguns senza le scelte del cliente: prodotti e varianti, listini,
categorie e tipi di misura, con le loro letture e scritture in `src/lib/db/`.

Checklist:
- [ ] lo schema del catalogo e le sue migrazioni
- [ ] le letture e le scritture del catalogo, con i test
- [ ] niente mercati, magazzini né integrazioni di oguns
- [ ] niente attributi né contenuti del cliente: `WEAPON_TYPES`, i testi e i richiami di prodotto

### 2.2 feat(admin): il pannello del catalogo, con i testi nei dizionari

dipende da: 2.1

Il pannello riservato allo staff per prodotti, listini e categorie, nel layout del pannello
estratto da `src/layouts/admin.astro` di oguns sul guscio del documento di vetrina: pagine a
caricamento completo, azioni nel registro di `src/actions/index.ts` e testi nei dizionari di
dominio. Le impostazioni di oguns — il messaggio della topbar, i prodotti in evidenza, le FAQ — sono
scelte del cliente e restano dei progetti.

Checklist:
- [ ] il layout del pannello, con la navigazione fra le sue pagine
- [ ] le pagine di `/admin` per il catalogo, protette dalla guardia dei ruoli
- [ ] le azioni del pannello nel registro delle azioni, con i test
- [ ] i testi del pannello nei dizionari, non nel markup

### 2.3 feat(admin): ordini e corrieri

dipende da: 2.1, 2.2

Gli ordini e le loro transizioni di stato, i corrieri con il link di tracciamento, e le pagine del
pannello che li gestiscono. Senza carrello, checkout né pagamenti, che restano dei progetti: dello
schema di oguns salgono le righe, gli indirizzi, i totali in centesimi, il corriere con il codice di
tracciamento e le transizioni; restano fuori le colonne di pagamento, IVA, magazzino e integrazioni,
e gli stati legati al pagamento (`held`, `refunded`, `declined`) li aggiunge il progetto con il
checkout.

Checklist:
- [ ] lo schema degli ordini e dei corrieri e le transizioni di stato, con i test
- [ ] niente colonne né stati del pagamento, dell'IVA, del magazzino o delle integrazioni
- [ ] le pagine del pannello per ordini e corrieri

### 2.4 refactor(database): una sola migrazione di base

dipende da: 2.1, 2.3

Le migrazioni scritte durante la milestone diventano una sola, la base da cui un progetto nuovo
parte.

Checklist:
- [ ] `drizzle/` contiene una sola migrazione, generata dallo schema finale
- [ ] la migrazione comincia con `SET LOCAL lock_timeout`, che `pnpm db:generate` non scrive e
      `src/lib/db/schema/index.test.ts` pretende

### 2.5 docs: i passi dei progetti con database nel README

`README.md` § Alla creazione ha già i passi del database su Neon e su GitHub e quelli
dell'autenticazione, scritti con la 1.1 e la 1.2. Mancano la region del progetto Neon, accanto a
`fra1` delle funzioni, le variabili del database su Vercel e il primo utente dello staff, che nessuno
staff può promuovere: ogni utente nasce `customer`.

Checklist:
- [ ] la region del progetto Neon, accanto alla regione delle funzioni in `vercel.json`
- [ ] le variabili del database su Vercel, per ambiente
- [ ] come nasce il primo utente dello staff

### 2.6 docs(roadmap): riporta docs/ROADMAP.md all'impalcatura vuota

dipende da: 2.1, 2.2, 2.3, 2.4, 2.5

La roadmap di costruzione del template non scende nei progetti: torna all'impalcatura vuota da cui
ogni progetto scrive la sua.

Checklist:
- [ ] `docs/ROADMAP.md` uguale all'impalcatura di vetrina
