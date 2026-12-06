// Scontrino → voci con importo, totale, data, negozio, pagamento con buoni pasto.
import { findAmounts, round2 } from "../money.js";
import { lines, hasAny, findDate, norm } from "./util.js";

const TOTAL = ["totale", "totale complessivo", "total", "totaal", "summe", "gesamt", "gesamtbetrag", "zu zahlen", "importe", "a pagar", "somme", "montant", "razem", "suma", "celkem", "osszesen", "yhteensa", "summa", "totalt", "итог", "итого", "всего", "сума", "σύνολο", "合計", "合计", "总计", "합계", "المجموع", "toplam", "iomlan"];
const SKIP = ["subtotale", "subtotal", "articoli", "totale articoli", "n. pezzi", "pezzi", "iva", "di cui iva", "imponibile", "vat", "mwst", "tva", "ндс", "pagamento", "contante", "contanti", "resto", "carta di credito", "carta credito", "carta di debito", "pagato con carta", "bancomat", "pos", "credito", "debito", "elettronico", "visa", "mastercard", "maestro", "change", "cash", "rückgeld", "wechselgeld", "monnaie", "cambio", "documento commerciale", "scontrino", "cassa", "cassiere", "operatore", "transazione", "punti", "saldo punti", "fidaty", "tessera", "partita iva", "p iva", "piva", "tel", "via", "grazie", "arrivederci", "rt", "n doc", "doc n", "importo pagato", "totale euro", "non riscosso", "sconto in fattura", "valore sconti", "totale sconti"];
const VOUCHER = ["buoni pasto", "buono pasto", "ticket restaurant", "ticket", "edenred", "pluxee", "sodexo", "day", "up day", "yes ticket", "meal voucher", "tickets restaurant", "essen", "gutschein"];
// buoni sconto (OVS «Ricicliamo i tuoi abiti», buoni e coupon): non sono sconti sul prezzo ma un buono speso, da registrare a parte
const COUPON = ["riciclia", "ciclia", "tuoi ab", "uoi ab", "1uo1 ab", "buono sconto", "coupon", "gift card", "carta regalo", "buono acquisto", "voucher"];
const isCoupon = l => hasAny(l, COUPON) && !/pasto|ticket rest|edenred|day\b/i.test(l);
const DISCOUNT = ["sconto", "sc ", "promo", "offerta", "coupon", "risparmio", "riciclia", "ciclia", "tuoi ab", "uoi ab", "1uo1 ab", "rabatt", "remise", "descuento", "discount", "скидка", "割引", "할인"];
const CODE = /^\W*art\s*\/|^\W*(?:art\.?\s*\/?\s*ean|ean|cod(?:ice)?\.?|plu|sku|rif\.?)\b\s*[:.]?\s*[\w-]*\d{4,}/i;
// "2 x 0,89", "5 PZ x 0.89 EUR/PZ", "0,512 KG x 2,49 €/KG"
// "2 x 1,29", "Pz. 1 x 0,10" (OCR: "z. 1 Xx = 0,10")
const QTY = /^(?:(?:p?z|pz|nr?)\.?\s*)?(\d+(?:[.,]\d+)?)\s*(?:pz|pezzi|pc|pcs|n|nr|st|stk|kg|g|lt?)?\.?\s*[\s:]*[x×*]+[\s=:.'"|]*(\d+[.,]\d{2,3})/i;
// riga del peso sotto il nome letta sporca ("(Pî<‘2 pogy1©'"9  29,44"): non è un nome
// OVS e simili: lo stesso prezzo è stampato tre volte («1,0 X 5,95», «1 x 5,95», «codice VI* 5,95»):
// vince quello letto più volte (una cifra persa in una riga non cambia il prezzo)
const altPrice = (it, a) => { if (!it || !(a > 0)) return; (it.alts ||= [it.amount]).push(a); const c = {}; for (const x of it.alts) c[x] = (c[x] || 0) + 1;
  // a parità, se differiscono solo nella prima cifra («0,95» / «5,95»), la cifra persa è quella: vince il più grande
  const cents = x => Math.round(x * 100) % 100, top = Object.entries(c).sort((p, q) => q[1] - p[1] || q[0] - p[0]);
  const best = +top[0][0]; if (c[best] > (c[it.amount] || 0) || (c[best] === c[it.amount] && best > it.amount && cents(best) === cents(it.amount))) it.amount = best; };
// «07,85» con la prima cifra persa: tra 8, 6 e 9 quella che porta più vicino alla somma delle righe (entro il 15%)
function totalFromLz(lz, sum) {
  let best = null; if (!(sum > 0)) return null;
  // prima i valori letti per intero, poi quelli con l'ultima cifra incerta (negativi)
  const sure = (lz || []).filter(v => v > 0), list = sure.length ? sure : (lz || []).map(v => -v);
  for (const v of list) for (const d of [8, 6, 9]) { const t = round2(d * 10 + v); if (Math.abs(t - sum) <= sum * 0.15 && (best == null || Math.abs(t - sum) < Math.abs(best - sum))) best = t; }
  return best;
}
/**
 * Sconti persi (righe chiare, «-0,32» non letto): se le voci con lo sconto hanno tutte la stessa percentuale (OVS
 * «Ricicliamo», promozioni sul totale) e la stessa percentuale sulle voci senza sconto spiega quasi esattamente la
 * differenza tra righe e totale (±3 cent), lo sconto si aggiunge anche a loro.
 */
export function fillDiscounts(r) {
  if (!r || r.total == null || !r.items?.length) return r;
  const its = r.items, diff = round2(r.sum - r.total), withD = its.filter(x => x.discount > 0), noD = its.filter(x => !(x.discount > 0) && x.amount > 0);
  if (diff <= 0.02 || withD.length < 2 || !noD.length) return r;
  const rates = withD.map(x => x.discount / (x.amount + x.discount)), rate = rates.reduce((a, b) => a + b, 0) / rates.length;
  if (rates.some(q => Math.abs(q - rate) > Math.max(0.006, rate * 0.12))) return r;
  const add = noD.map(x => round2(x.amount * rate)), tot = round2(add.reduce((a, b) => a + b, 0));
  if (Math.abs(tot - diff) > 0.03) return r;
  add[add.length - 1] = round2(add[add.length - 1] + diff - tot);
  const items = its.map(x => { const i = noD.indexOf(x); return i < 0 ? x : { ...x, amount: round2(x.amount - add[i]), discount: add[i], ...(withD.every(y => y.coupon) ? { coupon: 1 } : {}) }; });
  return { ...r, items, sum: round2(items.reduce((a, b) => a + b.amount, 0)) };
}
/**
 * Buono sconto a parte: le voci tornano al prezzo pieno (stampato tre volte, letto bene) e il buono è una cifra sola,
 * da registrare come sconto o come rimborso. Vale se lo scontrino nomina un buono: il buono è la differenza tra prezzi
 * pieni e totale pagato (se è tra 0 e il 35%), altrimenti la somma degli sconti-buono letti.
 */
export function splitCoupon(r) {
  if (!r?.items?.length || !(r.coupon || r.items.some(x => x.coupon))) return r;
  // buono su ogni voce (una riga-buono per voce): ogni sconto letto è il buono, anche se la parola si è letta male
  const each = (r.couponLines || 0) >= r.items.length * 0.8, isC = x => x.discount > 0 && (x.coupon || each);
  const items = r.items.map(x => isC(x) ? { ...x, amount: round2(x.amount + x.discount), discount: undefined, coupon: undefined } : x);
  const read = round2(r.items.reduce((a, x) => a + (isC(x) ? x.discount : 0), 0));
  // percentuale del buono, se è la stessa su ogni voce (OVS): serve a stimarlo dove lo sconto non si è letto
  const w = r.items.filter(isC), rates = w.map(x => x.discount / (x.amount + x.discount)), rt = rates.reduce((a, b) => a + b, 0) / (rates.length || 1);
  const rate = w.length >= 2 && each && !rates.some(q => Math.abs(q - rt) > Math.max(0.006, rt * 0.12)) ? rt : null;
  const out = recalcCoupon({ ...r, items, couponRate: rate, couponRead: read });
  return out.couponAmt > 0 ? out : r;
}
/**
 * Buono e voci doppie da prezzi pieni e totale (anche quando il totale lo scrive chi controlla lo scontrino):
 * buono = prezzi pieni − totale se torna con la percentuale del buono (±30%), altrimenti la stima con la percentuale;
 * se avanza ancora quanto una voce che ha un doppione identico, quella voce si toglie (on: false), da ricontrollare.
 */
export function recalcCoupon(r) {
  const items = r.items.map(x => (x.dupe ? { ...x, on: true, dupe: undefined } : x)), on = items.filter(x => x.on !== false), gross = round2(on.reduce((a, b) => a + b.amount, 0));
  const rate = r.couponRate, est = rate ? round2(on.reduce((a, x) => a + x.amount * rate, 0)) : null, T = r.total;
  let d = T != null && T < gross && gross - T <= gross * 0.35 ? round2(gross - T) : est ?? r.couponRead ?? r.couponAmt ?? 0;
  if (est != null && T != null && Math.abs(d - est) > Math.max(0.5, est * 0.3)) {
    d = est; const excess = round2(gross - est - T), key = n => String(n || "").toLowerCase().replace(/[^\p{L}]/gu, "");
    // voce letta due volte (giunta tra le foto): il suo prezzo netto è proprio l'avanzo e ha un gemello identico
    const twin = x => items.some(y => y !== x && y.on !== false && Math.abs(y.amount - x.amount) < 0.005 && ((x.ean && y.ean && eanNear(x.ean, y.ean)) || lcs(key(x.name), key(y.name)) >= Math.min(key(x.name).length, key(y.name).length) * 0.6));
    const cand = [...on].reverse().find(x => Math.abs(round2(x.amount * (1 - rate)) - excess) <= 0.03 && twin(x));
    if (cand) { cand.on = false; cand.dupe = 1; const g2 = round2(gross - cand.amount); d = round2(g2 - T); }
  }
  const g = round2(items.filter(x => x.on !== false).reduce((a, b) => a + b.amount, 0));
  return { ...r, items, sum: g, couponAmt: d > 0 ? round2(d) : 0 };
}
/**
 * Totale tra più letture (la riga del totale, i totali riletti da vicino): 5 e 9, 6 e 8 si scambiano. Vince il valore
 * più ripetuto tra quelli vicini a quanto ci si aspetta dalle voci (somma netta, o prezzi pieni meno il buono stimato);
 * a parità, il più vicino all'atteso. Un valore entro 3 centesimi dall'atteso vince comunque.
 */
export function chooseTotal(r, cands) {
  const vals = [...(cands || []), ...(r.total != null ? [r.total] : [])].filter(x => x > 0); if (!vals.length) return r.total ?? null;
  const sc = splitCoupon(r), exp = sc.couponAmt > 0 ? round2(sc.sum - sc.couponAmt) : r.sum;
  if (!(exp > 0)) return r.total ?? null;
  const c = {}; for (const v of vals) c[v] = (c[v] || 0) + 1;
  const ok = Object.keys(c).map(Number).filter(v => v >= exp * 0.5 && v <= exp * 1.1);
  if (!ok.length) return r.total ?? null;
  const near = ok.filter(v => Math.abs(v - exp) <= 0.03); if (near.length) return near.sort((a, b) => c[b] - c[a])[0];
  return ok.sort((a, b) => c[b] - c[a] || Math.abs(a - exp) - Math.abs(b - exp))[0];
}
/**
 * Voce letta due volte (giunta tra le foto, letture fuse male) per scontrini senza buono: col totale noto, se le voci
 * superano il totale proprio del prezzo di una voce che ha un gemello (stesso prezzo, nome simile o troncato, stesso
 * codice a barre), quella voce si toglie (on: false, dupe), da ricontrollare.
 */
export function dropDupes(r) {
  if (!r?.items?.length || r.total == null) return r;
  const on = r.items.filter(x => x.on !== false), sum = round2(on.reduce((a, b) => a + b.amount, 0)), excess = round2(sum - r.total);
  if (excess < 0.05) return r;
  const key = n => String(n || "").toLowerCase().replace(/[^\p{L}]/gu, "");
  const like = (x, y) => (x.ean && y.ean && eanNear(x.ean, y.ean)) || (() => { const p = key(x.name), q = key(y.name); return p && q && (p.startsWith(q) || q.startsWith(p) || lcs(p, q) >= Math.min(p.length, q.length) * 0.7); })();
  const twin = x => on.some(y => y !== x && Math.abs(y.amount - x.amount) < 0.005 && like(x, y));
  const cand = [...on].reverse().find(x => Math.abs(x.amount - excess) < 0.02 && twin(x));
  if (!cand) return r;
  const items = r.items.map(x => (x === cand ? { ...x, on: false, dupe: 1 } : x));
  return { ...r, items, sum: round2(sum - cand.amount) };
}
// due codici a barre letti dall'OCR: uguali se differiscono al più in 1 cifra (stessa lunghezza) o uno contiene l'altro
export const eanNear = (a, b) => { if (a === b) return true; if (a.length === b.length) { let d = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) d++; return d <= 1; } return Math.min(a.length, b.length) >= 12 && (a.includes(b) || b.includes(a)); };
/** Nomi illeggibili («Cour No2246 Si», «Px»): se un'altra voce ha lo stesso codice a barre e un nome più leggibile, prende quello. */
export function fixNamesByEan(items, more = []) {
  const qual = n => (String(n).match(/\p{L}{3,}/gu) || []).join("").length - (String(n).match(/\d/g) || []).length * 2;
  const pool = [...items, ...more].filter(x => x.ean);
  // nome che ha inghiottito la fine del codice a barre («Cour No2246 Si» ← …0502246): vale come codice
  const tail = it => { const m = String(it.name).match(/\d{4,}/); return m ? m[0] : null; };
  return items.map(it => { const tl = !it.ean && tail(it); if (!it.ean && !tl) return it;
    const g = it.amount + (it.discount || 0);
    const best = pool.filter(x => x !== it && Math.abs(x.amount + (x.discount || 0) - g) < 0.005 && (it.ean ? eanNear(x.ean, it.ean) : x.ean.endsWith(tl))).sort((a, b) => qual(b.name) - qual(a.name))[0];
    return best && qual(best.name) > qual(it.name) + 2 ? { ...it, name: best.name } : it; });
}
const lead0Of = l => /(?:^|[^\d,.])0\d\s?[.,]\s?\d/.test(l);
// totale dagli importi soli vicino a «Totale»/«Pagamento»: quello che compare almeno due volte (il più alto se pari)
function totalFromNear(near) { const c = {}; for (const x of near || []) c[x] = (c[x] || 0) + 1; const t = Object.entries(c).filter(e => e[1] >= 2).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]; return t ? +t[0] : null; }
// voci finte che la fusione di più letture può far passare: righe di sconto o buono («Ricicliano»), codici IVA o
// pezzi di quantità («0 Vi», «Xx», «1x»)
export const junkItem = it => { const n = String(it.name || "").trim(); return (hasAny(n, DISCOUNT) && n.split(/\s+/).length <= 2) || isCoupon(n) || /^\W*\d{6,8}\s?-/.test(n) || /^ricicl/i.test(n)
  || /^\W*\d*\s*(?:v[il1t|]{1,2}[*°te]?|x{1,2})\W*(?:\s\w{1,2})?\W*$/i.test(n) || /^\W*\d+(?:[.,]\d+)?\s*[x×]+\W*$/i.test(n); };
const isDiscLine = l => /(?:^|\s)[-–]\s?\d+[.,]\d{2}/.test(l) || hasAny(l, DISCOUNT);
const junk = s => /^\s*\(/.test(s) || (s.match(/[<>©®"“”‘|{}[\]=^~]/g) || []).length >= 2 || (s.match(/\d/g) || []).length >= (s.match(/\p{L}/gu) || []).length;
const UNIT = /\b(?:eur|euro|€)?\s*\/?\s*(?:pz|pezzo|pezzi|kg|lt?|cad|pc|stk)\b|€|\beur(?:o)?\b/gi;
// Catene note: il nome si cerca in tutto lo scontrino (il logo spesso non si legge), poi il sito www.<nome>.it
const CHAINS = [["eurospin", "Eurospin"], ["esselunga", "Esselunga"], ["ipercoop", "Ipercoop"], ["coop", "Coop"], ["conad", "Conad"], ["lidl", "Lidl"], ["aldi", "Aldi"], ["carrefour", "Carrefour"], ["penny", "Penny"], ["despar", "Despar"], ["eurospar", "Eurospar"], ["interspar", "Interspar"], ["tigros", "Tigros"], ["famila", "Famila"], ["bennet", "Bennet"], ["unes", "Unes"], ["crai", "Crai"], ["todis", "Todis"], ["naturasi", "NaturaSì"], ["tuodi", "Tuodì"], ["in's mercato", "In's"], ["md spa", "MD"], ["pam panorama", "Pam"], ["panorama", "Panorama"], ["simply", "Simply"], ["sigma", "Sigma"], ["iper la grande", "Iper"], ["decathlon", "Decathlon"], ["ikea", "IKEA"], ["leroy merlin", "Leroy Merlin"], ["mediaworld", "MediaWorld"], ["unieuro", "Unieuro"], ["euronics", "Euronics"], ["tigota", "Tigotà"], ["acqua & sapone", "Acqua & Sapone"], ["acqua e sapone", "Acqua & Sapone"], ["rewe", "REWE"], ["edeka", "EDEKA"], ["mercadona", "Mercadona"], ["auchan", "Auchan"], ["leclerc", "E.Leclerc"], ["tesco", "Tesco"], ["sainsbury", "Sainsbury's"], ["emisfero", "Emisfero"], ["misfero", "Emisfero"], ["sfero", "Emisfero"], ["gros", "GROS"], ["elite", "Elite"], ["prix", "Prix"], ["deco", "Decò"], ["dpiu", "Dpiù"], ["ovs", "OVS"], ["0vs", "OVS"], ["ovs spa", "OVS"], ["zara", "Zara"], ["h&m", "H&M"], ["primark", "Primark"], ["upim", "Upim"], ["coin", "Coin"], ["mercato", null]].filter(c => c[1]);
const lcs = (a, b) => { let best = 0; for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) { let k = 0; while (a[i + k] && a[i + k] === b[j + k]) k++; if (k > best) best = k; } return best; };
// partite IVA (pubbliche) delle catene: riconoscono il negozio anche quando il logo non si legge
const VAT = [["04240010274", "OVS"]];
export function findChain(text) {
  const digits = String(text).replace(/[oO]/g, "0").replace(/\D+/g, " ");
  for (const [v, name] of VAT) if (digits.includes(v)) return name;
  const n = norm(text).replace(/\s+/g, " ");
  // nomi lunghi: basta l'inizio della parola ("sferoò" letto dal logo); corti: parola intera
  for (const [k, name] of CHAINS) if (new RegExp(`(^|[^a-z])${k.replace(/[&']/g, m => "\\" + m)}${k.length >= 5 ? "" : "([^a-z]|$)"}`).test(n)) return name;
  // logo letto male ("CMISFEF" per EMISFERO): nelle prime righe, una parola che ha in comune con il nome della catena
  // un pezzo di almeno 5 lettere, pari ad almeno il 60% del nome (solo nomi lunghi, per non sbagliare)
  const head = norm(String(text).split("\n").slice(0, 8).join(" ")).split(/\s+/).filter(w => w.length >= 5 && !/elettronic|electronic|commerci|document|riciclia/.test(w));
  for (const [k, name] of CHAINS) { if (k.length < 7 || /\s/.test(k)) continue; for (const w of head) { const L = lcs(w, k); if (L >= 5 && L >= k.length * 0.6) return name; } }
  const w = String(text).match(/www\s?\.\s?([a-z0-9-]{3,30})\.(?:it|com|de|fr|es|eu|co\.uk)/i);
  return w ? w[1].charAt(0).toUpperCase() + w[1].slice(1).toLowerCase() : null;
}

/** Colonna dei prezzi scivolata di una riga (scontrino incurvato): ogni riga mostra l'importo della riga sotto.
 *  Si vede dagli scontrini con un coupon sotto le voci (Lidl): voci in negativo e coupon in positivo. Nei tratti dove
 *  spostando gli importi di una riga i segni tornano, gli importi si spostano. */
const AMT_RE = /(?:-\s?)?\d{1,3}[.,]\s?\d{2}(?!\d)/g, COUPON_RE = /coupon|sconto|promo|buono sc/i;
export function fixShift(L) {
  if (L.filter(l => COUPON_RE.test(l)).length < 3) return L;
  const rows = L.map(l => {
    // pesi al kg e «Cad 9,99 Pz. 2»: i prezzi unitari non sono importi; conta solo un importo dopo «EUR/kg» o «Pz. 2»
    const u = l.match(/^(.*?(?:\/\s*kg\b|\bc[ae]d\b.*?\bp[zx2]\W{0,2}\s*\d+))(.*)$/i), tail = u ? u[2] : l, off = u ? u[1].length : 0;
    const ms = [...tail.matchAll(AMT_RE)], m0 = ms[ms.length - 1], m = m0 && { 0: m0[0], index: m0.index + off };
    const amt = m ? m[0] : null, pre = m ? l.slice(0, m.index) + l.slice(m.index + m[0].length) : l;
    const type = COUPON_RE.test(l) ? "c" : /\p{L}{3}/u.test(pre.replace(/\b(?:cad|pz|eur|kg)\b/gi, "")) && !hasAny(l, TOTAL) && !hasAny(l, SKIP) ? "p" : "o";
    return { pre: pre.trimEnd(), amt, type };
  });
  const neg = a => /^-/.test(a), fits = (t, a) => a == null ? t === "o" : t === "c" ? neg(a) : t === "p" ? !neg(a) : true;
  const sc = rows.map((r, i) => r.type === "o" ? 0 : (i && fits(r.type, rows[i - 1].amt) ? 1 : 0) - (fits(r.type, r.amt) ? 1 : 0));
  // tratto scivolato: righe che tornano solo spostando, più le righe neutre (pesi, «Cad») tra due di queste
  const win = i => { let t = 0, n = 0; for (let j = Math.max(1, i - 3); j <= Math.min(rows.length - 1, i + 3); j++) { t += sc[j]; if (sc[j] > 0) n++; } return t > 0 && n >= 2; };
  const near = (i, d) => { for (let k = 1; k <= 2; k++) if (sc[i + d * k] > 0) return true; return false; };
  const on = rows.map((r, i) => i > 0 && win(i) && (sc[i] > 0 || (r.type === "o" && near(i, -1) && near(i, 1))));
  if (!on.some(Boolean)) return L;
  return rows.map((r, i) => {
    let a = r.amt;
    if (on[i]) a = rows[i - 1].amt; else if (on[i + 1]) a = null;
    return a ? `${r.pre}   ${a}` : r.pre;
  });
}

/** Buoni = totale − pagato in altro modo, se la differenza ha gli stessi euro del valore letto (zero barrato). */
function fixVouchers(v, total, other) {
  if (!(v > 0) || total == null || !other?.length) return v;
  const c = other.map(x => round2(total - x)).filter(x => x > 0 && x <= total && Math.floor(x) === Math.floor(v));
  return c.length && !c.includes(v) ? c[0] : v;
}

/** @returns {{items:{name,amount,qty}[], total:number|null, date:string|null, store:string|null, vouchers:number, sum:number}} */
export function parseReceipt(text) {
  // zero barrato (Ø) letto come «@», «Q», «o», «a» davanti alla virgola dei centesimi («-@,02», «a, 36», «-Q,06»)
  const L = fixShift(lines(text).map(l => l.replace(/(^|[\s-])[@QoOa](?=[.,]\s?\d{2}(?!\d))/g, "$10").replace(/(\d[.,])\s(\d{2})(?!\d)(?=\W*$)/, "$1$2"))); let items = [];
  const other = [], lz = [], near = [];
  let total = null, vouchers = 0, date = null, store = findChain(text), stop = false, pendingQty = null, lastName = null;
  let pendingEan = null;
  const push = (name, amount, qty) => {
    if (amount <= 0 || amount > 5000) return;
    const it = { name: titleCase(tidy(cleanName(name)) || cleanName(name) || "?"), amount: round2(amount) };
    if (pendingEan) { it.ean = pendingEan; pendingEan = null; }
    if (qty) { it.qty = qty; it.qtyDone = 1; } else if (pendingQty) { it.qty = pendingQty; it.qtyDone = 1; pendingQty = null; }
    items.push(it); lastName = null;
  };
  for (let i = 0; i < L.length; i++) {
    // OCR: il codice IVA dopo il prezzo attaccato al prezzo ("7,001" = 7,00 + 1); non per pesi e quantità ("0,512 kg x")
    // OCR: virgola letta come "°" ("0° 86" = 0,86)
    const l0 = L[i].replace(/(\b\d{1,3})\s?[°º]\s?(\d{2})\b/g, "$1,$2");
    // OCR: spazio dopo la virgola di uno sconto ("-2, 90")
    const l1 = l0.replace(/(-\d{1,3}),\s(\d{2})\b/g, "$1,$2");
    const l = /\b(?:kg|g|lt?)\b|[x×*]/i.test(l1) ? l1 : l1.replace(/(\d[.,]\d{2})\d(?=[^\d]*$)/, "$1 ");
    // codici articolo (IKEA "Art/Ean 123", "Cod. 456"): non sono prodotti e non interrompono il nome sopra
    if (CODE.test(l)) continue;
    // codice a barre da solo sotto il nome (OVS «8051553922365»): non interrompe il nome
    // codice a barre del prodotto (OVS e simili): si tiene, riconosce lo stesso prodotto tra foto e letture diverse
    if (/^\W*[0O]?\d{7,14}\W*$/.test(l)) { const dg = l.replace(/[oO]/g, "0").replace(/\D/g, ""); if (dg.length >= 12) pendingEan = dg; continue; }
    if (!date) date = findDate(l);
    // negozio: tra le prime righe, mai una riga che si ripete (OVS «RICICLIAMO I TUOI AB» sotto ogni voce)
    if (!store && i < 4 && /[a-z]{3}/i.test(l) && !/\d{3,}/.test(l) && L.filter(x => x.trim() === l.trim()).length < 2) store = l.slice(0, 40);
    const am = findAmounts(l);
    // totale o pagamento in cifre grandi: la prima cifra letta 0 («07,85», «07, 8%»): la si ritrova alla fine dai prezzi
    // (anche sulla riga sotto «Dettaglio forme di pagamento»; con l'ultima cifra letta «%» il valore conta meno)
    const payKw = x => (hasAny(x, TOTAL) || /pagamento|importo pagato|pagato/i.test(x)) && !hasAny(x, ["subtotale", "subtotal"]);
    if (payKw(l) || (i > 0 && payKw(L[i - 1]))) { const z = l.match(/(?:^|[^\d,.])0(\d)\s?[.,]\s?(\d)([\d%°oO])/); if (z) lz.push(/\d/.test(z[3]) ? +z[1] + (+z[2] * 10 + +z[3]) / 100 : -(+z[1] + z[2] * 10 / 100)); }
    // buoni pasto: più righe possono ripetere lo stesso importo («Ticket non riscosso», «Buoni Pasto:»), vale il più alto
    // importo da solo vicino a «Totale» / «Pagamento» (le cifre a destra lette su una riga a parte): candidato totale
    if (am.length === 1 && am[0] > 0 && /^[\W_]{0,3}\d{1,4}\s?[.,]\s?\d{2}[\W_]{0,3}$/.test(l.trim()) && !lead0Of(l) && [-2, -1, 1, 2].some(k => L[i + k] && payKw(L[i + k]))) near.push(round2(Math.abs(am[0])));
    if (hasAny(l, VOUCHER) && am.length) { vouchers = Math.max(vouchers, round2(Math.abs(am[am.length - 1]))); continue; }
    // pagato in altro modo (Bancomat, carta, contanti): serve a controllare i buoni
    const lead0 = /(?:^|[^\d,.])0\d\s?[.,]\s?\d/.test(l);
    if (/bancomat|pagamento elettronico|carta di credito|carta di debito|\bpos\b|contanti|importo pagato|\bcarta\b/i.test(l) && am.length && !lead0) other.push(round2(Math.abs(am[am.length - 1])));
    if (hasAny(l, TOTAL) && !hasAny(l, ["subtotale", "subtotal"])) {
      // OCR: lo zero finale del totale letto come "%", "o", "°" ("30,9%")
      const tam = am.length ? am : findAmounts(l.replace(/(\d[.,]\d)[%°oO](?!\w)/g, "$10"));
      if (tam.length && total == null && !lead0) total = Math.abs(tam[tam.length - 1]); stop = true; continue;
    }
    if (stop) continue;
    // Lidl e simili: «Cad 9,99 Pz. 2» sotto la voce (prezzo unitario e pezzi: l'importo è già sulla voce)
    const cad = l.match(/^\W*c[ae]d\b[^\p{L}]*p[zxa2]\W{0,2}\s*(\d+)/iu);
    if (cad) { const prev = items[items.length - 1]; if (prev && !prev.qty) prev.qty = +cad[1]; continue; }
    // peso con prezzo al kg senza importo («0,818 kg x 0,98 EUR/kg»): l'importo è sulla riga del nome
    if (/^\W*\d+[.,]\d+\s*kg\s*[x×*]\s*\d+[.,]\d{2}\s*(?:eur|€)?\s*\/?\s*kg\W*$/i.test(l)) continue;
    if (!am.length) {
      // riga di solo nome (il prezzo è sotto, es. "Crodino" / "3 x 2,50 7,50")
      // il codice articolo in coda («SET CIOTOLE ACCIAIO-0524985») non conta e non resta nel nome
      const ln = l.replace(/[-\s]+[\d@]{6,}\w?\s*$/, "");
      // riga col solo codice IVA («1 Vit y.», «VI*»): non è un nome
      if (/^\W*\d?\s*v[il1t|]{1,2}[*°t]?\W*(?:\s\w)?\W*$/i.test(ln)) continue;
      // seconda riga del nome («+ BISCOTTO» sotto «PB HAND CREAM»): si aggiunge al nome sopra
      if (lastName && /^\s*[+&]/.test(ln) && /\p{L}{3}/u.test(ln)) { lastName = lastName + " " + ln.trim(); continue; }
      // anche in testa, se sotto c'è il codice a barre o la quantità (pezzo basso di uno scontrino lungo, che inizia con un prodotto)
      const prodNext = /^\W*[0O]?\d{7,14}\W*$/.test(L[i + 1] || "") || QTY.test(L[i + 1] || "");
      lastName = items.length || i > 3 || prodNext ? (/\p{L}{3}/u.test(ln) && !hasAny(ln, SKIP) && !/\d{5,}/.test(ln) ? ln : null) : null;
      continue;
    }
    if (hasAny(l, SKIP)) { lastName = null; continue; }
    let amount = am[am.length - 1];
    let name = l.replace(/-?\s?\d{1,3}(?:[.\s]\d{3})*[.,]\d{2}-?.*$/, "").replace(/\b\d{1,2}([.,]\d+)?\s?%/g, "").replace(/[*#€]+/g, " ").trim();
    const q = l.match(QTY);
    // riga "2 x 1,29" sotto il nome: l'importo appartiene alla voce successiva o precedente
    if (q && !/\p{L}{3}/u.test(l.replace(QTY, "").replace(UNIT, ""))) {
      let qty = parseFloat(q[1].replace(",", ".")); const next = L[i + 1], prev = items[items.length - 1];
      // «1,0 X 5,95» letto «1,05 X 5,95»: se l'importo è uguale al prezzo unitario la quantità è 1 (niente ×1,05)
      if (!/kg|\bg\b|lt?\b/i.test(l) && Math.abs(qty - 1) < 0.1 && Math.abs(am[am.length - 1] - parseFloat(q[2].replace(",", "."))) < 0.02) qty = 1;
      if (qty === 1) qty = undefined;
      if (lastName) { push(lastName, am.length > 1 || !qty ? am[am.length - 1] : qty * am[0], qty); const it = items[items.length - 1]; if (it) { it.fromQty = 1; if (!qty && am.length > 1) altPrice(it, parseFloat(q[2].replace(",", "."))); } continue; }
      if (!qty && prev?.fromQty && !prev.discount) { altPrice(prev, am[am.length - 1]); continue; }
      // il prodotto (con il totale) è sulla riga dopo: la quantità va a lui
      if (qty && next && findAmounts(next).length && /\p{L}{3}/u.test(next)) { pendingQty = qty; continue; }
      if (qty && prev && !prev.qtyDone) { prev.qty = qty; prev.qtyDone = 1; }
      continue;
    }
    // OVS e simili: dopo «1,0 X 22,95» la riga «2889948-036 VI* 22,95» ripete l'importo con il codice: non è una voce nuova
    { const prev = items[items.length - 1]; if (prev?.fromQty && !prev.dupDone && amount > 0 && (!/\p{L}{3}/u.test(cleanName(name)) || /\bV[Il1|][*t°s]?(\s|$)/i.test(l) || /^\W*\d{6,8}\s?-\s?\d{3}\b/.test(l)) && !hasAny(l, DISCOUNT)) { prev.dupDone = 1; if (!prev.discount) altPrice(prev, amount); continue; } }
    // coupon letti male («Coup Lidl Points», «Eupon», «Qoupon»): sono sconti anche se il meno non si vede
    const isDisc = amount < 0 || hasAny(l, DISCOUNT) || /\b\w?oupo?n\b|\bcoup\b|\blid[li1]\s*p[o0]ints?\b/i.test(l);
    // zero barrato (Ø) letto come 8, 9 o 6: uno sconto pari a metà della voce o più è quasi sempre «-0,06» letto «-8,86»
    if (isDisc && items.length && Math.abs(amount) >= items[items.length - 1].amount * 0.5) { const z = parseFloat(String(Math.abs(amount).toFixed(2)).replace(/^[689]/, "0")); if (z < items[items.length - 1].amount * 0.5) amount = -z; }
    // uno sconto che porterebbe la voce a zero o sotto è letto male: si ignora
    if (isDisc && items.length && Math.abs(amount) >= items[items.length - 1].amount) continue;
    if (isDisc) { const prev = items[items.length - 1]; if (prev) { prev.amount = round2(prev.amount - Math.abs(amount)); prev.discount = round2((prev.discount || 0) + Math.abs(amount)); if (isCoupon(l)) prev.coupon = 1; } continue; }
    // nome che è solo un pezzo di quantità («1,0 Xx», «1x»): è la riga del prezzo del prodotto sopra
    if (/^\W*(?:\d+(?:[.,]\d+)?|[Il|])[\s:]*[x×]+\W*$/i.test(name)) {
      const prev = items[items.length - 1];
      if (lastName) { push(lastName, amount); items[items.length - 1].fromQty = 1; continue; }
      if (prev?.fromQty && !prev.discount) altPrice(prev, amount);
      continue;
    }
    // nome fatto solo del codice IVA («VI*», «Vit», «Vit Y», «A», «B»): non è un nome
    if (/^\W*(?:v[il1t|]{1,2}[*°t]?|[abcde]|\d{4,}\s?-\s?\d{2,3}(?:\s+v[il1t|]{1,2}[*°t]?)?)\W*(?:\s\w)?\W*$/i.test(name)) name = "";
    if (lastName && (junk(name) || !/\p{L}{3}/u.test(cleanName(name)))) { push(lastName, amount); continue; }
    if (!name && !isDiscLine(l)) continue;
    if (!/\p{L}{2}/u.test(cleanName(name))) {
      // solo importo: appartiene al nome sulla riga sopra
      if (lastName) { push(lastName, amount); continue; }
      if (i > 0 && items.length === 0) continue;
    }
    push(name, amount);
  }
  items.forEach(it => { delete it.qtyDone; delete it.alts; });
  items = items.filter(x => !junkItem(x));
  const sum = round2(items.reduce((a, b) => a + b.amount, 0));
  // buoni = totale − pagato in altro modo; se la differenza ha gli stessi euro del valore letto, vale lei
  // (zero barrato: «35,00» letto «35,88»)
  // totale non letto (cifre grandi e strette in fondo): vale quanto si è pagato, più i buoni
  if (total == null && !other.length) total = totalFromNear(near);
  // («07,85»: la prima cifra si ritrova con la somma solo a scontrino intero, in mergeReceipts e joinReceipts)
  if (total == null && other.length) { const c = {}; for (const x of other) c[x] = (c[x] || 0) + 1; total = round2(+Object.entries(c).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0] + (vouchers || 0)); }
  vouchers = fixVouchers(vouchers, total, other);
  return { items, total, date, store, vouchers, sum, other, lz, near, coupon: L.some(isCoupon) || undefined, couponLines: L.filter(isCoupon).length || undefined };
}

// "|", "»", "_", "~", "=" e altri segni lasciati dall'OCR o dalla stampa
export const cleanName = s => String(s || "").replace(/[^\p{L}\p{N}\s.,'’/%&()+-]+/gu, " ").replace(/\s+([.,])/g, "$1").replace(/^[\s\p{P}\d]{0,3}(?=\p{L})/u, m => (/\d/.test(m) ? m.replace(/[^\d ]/g, "") : "")).replace(/[\s\p{P}]+$/u, "").replace(/\s+/g, " ").trim();
// segni sparsi del bordo letti come lettere: "I Pat piccole È", "Crodino I"
const tidy = s => s.replace(/^(?:[|Il!1]\s+)+(?=\p{L}{2})/u, "").replace(/(?:\s+(?:[^\p{Ll}\d\s]|\p{Lu}\p{Ll}?))+$/u, m => (/^\s+\p{Lu}\p{Ll}$/u.test(m) ? m : "")).trim();
const titleCase = s => s.toLowerCase().replace(/(^|\s)(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
export { norm };

/**
 * Unisce più letture dello stesso scontrino (OCR con impostazioni diverse): ogni lettura sbaglia righe diverse.
 * Le righe si allineano per nome; per ognuna vince l'importo più votato; se la somma non torna col totale,
 * prova le alternative viste (e le righe viste una volta sola) finché torna. Restituisce il risultato di parseReceipt.
 */
export function mergeReceipts(list) {
  list = list.filter(r => r && r.items);
  if (!list.length) return null;
  const ok = r => r.total != null && Math.abs(r.total - r.sum) < 0.02;
  const good = list.find(ok); if (good) { const v = good.vouchers || list.find(r => r.vouchers > 0)?.vouchers || 0; return { ...good, vouchers: fixVouchers(v, good.total, list.flatMap(r => r.other || [])) }; }
  const key = n => norm(n).split(" ").filter(w => w.length > 2 && !/\d/.test(w)).slice(0, 3);
  const sim = (a, b) => { const A = key(a), B = key(b); if (!A.length || !B.length) return 0; const hit = A.filter(w => B.some(v => v === w || (w.length > 4 && v.length > 4 && (v.startsWith(w.slice(0, 4)) || w.startsWith(v.slice(0, 4)))) || (Math.min(w.length, v.length) >= 3 && (v.startsWith(w) || w.startsWith(v))))).length; return hit / Math.max(A.length, B.length); };
  // allineamento (come diff) di ogni lettura sulla lista unita
  const base = [...list].sort((a, b) => b.items.length - a.items.length)[0];
  let slots = base.items.map(it => ({ name: it.name, amts: [it.amount], qty: it.qty, seen: 1, ean: it.ean }));
  // stesso codice a barre: stessa voce anche con i nomi letti in modo diverso
  const simI = (x, y) => x.ean && y.ean && eanNear(x.ean, y.ean) ? 1 : sim(x.name, y.name);
  for (const r of list) {
    if (r === base) continue;
    const A = slots, B = r.items, n = A.length, m = B.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1));
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) { const s = simI(A[i], B[j]); D[i][j] = Math.max(D[i + 1][j], D[i][j + 1], s >= 0.5 ? D[i + 1][j + 1] + s : -1); }
    const out = []; let i = 0, j = 0;
    while (i < n || j < m) {
      const s = i < n && j < m ? simI(A[i], B[j]) : 0;
      if (i < n && j < m && s >= 0.5 && D[i][j] === D[i + 1][j + 1] + s) { A[i].amts.push(B[j].amount); A[i].seen++; if (!A[i].qty && B[j].qty) A[i].qty = B[j].qty; if (B[j].name.length < A[i].name.length) A[i].name = B[j].name; A[i].ean ||= B[j].ean; out.push(A[i]); i++; j++; }
      else if (j >= m || (i < n && D[i + 1][j] >= D[i][j + 1])) { out.push(A[i]); i++; }
      else { out.push({ name: B[j].name, amts: [B[j].amount], qty: B[j].qty, seen: 1, ean: B[j].ean }); j++; }
    }
    slots = out;
  }
  // totale: il più votato tra quelli possibili (non più piccolo della voce più cara vista in almeno due letture)
  const tmax = Math.max(0, ...list.map(r => r.total || 0));
  const big = Math.max(0, ...slots.filter(s => s.amts.length > 1).map(s => Math.min(...s.amts)).filter(a => a <= tmax));
  const totals = list.map(r => r.total).filter(x => x != null && x >= big - 0.01); let total = totals.length ? mode(totals) : null;
  // una "voce" che vale quanto il totale è la riga del totale finita sul nome sbagliato
  if (total != null && slots.length > 1) slots = slots.filter(s => !s.amts.every(a => Math.abs(a - total) < 0.01));
  for (const s of slots) { const c = {}; s.amts.forEach(a => (c[a] = (c[a] || 0) + 1)); s.cands = Object.entries(c).sort((a, b) => b[1] - a[1]).map(([a]) => +a); s.pick = s.cands[0]; s.on = true; }
  // una voce più cara del totale è letta male: un'altra lettura, o la stessa senza la cifra in più ("93,25" → 9,25)
  if (total != null) for (const s of slots) if (s.pick > total + 0.01) {
    const ok = s.cands.filter(a => a <= total + 0.01);
    if (ok.length) s.pick = ok[0];
    else { const [ip, dp = "00"] = s.pick.toFixed(2).split("."), alt = [...ip].map((_, i) => +(ip.slice(0, i) + ip.slice(i + 1) + "." + dp)).filter(v => v > 0 && v <= total); if (alt.length) { s.pick = Math.max(...alt); s.cands = [s.pick, ...s.cands]; } }
  }
  const sum = () => round2(slots.reduce((a, s) => a + (s.on ? s.pick : 0), 0));
  if (total != null && Math.abs(sum() - total) >= 0.02) {
    // ricerca piccola: alternative degli importi e righe viste una sola volta (quando le letture sono più di una)
    const vars = slots.filter(s => s.cands.length > 1 || (s.seen === 1 && list.length > 1)).slice(0, 12);
    const opts = vars.map(s => [...s.cands.map(a => ({ on: true, a })), ...(s.seen === 1 && list.length > 1 ? [{ on: false, a: s.pick }] : [])]);
    let best = null; const fixed = round2(slots.filter(s => !vars.includes(s)).reduce((a, s) => a + s.pick, 0));
    const rec = (k, acc, ch) => {
      if (best && best.cost === 0) return;
      if (k === vars.length) { if (Math.abs(round2(acc) - total) < 0.02) { const cost = ch.reduce((a, c, i) => a + (opts[i].indexOf(c) ? 1 : 0), 0); if (!best || cost < best.cost) best = { cost, ch: [...ch] }; } return; }
      for (const o of opts[k]) { ch.push(o); rec(k + 1, acc + (o.on ? o.a : 0), ch); ch.pop(); }
    };
    if (opts.reduce((a, o) => a * o.length, 1) <= 50000) rec(0, fixed, []);
    if (best) best.ch.forEach((c, i) => { vars[i].on = c.on; vars[i].pick = c.a; });
    // nessuna combinazione torna: con molte letture si tengono le righe viste almeno due volte e con un nome vero
    else if (list.length >= 4) slots = slots.filter(s => s.seen >= 2 && /\p{L}{3}/u.test(s.name));
  }
  // senza totale (pezzo alto o centrale di uno scontrino lungo) non c'è modo di scegliere: con molte letture si tengono
  // solo le righe viste in almeno due letture (ogni lettura dà fino a tre versioni) e con un nome vero
  if (total == null && list.length >= 6) slots = slots.filter(s => s.seen >= 3 && /\p{L}{3}/u.test(s.name));
  let items = slots.filter(s => s.on).map(s => ({ name: s.name, amount: s.pick, ...(s.qty ? { qty: s.qty } : {}), ...(s.ean ? { ean: s.ean } : {}) })).filter(x => !junkItem(x));
  // i conti non tornano comunque (totale letto male): se una lettura da sola è più vicina al totale dell'unione, vince
  // lei (le letture sporche non aggiungono voci a quella buona)
  if (total != null) {
    const off = its => Math.abs(round2(its.reduce((a, b) => a + b.amount, 0)) - total);
    if (off(items) >= 0.02) { const one = list.filter(r => r.items.length).sort((a, b) => off(a.items) - off(b.items) || b.items.length - a.items.length)[0]; if (one && off(one.items) < off(items) - 0.01) items = one.items.map(x => ({ ...x })); }
  }
  const r0 = list.find(r => r.total === total) || base;
  // negozio: quello riconosciuto come catena nel maggior numero di letture
  const chains = list.map(r => r.store).filter(x => x && CHAINS.some(c => c[1] === x)), store = chains.length ? mode2(chains) : r0.store;
  // buoni pasto: il valore letto più spesso (a parità, quello della lettura scelta)
  const vc = {}; for (const r of list) if (r.vouchers > 0) vc[r.vouchers] = (vc[r.vouchers] || 0) + 1;
  const vv = Object.entries(vc).sort((a, b) => b[1] - a[1] || (+a[0] === r0.vouchers ? -1 : 1))[0];
  const others = list.flatMap(r => r.other || []), lzs = list.flatMap(r => r.lz || []);
  // lo sconto della voce (serve a fillDiscounts): da una lettura con lo stesso importo e un nome simile
  const pool = list.flatMap(r => r.items).filter(x => x.discount > 0), kk = x => String(x || "").toLowerCase().replace(/[^\p{L}]/gu, "");
  const allIt = list.flatMap(r => r.items);
  for (const it of items) { const e = allIt.find(x => x.ean && Math.abs(x.amount - it.amount) < 0.005 && x.name === it.name); if (e) it.ean = e.ean; }
  items = fixNamesByEan(items, allIt);
  for (const it of items) { const src = pool.find(x => Math.abs(x.amount - it.amount) < 0.005 && lcs(kk(x.name), kk(it.name)) >= Math.min(kk(x.name).length, kk(it.name).length) * 0.5); if (src) { it.discount = src.discount; if (src.coupon) it.coupon = 1; } }
  if (total == null) total = totalFromNear(list.flatMap(r => r.near || [])) ?? totalFromLz(lzs, round2(items.reduce((a, b) => a + b.amount, 0)));
  return { ...r0, coupon: list.some(r => r.coupon) || undefined, couponLines: Math.max(0, ...list.map(r => r.couponLines || 0)) || undefined, lz: lzs, store, items, total, vouchers: fixVouchers(vv ? +vv[0] : r0.vouchers || 0, total, others), other: others, sum: round2(items.reduce((a, b) => a + b.amount, 0)), merged: list.length };
}
const mode2 = a => { const c = {}; a.forEach(x => (c[x] = (c[x] || 0) + 1)); return Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; };
const mode = a => { const c = {}; a.forEach(x => (c[x] = (c[x] || 0) + 1)); return +Object.entries(c).sort((x, y) => y[1] - x[1])[0][0]; };

/**
 * Testo ricostruito dalle posizioni delle parole: ogni importo della colonna di destra va alla riga di testo più vicina
 * (centro verticale), saltando le righe di codici articolo, che non hanno mai un prezzo. Serve per gli scontrini
 * arricciati o fotografati storti, dove il prezzo non sta sulla stessa riga del nome.
 * lines: [{ words: [{ text, bbox: {x0,y0,x1,y1} }] }], width: larghezza dell'immagine.
 */
export function layoutText(lines, width) {
  const AM = /^-?\d{1,4}[.,]\d{2}$/, rows = [], prices = [];
  for (const l of lines || []) {
    const keep = [];
    for (const w of l.words || []) {
      const t = String(w.text || "").replace(/[^\d.,-]+$/, "").replace(/^[^\d-]+/, "");
      if (AM.test(t) && w.bbox.x0 > width * 0.5) prices.push({ t, y: (w.bbox.y0 + w.bbox.y1) / 2, x: w.bbox.x0 });
      else if (!(w.bbox.x0 > width * 0.6 && /^[\d|il!]{1,2}\W?$/i.test(w.text))) keep.push(w); // codice IVA "1" in fondo
    }
    if (!keep.length) continue;
    const y0 = Math.min(...keep.map(w => w.bbox.y0)), y1 = Math.max(...keep.map(w => w.bbox.y1));
    const text = keep.map(w => w.text).join(" ");
    // retta per i centri delle parole: una riga inclinata (carta piegata) si prolunga fino alla colonna dei prezzi
    const P = keep.map(w => [(w.bbox.x0 + w.bbox.x1) / 2, (w.bbox.y0 + w.bbox.y1) / 2]), n = P.length, mx = P.reduce((a, q) => a + q[0], 0) / n, my = P.reduce((a, q) => a + q[1], 0) / n;
    const vx = P.reduce((a, q) => a + (q[0] - mx) ** 2, 0), slope = n > 1 && vx > 0 ? Math.max(-0.12, Math.min(0.12, P.reduce((a, q) => a + (q[0] - mx) * (q[1] - my), 0) / vx)) : 0;
    const hh = Math.max(...keep.map(w => w.bbox.y1 - w.bbox.y0));
    rows.push({ text, y: (y0 + y1) / 2, at: x => my + slope * (x - mx), h: hh, code: CODE.test(text), price: [] });
  }
  for (const p of prices) {
    let best = null, bd = Infinity;
    for (const r of rows) { if (r.code) continue; const d = Math.abs(r.at(p.x) - p.y); if (d < bd) { bd = d; best = r; } }
    if (best && bd < Math.max(best.h, 12) * 1.6) best.price.push(p);
    else rows.push({ text: "", y: p.y, at: () => p.y, h: 0, code: true, price: [p] });
  }
  rows.sort((a, b) => a.y - b.y);
  return rows.map(r => [r.text, ...r.price.sort((a, b) => a.x - b.x).map(p => p.t)].join("   ").trim()).filter(Boolean).join("\n");
}

/**
 * Nomi e prezzi abbinati per ordine (il primo nome col primo prezzo…), tra l'intestazione e la riga del TOTALE.
 * Per la carta stropicciata, dove la colonna dei prezzi è spostata rispetto ai nomi e la posizione inganna.
 * Vale solo se i nomi e i prezzi sono tanti uguali; altrimenti "". lines/width come layoutText.
 */
export function orderText(lines, width) {
  const AM = /^-?\d{1,4}[.,]\d{2}$/, left = [], am = [];
  for (const l of lines || []) {
    const ws = [];
    for (const w of l.words || []) {
      const t = String(w.text || "").replace(/[^\d.,-]+$/, "").replace(/^[^\d-]+/, ""), y = (w.bbox.y0 + w.bbox.y1) / 2;
      if (w.bbox.x0 > width * 0.5) { if (AM.test(t)) am.push({ t, y }); } else ws.push(w);
    }
    if (ws.length) left.push({ text: ws.map(w => w.text).join(" "), y: ws.reduce((a, w) => a + (w.bbox.y0 + w.bbox.y1) / 2, 0) / ws.length });
  }
  left.sort((a, b) => a.y - b.y); am.sort((a, b) => a.y - b.y);
  const ti = left.findIndex(r => hasAny(r.text, TOTAL) && !hasAny(r.text, ["subtotale", "subtotal", "articoli"]));
  if (ti < 1) return "";
  // intestazione delle colonne: in qualunque colonna, anche spezzata dall'OCR ("DESCRIZI ONE", "PREZZOCE)")
  const HEAD = /descri\s?zi|prezz|price|preis|prix|precio|documento\s?comm/i;
  let yH = null; for (const l of lines || []) { const t = (l.words || []).map(w => w.text).join(" "), y = (l.words || []).reduce((a, w) => a + (w.bbox.y0 + w.bbox.y1) / 2, 0) / ((l.words || []).length || 1); if (HEAD.test(t) && y < left[ti].y && (yH == null || y > yH)) yH = y; }
  if (yH == null) return "";
  const hi = left.reduce((k, r, i) => (r.y <= yH + 5 ? i : k), -1);
  const names = left.slice(hi + 1, ti).filter(r => /\p{L}{3}/u.test(r.text) && !CODE.test(r.text) && !hasAny(r.text, SKIP) && !/^\W*artic/i.test(r.text));
  const yT = left[ti].y, tot = am.reduce((b, a) => (!b || Math.abs(a.y - yT) < Math.abs(b.y - yT) ? a : b), null);
  if (!tot) return "";
  const prices = am.filter(a => a.y > yH && a.y < tot.y);
  if (!names.length || names.length !== prices.length) return "";
  return [...left.slice(0, hi + 1).map(r => r.text), ...names.map((r, i) => r.text + "   " + prices[i].t), "TOTALE COMPLESSIVO   " + tot.t].join("\n");
}

/** Scontrino lungo in più foto (dall'alto in basso): unisce le voci togliendo quelle ripetute dove le foto si
 *  sovrappongono (fine di a = inizio di b, stesso importo e nome simile). Negozio e data dalla prima, totale e buoni
 *  dall'ultima che li ha. */
export function joinReceipts(a, b) {
  // nomi illeggibili del pezzo nuovo riparati col codice a barre del pezzo prima: così la parte in comune si riconosce
  const A = a.items || [], B = fixNamesByEan(b.items || [], a.items || []), key = s => String(s || "").toLowerCase().replace(/[^\p{L}]/gu, "");
  const gross = x => x.amount + (x.discount || 0);
  const same = (x, y) => {
    if (Math.abs(x.amount - y.amount) > 0.005 && Math.abs(gross(x) - gross(y)) > 0.005) return false;
    // stesso codice a barre (anche con una o due cifre lette male): stesso prodotto, anche se il nome è illeggibile
    if (x.ean && y.ean && eanNear(x.ean, y.ean)) return true;
    const p = key(x.name), q = key(y.name); return !p || !q || lcs(p, q) >= Math.max(4, Math.min(p.length, q.length) * 0.5); };
  // allineamento (come un diff) tra la coda di a e la testa di b, con righe sporche in mezzo: si taglia all'ultima
  // coppia in comune; dopo quel punto le due foto mostrano la stessa zona e vale b, che continua più in basso
  const i0 = Math.max(0, A.length - 25), TA = A.slice(i0), TB = B.slice(0, 25), n = TA.length, m = TB.length;
  const D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = Math.max(D[i + 1][j], D[i][j + 1], same(TA[i], TB[j]) ? 1 + D[i + 1][j + 1] : 0);
  let k = D[0][0], lastA = -1, lastB = -1;
  if (k >= 2 || (k === 1 && same(A[A.length - 1], B[0]))) {
    for (let i = 0, j = 0; i < n && j < m;) { if (same(TA[i], TB[j]) && D[i][j] === 1 + D[i + 1][j + 1]) { lastA = i; lastB = j; i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; }
  } else k = 0;
  let items = (lastB < 0 ? [...A, ...B] : [...A.slice(0, i0 + lastA + 1), ...B.slice(lastB + 1)]).map(x => ({ ...x }));
  // una voce più cara di tutto lo scontrino ha una cifra in più (zero barrato letto «90»): si toglie quella cifra
  const tot = b.total ?? a.total;
  if (tot != null) for (const x of items) if (x.amount > tot) {
    // si toglie una cifra della parte intera, prima un 9 o un 8 (i fantasmi dello zero barrato)
    const c = String(Math.round(x.amount * 100)), ip = c.slice(0, -2), ct = c.slice(-2);
    const alts = [...ip].map((d, i) => ({ v: +((ip.slice(0, i) + ip.slice(i + 1) || "0") + "." + ct), g: /[89]/.test(d) ? 0 : 1 })).filter(o => o.v > 0 && o.v <= tot);
    if (alts.length) x.amount = alts.sort((p, q) => p.g - q.g || p.v - q.v)[0].v;
  }
  items = fixNamesByEan(items).filter(x => !junkItem(x));
  const jsum = round2(items.reduce((s, x) => s + x.amount, 0)), oth = [...(a.other || []), ...(b.other || [])], lz = [...(a.lz || []), ...(b.lz || [])], near = [...(a.near || []), ...(b.near || [])];
  // totale non letto in nessun pezzo: dal pagamento, o dalle cifre grandi con la prima persa
  const tt = tot ?? (oth.length ? Math.max(...oth) : totalFromNear(near) ?? totalFromLz(lz, jsum));
  return { ...a, items, total: tt, date: a.date || b.date, store: a.store || b.store,
    vouchers: fixVouchers(b.vouchers || a.vouchers || 0, tt, oth), other: oth, lz, near, sum: jsum, overlap: k, coupon: a.coupon || b.coupon || undefined, couponLines: (a.couponLines || 0) + (b.couponLines || 0) || undefined };
}
