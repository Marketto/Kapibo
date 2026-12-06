// Ponte verso il motore di Schiaccia PDF (pdf-tiny-tools): Tesseract e pdf.js pubblicati sullo stesso
// dominio (marketto.github.io/pdf-tiny-tools/vendor/). Se non raggiungibili si usa la CDN jsDelivr.
// Pulizia della foto (luce del foglio, inclinazione) ripresa dalla sezione «scansione» di Schiaccia PDF.

const SHARED = new URL("/pdf-tiny-tools/vendor/", location.origin).href;
const CDN = {
  tess: "https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/",
  core: "https://cdn.jsdelivr.net/npm/tesseract.js-core@6.1.2/",
  lang: l => `https://cdn.jsdelivr.net/npm/@tesseract.js-data/${l}/4.0.0_best_int`,
  pdf: "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/",
};
// lingue presenti in pdf-tiny-tools/vendor/tesseract/lang
const LOCAL = new Set("ara bel bos bul ces chi_sim dan deu ell eng est fin fra gle hrv hun isl ita lav lit mkd mlt nld nor pol por ron rus slk slv spa sqi srp swe ukr".split(" "));
const TESS = { it: "ita", en: "eng", es: "spa", fr: "fra", pt: "por", de: "deu", nl: "nld", pl: "pol", ro: "ron", cs: "ces", sk: "slk", sl: "slv", hr: "hrv", hu: "hun", sv: "swe", da: "dan", fi: "fin", et: "est", lv: "lav", lt: "lit", el: "ell", bg: "bul", ru: "rus", uk: "ukr", sr: "srp", mk: "mkd", be: "bel", ga: "gle", mt: "mlt", is: "isl", no: "nor", sq: "sqi", bs: "bos", ca: "cat", eu: "eus", gl: "glg", lb: "ltz", tr: "tur", zh: "chi_sim", ja: "jpn", ko: "kor", ar: "ara" };
export const ocrLang = appLang => TESS[appLang] || "eng";

let shared = null;
async function sharedOk() {
  if (shared != null) return shared;
  try { shared = (await fetch(SHARED + "tesseract/tesseract.min.js", { method: "HEAD" })).ok; } catch { shared = false; }
  return shared;
}
const scripts = {};
const loadScript = src => (scripts[src] ||= new Promise((res, rej) => document.head.appendChild(Object.assign(document.createElement("script"), { src, onload: res, onerror: () => { delete scripts[src]; rej(new Error("load " + src)); } }))));

let worker = null, workerKey = "", idle = 0, sharedW = false;
async function getWorker(lang, onStatus) {
  // un motore solo: quello di Schiaccia PDF (Scansione.ocrRecWorker), per le lingue che ha; il nostro solo come riserva
  const S = LOCAL.has(lang) ? await scansione() : null;
  if (S) { try { const w = await S.ocrRecWorker(lang); sharedW = true; if (worker) { const o = worker; worker = null; workerKey = ""; (await o).terminate(); } return w; } catch { /* riserva sotto */ } }
  sharedW = false;
  const local = await sharedOk();
  const key = lang + (local ? "L" : "C");
  if (worker && workerKey === key) return worker;
  if (worker) { (await worker).terminate(); worker = null; }
  const tb = local ? SHARED + "tesseract/" : CDN.tess;
  await loadScript(tb + "tesseract.min.js");
  const opts = local
    ? { workerPath: tb + "worker.min.js", corePath: tb + "tesseract-core-simd.wasm.js", langPath: LOCAL.has(lang) ? tb + "lang" : CDN.lang(lang), workerBlobURL: false }
    : { workerPath: tb + "worker.min.js", corePath: CDN.core, langPath: CDN.lang(lang) };
  opts.logger = m => onStatus && onStatus(m.status, m.progress);
  workerKey = key;
  worker = window.Tesseract.createWorker(lang, 1, opts);
  worker.catch(() => { worker = null; workerKey = ""; });
  return worker;
}
/** Chiude i motori (il nostro e quello di Schiaccia): dopo uno schermo spento si riparte puliti. */
export function reset() {
  clearTimeout(idle);
  if (worker) { const w = worker; worker = null; workerKey = ""; Promise.resolve(w).then(x => x.terminate()).catch(() => {}); }
  try { window.Scansione?.ocrFree(); } catch { /* niente */ }
}
function touch() { if (sharedW) return window.Scansione?.ocrTouch(); clearTimeout(idle); idle = setTimeout(async () => { if (worker) { const w = worker; worker = null; workerKey = ""; (await w).terminate(); } }, 60000); }

/** OCR di un'immagine (File/Blob/canvas). mode "digits" per i contatori. */
/**
 * Totale dello scontrino riletto da vicino: per ogni riga con «Totale», «Pagamento», «Importo pagato» si ritaglia la
 * metà destra (con la riga sopra: le cifre a destra sono spesso più in alto), ingrandita, letta solo con cifre.
 * Ritorna gli importi trovati (lo stesso totale è stampato più volte: chi lo usa tiene il più ripetuto).
 */
export async function readTotal(cv, lines, opts = {}) {
  const txt = l => l.words.map(w => w.text).join(" "), kw = /total|pagament|importo|pagato|contanti|bancomat/i;
  const rows = (lines || []).filter(l => l.bbox && kw.test(txt(l)) && !/subtot/i.test(txt(l)));
  // dal primo «Totale/Pagamento» in giù: tutta la colonna degli importi del fondo (totale, pagato, dettaglio pagamenti);
  // parole non lette: l'ultimo terzo del foglio
  const all = (lines || []).filter(l => l.bbox), hs = (rows.length ? rows : all).map(l => l.bbox.y1 - l.bbox.y0).sort((a, b) => a - b), h = Math.max(12, hs[hs.length >> 1] || 30);
  const y0 = rows.length ? Math.max(0, Math.round(rows[0].bbox.y0 - h * 2)) : Math.round(cv.height * 0.62);
  const y1 = rows.length ? Math.min(cv.height, Math.round(Math.max(rows[rows.length - 1].bbox.y1 + h, y0 + h * 16))) : cv.height, x0 = Math.round(cv.width * 0.55), out = [];
  for (const kk of [1.6, 2.2]) {
    // margine bianco intorno: le cifre attaccate al bordo del ritaglio (bordo della carta) Tesseract le perde
    const k = Math.min(3, Math.max(1.2, kk * 30 / h)), pad = Math.round(h * k * 0.8), c = document.createElement("canvas"); c.width = Math.round((cv.width - x0) * k) + pad * 2; c.height = Math.round((y1 - y0) * k) + pad * 2;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(cv, x0, y0, cv.width - x0, y1 - y0, pad, pad, c.width - pad * 2, c.height - pad * 2);
    const r = await recognizeOne(c, { ...opts, mode: "digits", dpsm: "6" });
    for (const m of r.text.matchAll(/(\d{1,4})[.,](\d{2})(?!\d)/g)) out.push(+(m[1] + "." + m[2]));
  }
  return out;
}
/**
 * Totale dalla foto intera, senza il ritaglio sui bordi della carta: gli importi in fondo stanno spesso sul bordo
 * destro arricciato e il ritaglio ne taglia l'ultima cifra («87,8»). Lettura della foto, poi `readTotal`.
 */
export async function readTotalPhoto(file, opts = {}) {
  await scansione(); const raw = await toCanvas(file, 2600), v = variant(raw, Math.min(1.6, Math.max(1, 1400 / raw.width)));
  const o = await recognizeOne(v, { ...opts, psm: "6" });
  return readTotal(v, o.lines, opts);
}
/** Fasce bianche piene dentro un foglio alto (pezzi uniti con uno stacco): con psm 6/4 Tesseract si ferma lì e il resto
 *  si perde. Restituisce i tagli [y0,y1) dei pezzi con testo. */
export function whiteSplits(cv, minGap = 12) {
  if (cv.height < cv.width * 1.5) return null;
  const W = cv.width, H = cv.height, d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const white = y => { let n = 0, m = 0; for (let x = 0; x < W; x += 3) { const i = (y * W + x) * 4; m++; if (d[i] + d[i + 1] + d[i + 2] >= 735) n++; } return n / m >= 0.97; };
  const parts = []; let y0 = 0, run = 0;
  for (let y = 0; y < H; y++) {
    if (white(y)) { run++; continue; }
    if (run >= minGap && y - run > y0) { parts.push([y0, y - run]); y0 = y; } else if (run >= minGap) y0 = y;
    run = 0;
  }
  if (H - run > y0) parts.push([y0, H - run]);
  const ok = parts.filter(([a, b]) => b - a >= 40);
  return ok.length > 1 ? ok : null;
}
export async function recognize(src, opts = {}) {
  const { mode = "text" } = opts;
  const cv = src instanceof HTMLCanvasElement ? src : await prepare(src, mode, opts.scale || 1);
  let cuts = mode !== "digits" && !opts.whole ? whiteSplits(cv) : null;
  // giunte del foglio unito (opts.cuts, frazioni dell'altezza): ogni pezzo si legge da solo
  if (mode !== "digits" && opts.cuts?.length) {
    const ys = [0, ...opts.cuts.map(f => Math.round(f * cv.height)), cv.height], out = [];
    for (let i = 1; i < ys.length; i++) { const parts = (cuts || [[0, cv.height]]).map(([a, b]) => [Math.max(a, ys[i - 1]), Math.min(b, ys[i])]).filter(([a, b]) => b - a >= 40); out.push(...parts); }
    cuts = out.length > 1 ? out : cuts;
  }
  if (!cuts) return recognizeOne(cv, opts);
  // un pezzo alla volta, poi testo e righe di nuovo insieme (le righe spostate in basso del loro pezzo)
  const out = { text: "", conf: 0, canvas: cv, lines: [], width: cv.width };
  for (const [a, b] of cuts) {
    const c = document.createElement("canvas"); c.width = cv.width; c.height = b - a; c.getContext("2d").drawImage(cv, 0, a, cv.width, b - a, 0, 0, cv.width, b - a);
    const r = await recognizeOne(c, opts);
    out.text += (out.text && !out.text.endsWith("\n") ? "\n" : "") + r.text; out.conf += r.conf * (b - a) / cv.height;
    const sh = bb => bb && { x0: bb.x0, x1: bb.x1, y0: bb.y0 + a, y1: bb.y1 + a };
    for (const l of r.lines) out.lines.push({ bbox: sh(l.bbox), words: l.words.map(w => ({ text: w.text, bbox: sh(w.bbox) })) });
  }
  return out;
}
async function recognizeOne(src, { lang = "eng", mode = "text", onStatus, scale = 1, psm = "6", dpsm = "7" } = {}) {
  const cv = src instanceof HTMLCanvasElement ? src : await prepare(src, mode, scale);
  const w = await getWorker(lang, onStatus);
  await w.setParameters(mode === "digits" ? { tessedit_char_whitelist: "0123456789.,", tessedit_pageseg_mode: dpsm } : { tessedit_char_whitelist: "", tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
  const r = await w.recognize(cv, {}, { text: true, blocks: mode !== "digits" });
  if (mode === "digits") await w.setParameters({ tessedit_char_whitelist: "" });
  touch();
  // zero barrato (Ø) letto 8, 9 o 6: Schiaccia guarda la forma dei caratteri (R-SCN-49) e il testo si rifà con le parole corrette
  const S = window.Scansione;
  if (mode !== "digits" && S?.zeriBarrati && r.data.blocks) {
    const old = r.data.blocks.flatMap(b => (b.paragraphs || []).flatMap(p => (p.lines || []).flatMap(l => (l.words || []).map(w => w.text))));
    if (S.zeriBarrati(cv, r.data.blocks)) {
      const neu = r.data.blocks.flatMap(b => (b.paragraphs || []).flatMap(p => (p.lines || []).flatMap(l => (l.words || []).map(w => w.text))));
      let t = r.data.text, at = 0, out = "";
      old.forEach((o, i) => { const j = t.indexOf(o, at); if (j < 0) return; out += t.slice(at, j) + neu[i]; at = j + o.length; });
      r.data.text = out + t.slice(at);
    }
  }
  // righe con le parole e le loro posizioni (per gli scontrini arricciati: vedi layoutText in parsers/receipt.js)
  const lines = [];
  for (const b of r.data.blocks || []) for (const p of b.paragraphs || []) for (const l of p.lines || [])
    lines.push({ bbox: l.bbox, words: (l.words || []).map(w => ({ text: w.text, bbox: w.bbox })) });
  return { text: r.data.text, conf: r.data.confidence, canvas: cv, lines, width: cv.width };
}

// ---------- foglio da una foto: la scansione di Schiaccia PDF (R-APP-21) ----------
// Bordi del foglio (anche azzurro, storto o in prospettiva), pieghe, ombre, orientamento: window.Scansione da
// /pdf-tiny-tools/scansione.js sullo stesso dominio. Se non c'è (sviluppo, CDN) si usa la preparazione qui sotto.
let scanP = null;
export function scansione() {
  return (scanP ||= (async () => {
    if (!(await sharedOk())) return null;
    if (!window.CONFIG) await loadScript(new URL("/pdf-tiny-tools/config.js", location.origin).href);
    await loadScript(new URL("/pdf-tiny-tools/scansione.js", location.origin).href);
    return window.Scansione?.pagina ? window.Scansione : null;
  })().catch(() => null));
}
/** Lavoro in secondo piano di Schiaccia PDF (sfondo.js, R-APP-23): tono muto che tiene viva la pagina su Android. */
let sfP = null;
export function sfondo() {
  return (sfP ||= (async () => { await loadScript(new URL("/pdf-tiny-tools/sfondo.js", location.origin).href); return window.Sfondo || null; })().catch(() => { sfP = null; return null; }));
}
/** Il motore di lettura è già sul dispositivo? (cache del service worker di Kapibo) */
export async function engineCached(lang) {
  try { const c = await caches.open("kapibo-moduli"), ks = (await c.keys()).map(r => r.url); return ks.some(u => /tesseract-core/.test(u)) && ks.some(u => u.includes(lang + ".traineddata")); } catch { return false; }
}
/** Copia per l'OCR (grigio, contrasto, ingrandita di k): Scansione.perOcr di Schiaccia. */
export const variant = (cv, k = 1) => window.Scansione.perOcr(cv, k);
/** Parole con la posizione, a fasce raddrizzate sui fogli piegati (Scansione.parole, R-SCN-37), come righe per layoutText. */
export async function words(cv, { lang = "eng", columns } = {}) {
  const ws = await window.Scansione.parole(cv, { lingua: lang, psm: "6", colonne: columns }), by = new Map();
  for (const w of ws) { if (!by.has(w.line)) by.set(w.line, []); by.get(w.line).push({ text: w.t, bbox: { x0: w.x, y0: w.y, x1: w.x1, y1: w.y1 } }); }
  return { lines: [...by.values()].map(words => ({ words })), width: cv.width };
}
/** La pagina raddrizzata e pulita (canvas), o null se la scansione di Schiaccia non c'è o non riesce. */
export async function page(file, { max = 4000 } = {}) {
  const S = await scansione(); if (!S) return null;
  try { return (await S.pagina(file, { max, stile: "doc" })).canvas; } catch { return null; }
}





// ---------- preparazione della foto (riserva, senza Schiaccia) ----------
export async function toCanvas(file, max = 2400, { crop = false, scale = 1 } = {}) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" }).catch(async () => {
    const img = new Image(); img.src = URL.createObjectURL(file); await img.decode(); return img;
  });
  // ritaglio sul foglio: via tavolo, legno e mani, che l'OCR legge come lettere a caso
  const r = crop ? findPaper(bmp) : null, sx = r ? r.x : 0, sy = r ? r.y : 0, sw = r ? r.w : bmp.width, sh = r ? r.h : bmp.height;
    let k = Math.min(1, max / Math.max(sw, sh));
  // foto ritagliata: si tiene la risoluzione piena del foglio (prima si rimpiccioliva tutta la foto a 2400 px)
  if (crop) k = Math.min(scale, 4200 / Math.max(sw, sh), Math.sqrt(8e6 / (sw * sh)));
  const c = document.createElement("canvas"); c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  const g = c.getContext("2d"); g.imageSmoothingQuality = "high";
  g.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c;
}

/** Riquadro del foglio (chiaro e poco colorato) più grande nella foto, o null se occupa già quasi tutta l'immagine. */
export function findPaper(bmp) {
  const W = 240, k = W / Math.max(bmp.width, bmp.height), w = Math.max(8, Math.round(bmp.width * k)), h = Math.max(8, Math.round(bmp.height * k));
  const c = document.createElement("canvas"); c.width = w; c.height = h;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(bmp, 0, 0, w, h);
  const d = g.getImageData(0, 0, w, h).data;
  return paperBox(d, w, h, bmp.width / w, bmp.height / h);
}
export function paperBox(d, w, h, fx = 1, fy = 1) {
  const n = w * h, V = new Float32Array(n), Sat = new Float32Array(n);
  let vmax = 0;
  for (let i = 0; i < n; i++) { const r = d[i * 4], gg = d[i * 4 + 1], b = d[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b); V[i] = mx; Sat[i] = mx ? (mx - mn) / mx : 0; if (mx > vmax) vmax = mx; }
  const m = new Uint8Array(n); for (let i = 0; i < n; i++) m[i] = Sat[i] < 0.26 && V[i] > vmax * 0.42 ? 1 : 0;
  // componente connessa più grande
  const lab = new Int32Array(n).fill(-1), st = []; let best = null;
  for (let i = 0; i < n; i++) {
    if (!m[i] || lab[i] >= 0) continue;
    let cnt = 0, x0 = w, y0 = h, x1 = 0, y1 = 0; st.push(i); lab[i] = i;
    while (st.length) {
      const j = st.pop(), x = j % w, y = (j / w) | 0; cnt++;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (const q of [j - 1, j + 1, j - w, j + w]) { if (q < 0 || q >= n || lab[q] >= 0 || !m[q] || (q % w === 0 && j % w === w - 1) || (j % w === 0 && q % w === w - 1)) continue; lab[q] = i; st.push(q); }
    }
    if (!best || cnt > best.cnt) best = { cnt, x0, y0, x1, y1 };
  }
  if (!best) return null;
  const bw = best.x1 - best.x0 + 1, bh = best.y1 - best.y0 + 1, area = (bw * bh) / n;
  if (area < 0.06 || area > 0.85 || best.cnt < bw * bh * 0.45) return null;
  const mx = Math.round(bw * 0.03) + 1, my = Math.round(bh * 0.015) + 1;
  const x = Math.max(0, best.x0 - mx), y = Math.max(0, best.y0 - my), X = Math.min(w, best.x1 + 1 + mx), Y = Math.min(h, best.y1 + 1 + my);
  return { x: Math.round(x * fx), y: Math.round(y * fy), w: Math.round((X - x) * fx), h: Math.round((Y - y) * fy) };
}

/** Grigio, luce del foglio uniforme (massimo per riquadri 16×16, sfumato), contrasto, raddrizzamento. */
export async function prepare(file, mode = "text", scale = 1, crop = mode !== "digits") {
  const c = await toCanvas(file, mode === "digits" ? 1600 : 2400, { crop, scale });
  // luce uniforme e inclinazione: quelle di Schiaccia PDF (Scansione.luceUniforme, findSkew); senza Schiaccia la foto così com'è
  const S = await scansione(); if (!S) return c;
  const u = S.luceUniforme(c, { sfondo: mode !== "digits" }), skew = S.findSkew(u);
  return skew ? S.turnCanvas(u, 0, -skew) : u;
}


// ---------- PDF ----------
let pdfjs = null;
async function pdfLib() {
  if (pdfjs) return pdfjs;
  const base = (await sharedOk()) ? SHARED + "pdfjs/" : CDN.pdf;
  pdfjs = await import(base + "pdf.min.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = base + "pdf.worker.min.mjs";
  return pdfjs;
}
/** Testo di un PDF, riga per riga. Se una pagina non ha testo (scansione) la si legge con l'OCR. */
export async function pdfText(file, { lang = "eng", onStatus, maxPages = 12 } = {}) {
  const lib = await pdfLib();
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let out = [];
  for (let p = 1; p <= Math.min(doc.numPages, maxPages); p++) {
    const page = await doc.getPage(p), tc = await page.getTextContent();
    const rows = new Map();
    for (const it of tc.items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 3); const r = rows.get(y) || []; r.push([it.transform[4], it.str]); rows.set(y, r); }
    if (rows.size > 3) {
      out.push([...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => r.sort((a, b) => a[0] - b[0]).map(x => x[1]).join(" ")).join("\n"));
    } else {
      const vp = page.getViewport({ scale: 2 }), c = document.createElement("canvas"); c.width = vp.width; c.height = vp.height;
      await page.render({ canvasContext: c.getContext("2d"), viewport: vp }).promise;
      out.push((await recognize(c, { lang, onStatus })).text);
    }
  }
  return out.join("\n");
}

// ---------- contatori e scontrini lunghi: tutto da Schiaccia PDF (R-SCN-46/47), qui solo i passaggi ----------
/** Display retroilluminato del contatore ritagliato e pulito (Scansione.display) o null. */
export async function meterDisplay(file) {
  const S = await scansione(); if (!S?.display) return null;
  return S.display(file instanceof HTMLCanvasElement ? file : await toCanvas(file, 1600));
}
/** Foto del contatore da leggere: piccola (le cifre grandi dei display sfuggono a Tesseract), pulita (Scansione.perOcr),
 *  nel verso trovato da Schiaccia e anche capovolta (i rulli dell'acqua ingannano l'orientamento). */
export async function meterViews(file) {
  const S = await scansione(), c = await toCanvas(file, 933); if (!S) return [c];
  const g = S.perOcr ? S.perOcr(c, 1) : c; let deg = 0;
  try { deg = (await S.autoOrient(c))?.deg || 0; } catch { /* dritta */ }
  const a = deg ? S.turnCanvas(g, deg, 0) : g, b = S.turnCanvas(g, (deg + 180) % 360, 0);
  return [a, b];
}
/** Foto del contatore nel verso giusto (Scansione.autoOrient: anche capovolta o di lato). */
export async function upright(file) {
  const cv = await toCanvas(file, 2000), S = await scansione(); if (!S?.autoOrient) return cv;
  try { const o = await S.autoOrient(cv); return o?.deg ? S.turnCanvas(cv, o.deg, 0) : cv; } catch { return cv; }
}
/** Più foto dello stesso scontrino → un foglio solo (Scansione.unisciFoto), come file da leggere; null se non si uniscono. */
export async function unisciFoto(files, onStep) {
  const S = await scansione(); if (!S?.unisciFoto) return null;
  // scontrino: foglio più alto che largo (verso più rapido), foto preparate più piccole, più tempo per il verso sui telefoni lenti
  const r = await S.unisciFoto(files, { onStep, alto: true, max: 2400, orientMs: 90000 }); if (!r) return null;
  const H = r.canvas.height, b = await new Promise(res => r.canvas.toBlob(res, "image/jpeg", 0.92)); r.canvas.width = r.canvas.height = 0;
  if (!b) return null;
  const f = new File([b], "scontrino-unito.jpg", { type: "image/jpeg", lastModified: Date.now() }); f.sheet = true;
  // giunte tra le foto (frazioni dell'altezza): lì la lettura si divide, Tesseract con psm 6 si ferma dove cambia la scala
  f.cuts = (r.giunte || []).map(g => g.pos / H).filter(x => x > 0.03 && x < 0.97); return f;
}
