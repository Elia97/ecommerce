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
> design nuovo conta come nuova, fuori dalla stima già detta. Il **disegno** vale **una giornata più
> 0,25 per pagina** quando il committente non porta il design, e ogni pagina si disegna prima di
> svilupparla. Comprende due giri di correzioni, uno sulla direzione e uno sulle pagine; dal terzo si
> conta a quarti di giornata. Con il design pronto la voce non c'è, con il solo logo resta intera,
> con una parte delle pagine si tolgono la direzione, che è la giornata, e le pagine già disegnate.
> Una pagina aggiunta, o rifatta quando è già sviluppata, vale allora **0,75**. Le **funzionalità con
> logica** si stimano a giudizio, per milestone: dopo le prime 3–5 milestone chiuse il resto si
> riconta al ritmo misurato, e la stima detta resta il tetto. Sono tutte **sforzo minimo** — le
> giornate effettivamente maturate si consolidano a fine periodo. Si stima
> per milestone, mai per sotto-task: sommare le stime dei sotto-task compra precisione apparente e
> costa accuratezza vera.
> La stima, che è un'offerta nel sistema e non un file di questo repo, è derivata dalla colonna
> `gg` qui sotto e non si scrive mai prima.

## Status

| # | Milestone | Fase | gg | Status |
|---|---|:-:|:-:|---|
| 1 | \<nome> | 1 | \<n> | 🔲 planned |
| | **TOTALE** | | **\<n>** | |

<!-- Legenda: 🔲 planned (non ancora seminata) · 🟡 seeded (issue aperte su GitHub) · 🟢 done (Milestone GitHub chiusa) -->

## Dipendenze

<!-- Quale milestone non può partire prima di quale, e perché: è ciò che rende difendibile l'ordine
delle fasi quando il cliente chiede di anticipare qualcosa. -->

```text
1 (<nome>)
 └→ …
```

## Milestone 1 — \<nome>

**Fonte:** \<template `<nome-template>` | bespoke>
**GitHub Milestone:** non ancora seminata
**Fase 1** · **\<n> gg**

<!-- Da una a tre frasi: che cosa esiste alla fine della milestone che prima non c'era. Uno stato
del mondo, non un elenco di attività. -->

| Sotto-task | Issue |
|---|---|
| \<titolo del sotto-task, in forma Conventional Commit> | — |

### 1.1 \<titolo del sotto-task, in forma Conventional Commit>

<!-- Da una a tre frasi di ambito, che diventano la prosa della issue. Sotto il titolo possono stare
le righe `dipende da: 1.<k>` e `✅ già fatto in #<PR>`. -->

Checklist:
- [ ] \<voce verificabile>
