# Mappa del codice (leggi questa prima di aprire i file)

| File | Cosa | Funzioni chiave |
|---|---|---|
| `js/app.js` | UI. Sezioni con commento `// ---------- nome ----------`: avvio, azioni, mese, dialoghi, scansione, consumi, grafici, altro, sync, service worker | `render`, `onAction` (mappa `data-act`), `dialog`, `catChips`, `entryDialog`, `incomeDialog` (entrate come le spese), `recDialog`/`recCard`/`syncRecurring` (spese fisse: js/recurring.js `planEntries`, `amountAt`, `nextDue`; raccolta `recurring`, spese «rec-<id>-<mese>»), `balanceDialog` (saldi dei conti: mese a scelta, conti in settings.accounts aggiunti e tolti dall'utente, contanti fissi in fondo con id "cash", months[m].bal → end), `bindTot` (totale del mese sotto le chip), `startScan`, `review*`, `saveReceipt`, `view*` |
| `js/store.js` | Schema, IndexedDB, merge, calcoli | `createStore` (`put`, `putMany`, `remove`, `setMonth`, `learn`, `cats`), `merge`, `monthSummary`, `monthsWithData`, `incomeTotals`, `INC_KINDS` (entrate = raccolta `incomes`, schema 2; il saldo iniziale resta in `months[m].start`) |
| `js/categories.js` | Categorie predefinite e parole chiave | `DEFAULT_CATS`, `guessCats`, `isGrocer`, `norm` |
| `js/money.js` | Importi | `parseAmount`, `findAmounts`, `fmt`, `fmtNum`, `round2` |
| `js/parsers/*.js` | Testo → dati (puri, testati) | `parseReceipt`, `parsePayslip`, `parseStatement`, `parseBill`, `parseMeter`, `util.parseMonth` |
| `js/ocr.js` | Ponte verso Schiaccia PDF: `scansione()` carica `window.Scansione`; motore Tesseract condiviso (riserva CDN) | `recognize` (foglio alto con fasce bianche: un pezzo alla volta, `whiteSplits`), `page`, `words`, `variant`, `prepare` (riserva), `pdfText`, `ocrLang`, `meterDisplay` (Scansione.display), `upright` e `meterViews` (Scansione.autoOrient/perOcr/turnCanvas: foto del contatore piccola, dritta e capovolta), `unisciFoto` (Scansione.unisciFoto), `sfondo` (Sfondo di Schiaccia, secondo piano), `engineCached` |
| `js/parsers/receipt.js` | Scontrini: righe, catene, unione delle letture | `parseReceipt`, `findChain`, `layoutText`, `orderText`, `mergeReceipts`, `joinReceipts` (scontrino lungo in più foto), `fillDiscounts` (sconti persi con la stessa percentuale) |
| `js/importer.js` | Vecchio foglio → record | `readWorkbook`, `importSheets`, `fillMerges` |
| `js/stats.js` | Serie, medie, consumi, consigli | `series`, `catAverages`, `usage`, `unitPrice`, `tips`, `voucherBalance` |
| `js/charts.js` | SVG | `donut`, `hbars`, `timeline` |
| `js/mascot.js` | Kapi (kit di app-forge: colori, `SPEC` e parti della capibara) | `mascotSVG`, `KAPI_SVG`, `mount`, `mood`, `gesture`, `say`, `confetti` |
| `js/mascot-kit.js`, `css/mascot.css` | kit della mascotte di app-forge (copia, non si modifica qui) | `buildMascot`, stati, animazioni |
| `tools/icons.mjs` (+ `icona-app.mjs`, `colors.mjs`) | icone dell'app da Kapi (R04 di app-forge) | `npm run icons` |
| `js/sync/` | Cloud | `index.syncNow`, `dropbox.*`, `gdrive.*` |
| `js/cheer.js` | Frasi di Kapi per ogni azione, Kapi amica, serie e traguardi | `cheer`, `cheerTab`, `greet`, `streak`, `milestone`, `friend` |
| `js/stickers.js` | Adesivi da collezionare | `STICKERS`, controllo sblocchi |
| `js/jar.js` | Barattolo dello yuzu (risparmio del mese) | `jarSVG` |
| `js/legal.js` | Privacy e condizioni da accettare (`POLICY_VERSION`), testi in `locales/legal/` | `gate`, `show`, `accepted` |
| `js/tour.js` | Wizard: tutto al primo avvio, solo novità dopo un aggiornamento | `STEPS` (campo `v`), `pick`, `run` |
| `js/install.js` | Installazione (prompt nativo, istruzioni iOS) | `mode`, `install`, `installed` |
| `js/ai.js` | Lettura avanzata facoltativa | `structureReceipt` |
| `js/i18n.js` | Lingue | `LANGS`, `t`, `setLang`, `monthLabel` |
| `tools/icons/icons.mjs` | Disegni delle icone Kapi (griglia 24, tratto 2) | `ICONS` → `npm run icons` |
| `tools/build-font.mjs` | Icone → font `fonts/kapi-icons.woff2` + `css/icons.css` + `fonts/anteprima.html` | potrace, verso dei contorni (`nonzero`) |
| `css/style.css` | Temi `[data-theme]`: `joy` (Capibara gioioso), `onsen`, `night`, `auto` | variabili `--c-*`, `--pattern` |
| `sw.js` | Offline + aggiornamento automatico (`skip` immediato, ricarica quando l'utente è inattivo: `registerSW` in app.js) | cache app (rete prima) + moduli pesanti (cache prima) |
| `css/fonts.css`, `fonts/` | Caratteri ospitati (niente Google Fonts) | `unicode-range`: si scarica solo l'alfabeto usato |

Aggiungere un tipo di documento: skill `nuovo-parser`. Aggiungere testi: skill `traduzioni`.
