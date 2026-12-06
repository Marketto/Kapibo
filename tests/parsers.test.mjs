// Dati inventati: nessuno scontrino o documento reale.
import test from "node:test";
import assert from "node:assert/strict";
import { parseAmount, findAmounts } from "../js/money.js";
import { findChain, fillDiscounts, splitCoupon, recalcCoupon, chooseTotal, dropDupes, parseReceipt, mergeReceipts, joinReceipts } from "../js/parsers/receipt.js";
import { parsePayslip } from "../js/parsers/payslip.js";
import { parseStatement } from "../js/parsers/statement.js";
import { parseBill } from "../js/parsers/bill.js";
import { parseMeter } from "../js/parsers/meter.js";
import { parseMonth } from "../js/parsers/util.js";
import { guessCats } from "../js/categories.js";

test("importi", () => {
  assert.equal(parseAmount("1.234,56"), 1234.56);
  assert.equal(parseAmount("1,234.56"), 1234.56);
  assert.equal(parseAmount("€ -12,30"), -12.3);
  assert.equal(parseAmount("4,50-"), -4.5);
  assert.equal(parseAmount("1 234,56"), 1234.56);
  assert.equal(parseAmount("abc"), null);
  assert.deepEqual(findAmounts("LATTE 4% 1,29"), [1.29]);
});

test("mesi", () => {
  assert.equal(parseMonth("novembre 2021"), "2021-11");
  assert.equal(parseMonth("Dec 2022"), "2022-12");
  assert.equal(parseMonth("11/2021"), "2021-11");
  assert.equal(parseMonth("März 2023"), "2023-03");
});

test("scontrino", () => {
  const r = parseReceipt(`SUPERMERCATO FANTASIA
VIA DEI SOGNI 1
DOCUMENTO COMMERCIALE
DESCRIZIONE IVA PREZZO
LATTE INTERO 1L 4% 1,29
PANE CASERECCIO 4% 2,10
DETERSIVO PIATTI 22% 1,99
SCONTO -0,50
2 x 0,89
YOGURT BIANCO 4% 1,78
SHAMPOO DELICATO 22% 3,49
SUBTOTALE 10,15
TOTALE COMPLESSIVO 10,15
BUONI PASTO 8,00
PAGAMENTO CONTANTE 2,15
19/11/2026 18:30`);
  assert.equal(r.items.length, 5);
  assert.equal(r.total, 10.15);
  assert.equal(r.sum, 10.15);
  assert.equal(r.vouchers, 8);
  assert.equal(r.date, "2026-11-19");
  assert.equal(r.items[2].amount, 1.49);
  assert.deepEqual(guessCats(r.items[0].name), ["food"]);
  assert.deepEqual(guessCats(r.items[2].name), ["clean"]);
  assert.deepEqual(guessCats(r.items[4].name), ["hygiene"]);
});

test("busta paga", () => {
  const r = parsePayslip(`AZIENDA ESEMPIO SRL
Cedolino mese di Ottobre 2026
TOTALE COMPETENZE 3.000,00
BUONI PASTO 20 8,00
NETTO IN BUSTA 1.987,65`);
  assert.equal(r.net, 1987.65);
  assert.equal(r.month, "2026-10");
  assert.equal(r.vouchers, 160);
});

test("estratto conto", () => {
  const r = parseStatement(`02/11/2026 PAGAMENTO POS SUPERMERCATO FANTASIA 45,20
05/11/2026 ACCREDITO STIPENDIO AZIENDA ESEMPIO 1.987,65
07/11/2026 ADDEBITO SDD FORNITORE LUCE 60,00
SALDO FINALE 3.000,00`);
  assert.equal(r.rows.length, 3);
  assert.equal(r.rows[0].amount, -45.2);
  assert.equal(r.rows[1].salary, true);
  assert.equal(r.rows[2].amount, -60);
  assert.deepEqual(guessCats(r.rows[0].desc), ["food"]);
});

test("bolletta", () => {
  const r = parseBill(`Bolletta energia elettrica
Periodo dal 01/09/2026 al 31/10/2026
Consumo fatturato 250 kWh
Totale da pagare € 95,40
Scadenza 20/11/2026`);
  assert.equal(r.kind, "elec");
  assert.equal(r.amount, 95.4);
  assert.equal(r.cons, 250);
  assert.equal(r.freq, "2m");
  assert.equal(r.period.to, "2026-10-31");
});

test("contatore", () => {
  assert.equal(parseMeter("A1 0 1 2 3 4,5 kWh").value !== null, true);
  assert.equal(parseMeter("03280,051").value, 3280.051);
  assert.equal(parseMeter("03280,05\nGAS 03280,051 m3").value, 3280.051);
});

test("scontrino: catena dal sito, quantità 'PZ x' sopra il prodotto", () => {
  const r = parseReceipt(`*EURO* *SN*
VIA INVENTATA 9 - CITTA' FINTA
www.eurospin.it
CASSA 2
DOCUMENTO COMMERCIALE
DESCRIZIONE PREZZO(€) IVA
SHOPPER CARTA 0.15 L
3 PZ x 1.20 EUR/PZ
ACQUA NATURALE 1,5L 3.60 L
TOTALE COMPLESSIVO 3.75
PAGAMENTO ELETTRONICO 3.75
02/01/26 10:00`);
  assert.equal(r.store, "Eurospin");
  assert.equal(r.items.length, 2);
  assert.equal(r.items[1].qty, 3);
  assert.equal(r.items[1].amount, 3.6);
  assert.equal(r.sum, 3.75);
  assert.equal(r.total, 3.75);
});

test("scontrino: catena scritta nel testo", async () => {
  const { findChain } = await import("../js/parsers/receipt.js");
  assert.equal(findChain("ESSELUNGA S.p.A.\nVIA FINTA 1"), "Esselunga");
  assert.equal(findChain("Grazie e arrivederci\nwww.negoziofinto.it"), "Negoziofinto");
  assert.equal(findChain("SUPERMERCATO FANTASIA"), null);
});

test("scontrino: nome sopra il prezzo, codici articolo, simboli nei nomi", () => {
  const r = parseReceipt(`NEGOZIO DI MOBILI FINTO
VIA INVENTATA 1
DOCUMENTO COMMERCIALE
Art/Ean 10000001
6 polp verdure/pure     6,00  1
 Salsa alla panna,
Art/Ean C0000002
Aranciata
   3 x   2,00           6,00  1
Art/Ean 10000003
| wrap pollo »          4,50  1
Art/Ean 10000004
Torta mele
                        3,20  1
Un buono da gustare!
TOTALE COMPLESSIVO     19,70
di cui IVA              1,79`);
  assert.deepEqual(r.items.map(i => [i.name, i.amount, i.qty || 1]), [["6 Polp Verdure/pure", 6, 1], ["Aranciata", 6, 3], ["Wrap Pollo", 4.5, 1], ["Torta Mele", 3.2, 1]]);
  assert.equal(r.sum, 19.7);
  assert.equal(r.total, 19.7);
});

test("categorie: prodotti e negozio insieme", async () => {
  const { guessReceipt, storeCat, storeKey } = await import("../js/categories.js");
  const food = [{ name: "6 Polp Verdure/pure", amount: 6 }, { name: "Aranciata", amount: 6 }, { name: "Wrap Pollo", amount: 4.5 }, { name: "Xyzq Abc", amount: 3.2 }];
  const a = guessReceipt(food, "IKEA");
  assert.deepEqual(a.cats.map(c => c[0]), ["food", "food", "food", "food"]); // la riga ignota segue la maggioranza
  assert.equal(a.main, "food");
  const b = guessReceipt([{ name: "Xyzq", amount: 30 }, { name: "Kallax Q", amount: 50 }], "IKEA");
  assert.deepEqual(b.cats.map(c => c[0]), ["home", "home"]); // nulla di riconosciuto: vale il negozio
  assert.equal(storeCat("Supermercato Finto"), "food");
  assert.equal(storeCat("Eurospin"), "food");
  const rules = { [storeKey("Bottega Finta")]: ["gifts"] };
  assert.equal(guessReceipt([{ name: "Xyzq", amount: 5 }], "Bottega Finta", rules).main, "gifts");
});

test("scontrino: totale con lo zero letto come %", () => {
  const r = parseReceipt("PANE 1,00\nLATTE 29,90\nTOTALE COMPLESSIVO     30,9%");
  assert.equal(r.total, 30.9);
});

test("ocr: ritaglio del foglio chiaro su un fondo colorato", async () => {
  globalThis.location ??= { origin: "http://localhost" };
  const { paperBox } = await import("../js/ocr.js");
  const w = 100, h = 160, d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, paper = x >= 35 && x < 65 && y >= 30 && y < 130;
    const ink = paper && y % 6 === 0 && x > 38 && x < 60;
    [d[i], d[i + 1], d[i + 2], d[i + 3]] = ink ? [40, 40, 50, 255] : paper ? [215, 222, 232, 255] : [205, 160, 110, 255];
  }
  const b = paperBox(d, w, h, 10, 10);
  assert.ok(b && b.x >= 300 && b.x <= 350 && b.w >= 300 && b.w <= 400 && b.h >= 1000 && b.h <= 1100, JSON.stringify(b));
  // foglio che riempie la foto: nessun ritaglio
  for (let i = 0; i < w * h; i++) [d[i * 4], d[i * 4 + 1], d[i * 4 + 2]] = [220, 225, 230];
  assert.equal(paperBox(d, w, h), null);
});

test("scontrino: più letture unite riga per riga finché la somma torna", async () => {
  const a = parseReceipt("NEGOZIO\nVIA FINTA\nX\nPane comune     1,20 1\nBiscotti avena  4,50 1\nLatte intero    1,10 1\nTOTALE COMPLESSIVO 3,80");
  const b = parseReceipt("NEGOZIO\nVIA FINTA\nX\nPane comune     1,20 1\nBiscotti avena  1,50 4\nTOTALE COMPLESSIVO 3,80");
  const m = mergeReceipts([a, b]);
  assert.deepEqual(m.items.map(i => [i.name, i.amount]), [["Pane Comune", 1.2], ["Biscotti Avena", 1.5], ["Latte Intero", 1.1]]);
  assert.equal(m.sum, 3.8);
  assert.equal(mergeReceipts([b, a]).sum, 3.8);
});

test("scontrino: carta stropicciata, nomi e prezzi abbinati per ordine; voce oltre il totale corretta", async () => {
  const { orderText, mergeReceipts } = await import("../js/parsers/receipt.js");
  const L = (text, x, y) => ({ words: text.split(" ").map((w, i) => ({ text: w, bbox: { x0: x + i * 60, y0: y - 10, x1: x + i * 60 + 50, y1: y + 10 } })) });
  // i prezzi sono più in alto di mezza riga rispetto ai nomi (come su carta piegata)
  const lines = [L("NEGOZIO FINTO", 50, 20), L("DESCRIZIONE", 20, 100), L("PREZZO", 700, 100), L("PANE COMUNE", 20, 140), L("1,20", 800, 125),
    L("LATTE FRESCO", 20, 170), L("1,10", 800, 150), L("BISCOTTI", 20, 200), L("2,30", 800, 182), L("ARTICOLI 3", 30, 230), L("TOTALE COMPLESSIVO", 20, 270), L("4,60", 800, 262)];
  const r = parseReceipt(orderText(lines, 1000));
  assert.deepEqual(r.items.map(i => [i.name, i.amount]), [["Pane Comune", 1.2], ["Latte Fresco", 1.1], ["Biscotti", 2.3]]);
  assert.equal(r.total, 4.6);
  const a = parseReceipt("NEG\nVIA\nX\nArt/rs Xyz 7,00\nPane 1,00\nFrittura 93,25\nTOTALE 10,25"), b = parseReceipt("NEG\nVIA\nX\nPane 1,00\nFrittura 93,25\nTOTALE 10,25");
  assert.deepEqual(mergeReceipts([a, b]).items.map(i => i.amount), [1, 9.25]);
});

test("scontrino a peso: nome sopra, riga del peso sporca, «Pz. 1 x» letto male", () => {
  const r = parseReceipt(["MACELLERIA PROVA", "VIA DEI TEST 1", "CITTA 00000", "26-NOV-26 12:12", "NETTO PREZZO IMPORTO", "1. ARROSTO MISTO", "(Pî<‘2 pogy1©'\"9   12,34", "PETTO DI POLLO", "0,500 10,00   5,00", "(PT= 0.006)", "BUSTA COMPOST", "z. 1 Xx =   0,10", "PEZZI 3 TOTALE 17,44"].join("\n"));
  assert.deepEqual(r.items.map(i => [i.name, i.amount]), [["Arrosto Misto", 12.34], ["Petto Di Pollo", 5], ["Busta Compost", 0.1]]);
  assert.equal(r.total, 17.44);
});

test("unione: con il totale letto male vince la lettura da sola più vicina, senza voci sporche", () => {
  const good = { items: [{ name: "Arrosto", amount: 12.34 }, { name: "Pollo", amount: 5 }, { name: "Busta", amount: 0.1 }], total: 17.8, sum: 17.44 };
  const bad = { items: [{ name: "Xq Zz", amount: 9.99 }, { name: "Ale", amount: 17.5 }], total: null, sum: 27.49 };
  const bad2 = { items: [{ name: "Pio O. 006", amount: 5 }, { name: "Cose D18", amount: 3.3 }], total: null, sum: 8.3 };
  const m = mergeReceipts([good, good, bad, bad, bad2, bad2]);
  assert.deepEqual(m.items.map(i => i.amount), [12.34, 5, 0.1]);
});

test("scontrino lungo in due foto: righe sovrapposte tolte, totale dall'ultima", () => {
  const top = parseReceipt(["SUPERMERCATO PROVA", "VIA DEI TEST 1", "CITTA", "DESCRIZIONE PREZZO", "LATTE INTERO 1,29", "PASTA DI SEMOLA 0,99", "BISCOTTI 2,49", "MELE GOLDEN 1,80"].join("\n"));
  const bottom = parseReceipt(["BISCOTTI 2,49", "MELE GOLDFN 1,80", "ACQUA NATURALE 0,35", "DETERSIVO PIATTI 1,99", "TOTALE 8,91", "BUONI PASTO 8,00"].join("\n"));
  const j = joinReceipts(top, bottom);
  assert.equal(j.overlap, 2);
  assert.deepEqual(j.items.map(i => i.amount), [1.29, 0.99, 2.49, 1.8, 0.35, 1.99]);
  assert.equal(j.total, 8.91); assert.equal(j.sum, 8.91); assert.equal(j.vouchers, 8); assert.equal(j.store, "SUPERMERCATO PROVA");
  // senza sovrapposizione: si accodano tutte
  assert.equal(joinReceipts(top, parseReceipt("ACQUA NATURALE 0,35\nTOTALE 6,92")).items.length, 5);
});

test("scontrino lungo: sovrapposizione trovata anche con righe sporche in mezzo", () => {
  const it = (name, amount) => ({ name, amount });
  const a = { items: [it("Latte", 1.25), it("Yogurt Greco", 3.89), it("Farina", 0.59), it("Crema", 1.78), it("Uova Terra", 3.98), it("Roupon Xx", 8.91)], total: null };
  const b = { items: [it("A Pz Eur", 34.97), it("Yogurt Greco", 3.84), it("Farina", 0.59), it("Wo", 6.01), it("Crema", 1.78), it("Yova Terra", 3.98), it("Tortilla", 1.39), it("Tortilla", 1.39)], total: 18.1 };
  const j = joinReceipts(a, b);
  assert.deepEqual(j.items.map(i => i.amount), [1.25, 3.89, 0.59, 1.78, 3.98, 1.39, 1.39]);
  assert.equal(j.total, 18.1);
});

test("formato Lidl: codice articolo, IVA, «Cad … Pz.», coupon sotto la voce, colonna dei prezzi scivolata", () => {
  const r = parseReceipt(["SUPERMERCATO PROVA", "VIA DEI TEST 1", "DOCUMENTO COMMERCIALE", "DESCRIZIONE IVA PREZZO",
    "SET PENTOLE ACCIAIO-0512345", "22%   9,99", "Coupon Points  22%  -0,05",
    "MENSOLA LEGNO-0498765", "22%  19,98", "Cad 9,99 Pz. 2",
    // da qui la colonna dei prezzi è salita di una riga: ogni riga mostra l'importo della riga sotto
    "Coupon Points  22%  1,69", "TORRONE MANDORLE   10%  -0,01", "Coupon Points   10%  2,99", "CUBETTI FORMAGGIO   4%  -@,02", "Coupon Points   4%  1,20", "PANE COMUNE   4%  -0,01", "Coupon Points   4%  0,89",
    "YOGURT BIANCO   10%", "TOTALE COMPLESSIVO 36,65"].join("\n"));
  assert.deepEqual(r.items.map(i => [i.name, i.amount]), [["Set Pentole Acciaio", 9.94], ["Mensola Legno", 19.98], ["Torrone Mandorle", 1.68], ["Cubetti Formaggio", 2.97], ["Pane Comune", 1.19], ["Yogurt Bianco", 0.89]]);
  assert.equal(r.total, 36.65); assert.equal(r.sum, 36.65);
  assert.equal(r.items[1].qty, 2);
});

test("contatore: il display vince sui numeri di serie dell'etichetta", async () => {
  const { parseMeter } = await import("../js/parsers/meter.js");
  const txt = ["@D pr, At = 006988", "24R4E5KAA02114001", "N. 02 114 001", "COD. 24R 4E5 KAA", "Ra=1000 imp/kWh CL.B", "2024"].join("\n");
  const r = parseMeter(txt);
  assert.equal(r.value, 6988);
  assert.ok(!r.options.includes(2114001));
  // senza display: il numero dopo «=» o vicino a kWh, mai la matricola
  assert.equal(parseMeter("Matricola 12345678\nTOT A+ = 012345 kWh").value, 12345);
  // con l'ultima lettura: il valore più vicino sopra di lei
  assert.equal(parseMeter("@D 006988\n006983", { last: 6950 }).value, 6983);
});

test("contatori: rulli con le linee lette come 1, zeri davanti, cifra di rumore", async () => {
  const { parseMeter } = await import("../js/parsers/meter.js");
  assert.equal(parseMeter("7 012121211 \\ i").value, 2221);
  assert.equal(parseMeter("ELS3034015709107\n'004596 - 35\nTariffa. F3").value, 4596);
});

test("buoni pasto: righe ripetute non si sommano; zero barrato corretto con totale − pagato in altro modo", () => {
  const r = parseReceipt(["SUPERMERCATO PROVA", "VIA 1", "CITTA", "DESCRIZIONE", "PANE COMUNE 4% 20,00", "PASTA 4% 23,05",
    "TOTALE COMPLESSIVO 43,05", "Pagamento elettronico 8,05", "Pagamento non riscosso 35,09", "Importo pagato 8, 85",
    "5 x Ticket non riscosso 35,00", "Buoni Pasto: 35,88", "Bancomat: 8,85"].join("\n"));
  assert.equal(r.total, 43.05);
  assert.equal(r.vouchers, 35);
});

test("formato OVS: codice a barre sotto il nome, «1,0 X prezzo», riga del codice che ripete l'importo, sconto riciclo, totale dal pagamento", () => {
  const r = parseReceipt(["NEGOZIO PROVA", "OVS SPA", "Via dei Test 1", "DESCRIZIONE IVA prezzo",
    "MAGLIA PROVA BLU", "8051553000001", "1,0 X 20,00", "1 Vit y.", "1 x 20,00", "2889948-036 VI* 20,00", "RICICLIAMO I TUOI AB VI* -1,00",
    "CREMA MANI PROVA", "+ OMAGGIO", "8051553000002", "1,0 X 5,00", "1 x 5,00", "svaghi, Pa VI 5,05", "RICICLIAMO I TUOI AB VI* \"0,50",
    "RICICLIAMO I TUOI AB", "TOTALE COMPLESSIVO", "Pagamento elettronico 23,50", "Importo pagato 23,50"].join("\n"));
  assert.equal(r.store, "OVS");
  assert.deepEqual(r.items.map(i => [i.name, i.amount]), [["Maglia Prova Blu", 19], ["Crema Mani Prova + Omaggio", 4.5]]);
  assert.equal(r.total, 23.5);
});

test("«Pagamento elettronico» in testa non fa credere che sia Euronics", () => {
  const r = parseReceipt(["0VS", "Via dei Test 1", "Pagamento elettronico 10,00", "MAGLIA PROVA 10,00", "TOTALE 10,00"].join("\n"));
  assert.equal(r.store, "OVS");
  assert.notEqual(findChain("NEGOZIO PROVA\nPagamento elettronico\nDocumento commerciale"), "Euronics");
});

test("quantità letta male: «1,05 X 5,95» con importo 5,95 è ×1, e «1,0 Xx: 12,95» / «1x» non diventano voci", () => {
  const r = parseReceipt(["NEGOZIO PROVA", "Via dei Test 1", "00100 Roma", "DESCRIZIONE IVA prezzo", "CREMA MANI PROVA", "8051553000002", "1,05 X 5,95", "1 x 5,95", "2903698-000 VI* 5,95",
    "SLIP PROVA", "8051553000003", "1,0 Xx: 12,95", "Ix 12,93", "TOTALE 18,90"].join("\n"));
  assert.deepEqual(r.items.map(i => [i.name, i.amount, i.qty]), [["Crema Mani Prova", 5.95, undefined], ["Slip Prova", 12.95, undefined]]);
});

test("prezzo stampato tre volte: vince quello letto più volte («0,95» con la cifra persa diventa 5,95)", () => {
  const r = parseReceipt(["NEGOZIO PROVA", "Via dei Test 1", "00100 Roma", "DESCRIZIONE IVA prezzo",
    "CREMA MANI PROVA", "8051553000002", "1,0 X 0,95", "1 x 5,95", "RICICLIAMO I TUOI AB VI* -0,32", "TOTALE 5,63"].join("\n"));
  assert.deepEqual(r.items.map(i => [i.name, i.amount]), [["Crema Mani Prova", 5.63]]);
});

test("totale in cifre grandi letto «07,85» e riga del codice «VIs»: il totale si ritrova dalla somma, il codice non è una voce", () => {
  const a = parseReceipt(["NEGOZIO PROVA", "Via dei Test 1", "00100 Roma", "DESCRIZIONE IVA prezzo",
    "MAGLIA PROVA", "8051553000001", "1,0 X 50,50", "1x 50,50", "1234567-004 VIs 50,50", "RICICLIAMO 1 TUOI AB VI 0.50"].join("\n"));
  const b = parseReceipt(["CALZE PROVA", "8051553000004", "1,0:X 37,50", "1x 37,50", "7654321-001 VI* 37,50", "TOTALE COMPLESSIVO", "Pagamento elettronico 07,50"].join("\n"));
  const j = joinReceipts(a, b);
  assert.deepEqual(j.items.map(i => [i.name, i.amount]), [["Maglia Prova", 50], ["Calze Prova", 37.5]]);
  assert.equal(j.total, 87.5);
});

test("sconti persi con la stessa percentuale delle altre voci: si aggiungono se spiegano la differenza col totale", () => {
  const r = fillDiscounts({ total: 50.35, sum: 51.5, items: [
    { name: "Maglia Prova", amount: 19, discount: 1 }, { name: "Gonna Prova", amount: 9.5, discount: 0.5 },
    { name: "Calze Prova", amount: 10 }, { name: "Slip Prova", amount: 10 }, { name: "Busta Prova", amount: 3 }] });
  assert.deepEqual(r.items.map(i => i.amount), [19, 9.5, 9.5, 9.5, 2.85]);
  const same = { total: 40, sum: 51.5, items: [{ name: "A", amount: 19, discount: 1 }, { name: "B", amount: 9.5, discount: 0.5 }, { name: "C", amount: 10 }] };
  assert.equal(fillDiscounts(same), same);
});

test("buono sconto a parte: voci a prezzo pieno, il buono è la differenza col totale pagato", () => {
  const r = splitCoupon({ coupon: true, total: 31.5, items: [
    { name: "Maglia Prova", amount: 19, discount: 1, coupon: 1 }, { name: "Calze Prova", amount: 10 }, { name: "Busta Prova", amount: 3 }] });
  assert.deepEqual(r.items.map(i => i.amount), [20, 10, 3]);
  assert.equal(r.couponAmt, 1.5);
  const noC = { total: 30, items: [{ name: "A", amount: 19, discount: 1 }] };
  assert.equal(splitCoupon(noC), noC);
  assert.equal(parseReceipt("NEGOZIO\nVia Test 1\n00100 Roma\nDESCRIZIONE\nMAGLIA 10,00\nPagato con buoni pasto 8,00\nTOTALE 10,00").coupon, undefined);
});

test("codice a barre: stesso prodotto tra due foto anche col nome illeggibile, e il nome si ripara", () => {
  const a = parseReceipt(["NEGOZIO PROVA", "Via dei Test 1", "00100 Roma", "DESCRIZIONE IVA prezzo",
    "MAGLIA PROVA", "8051553922365", "1,0 X 10,00", "1x 10,00", "CREMA MANI PROVA", "8051553000002", "1,0 X 5,00", "1x 5,00"].join("\n"));
  const b = parseReceipt(["Cxr Nq0002 Si", "1,0 X 5,00", "1x 5,00", "CALZE PROVA", "8051553828612", "1,0 X 8,00", "1x 8,00", "TOTALE 23,00"].join("\n"));
  const j = joinReceipts(a, b);
  assert.deepEqual(j.items.map(i => [i.name, i.amount]), [["Maglia Prova", 10], ["Crema Mani Prova", 5], ["Calze Prova", 8]]);
});

test("totale con le cifre su righe a parte, a destra: vale l'importo solo ripetuto vicino a «Totale» e «Pagamento»", () => {
  const r = parseReceipt(["NEGOZIO PROVA", "Via dei Test 1", "00100 Roma", "DESCRIZIONE IVA prezzo",
    "MAGLIA PROVA 20,00", "GONNA PROVA 10,00", "SCONTO -2,00", "TOTALE COMPLESSIVO", "0,00", "di cui IVA", "28,00", "Pagamento elettronico", "28,00", "Importo pagato"].join("\n"));
  assert.equal(r.total, 28);
});

test("buono su ogni voce, totale non letto: la stessa percentuale vale anche dove lo sconto non si è letto", () => {
  const r = splitCoupon({ coupon: true, couponLines: 3, total: null, items: [
    { name: "Maglia Prova", amount: 19, discount: 1, coupon: 1 }, { name: "Gonna Prova", amount: 9.5, discount: 0.5, coupon: 1 }, { name: "Calze Prova", amount: 10 }] });
  assert.deepEqual(r.items.map(i => i.amount), [20, 10, 10]);
  assert.equal(r.couponAmt, 2);
});

test("buono con una voce doppia: col totale si trova il doppione (prezzo netto = avanzo) e si toglie", () => {
  const r = recalcCoupon({ total: 38, couponRate: 0.05, items: [
    { name: "Maglia Prova", amount: 20 }, { name: "Crema Prova", amount: 10 }, { name: "Crema Prova", amount: 10 }, { name: "Crema Prova", amount: 10 }] });
  assert.equal(r.items.filter(i => i.on !== false).length, 3);
  assert.equal(r.items[3].dupe, 1);
  assert.equal(r.couponAmt, 2);
});

test("totale tra più letture: «87,89» e «87,85» → vince quello che torna con voci e buono", () => {
  const r = { coupon: true, couponLines: 3, total: null, sum: 38.1, items: [
    { name: "Maglia Prova", amount: 19, discount: 1, coupon: 1 }, { name: "Gonna Prova", amount: 9.5, discount: 0.5, coupon: 1 }, { name: "Calze Prova", amount: 10 }] };
  assert.equal(chooseTotal(r, [38.04, 38.04, 38, 0.02, 0.25]), 38);
});

test("voce doppia senza buono: col totale si toglie quella col gemello (nome troncato), non l'altra uguale di prezzo", () => {
  const r = dropDupes({ total: 22.85, items: [{ name: "1pk Short Ha Rio Red", amount: 5.95 }, { name: "1pk Short Ha Amber Brown", amount: 5.95 }, { name: "Pk Short Ha Amb", amount: 5.95 }, { name: "Maglia Prova", amount: 10.95 }] });
  assert.deepEqual(r.items.map(i => i.on !== false), [true, true, false, true]);
  assert.equal(r.sum, 22.85);
});
