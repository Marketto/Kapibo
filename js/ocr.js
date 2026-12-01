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
export async function recognize(src, { lang = "eng", mode = "text", onStatus, scale = 1, psm = "6" } = {}) {
  const cv = src instanceof HTMLCanvasElement ? src : await prepare(src, mode, scale);
  const w = await getWorker(lang, onStatus);
  await w.setParameters(mode === "digits" ? { tessedit_char_whitelist: "0123456789.,", tessedit_pageseg_mode: "7" } : { tessedit_char_whitelist: "", tessedit_pageseg_mode: psm, preserve_interword_spaces: "1" });
  const r = await w.recognize(cv, {}, { text: true, blocks: mode !== "digits" });
  if (mode === "digits") await w.setParameters({ tessedit_char_whitelist: "" });
  touch();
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

// ---------- display del contatore (proprio di Kapibo) ----------
/** La foto girata di 90, 180 o 270 gradi (contatori fotografati capovolti). */
export async function turned(file, deg) {
  const c = await toCanvas(file, 2000); if (!deg) return c;
  const o = document.createElement("canvas"), q = deg % 180 !== 0; o.width = q ? c.height : c.width; o.height = q ? c.width : c.height;
  const g = o.getContext("2d"); g.translate(o.width / 2, o.height / 2); g.rotate(deg * Math.PI / 180); g.drawImage(c, -c.width / 2, -c.height / 2); return o;
}
/** Trova il display di un contatore elettronico (LCD retroilluminato verde, giallo o azzurro chiaro) e lo restituisce
 *  ritagliato, ingrandito e in bianco e nero (cifre nere su bianco), pronto per la lettura delle cifre. null se non c'è. */
export async function meterDisplay(file) {
  const src = file instanceof HTMLCanvasElement ? file : await toCanvas(file, 1600);
  const W = src.width, H = src.height, k = Math.min(1, 400 / Math.max(W, H)), w = Math.max(1, Math.round(W * k)), h = Math.max(1, Math.round(H * k));
  const sm = document.createElement("canvas"); sm.width = w; sm.height = h; const g = sm.getContext("2d", { willReadFrequently: true }); g.drawImage(src, 0, 0, w, h);
  const px = g.getImageData(0, 0, w, h).data, lcd = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2], mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    // retroilluminazione: luminosa e colorata, con il verde che domina il blu
    lcd[i] = mx > 110 && mx - mn > 45 && gg >= b + 25 && gg > 100 ? 1 : 0;
  }
  // regione più grande (4-vicini) di pixel del display
  const lab = new Int32Array(w * h).fill(-1), st = []; let best = null;
  for (let s = 0; s < w * h; s++) {
    if (!lcd[s] || lab[s] >= 0) continue;
    let n = 0, a0 = w, b0 = h, a1 = 0, b1 = 0; st.push(s); lab[s] = s;
    while (st.length) {
      const q = st.pop(), x = q % w, y = (q / w) | 0; n++; if (x < a0) a0 = x; if (x > a1) a1 = x; if (y < b0) b0 = y; if (y > b1) b1 = y;
      for (const t of [q - 1, q + 1, q - w, q + w]) if (t >= 0 && t < w * h && Math.abs((t % w) - x) <= 1 && lcd[t] && lab[t] < 0) { lab[t] = s; st.push(t); }
    }
    if (!best || n > best.n) best = { n, x0: a0, y0: b0, x1: a1, y1: b1 };
  }
  if (!best) return null;
  let { x0, y0, x1, y1 } = best; const bw0 = x1 - x0 + 1, bh0 = y1 - y0 + 1;
  // un display è largo e basso, e abbastanza pieno
  if (best.n < 150 || bw0 < bh0 * 1.6 || best.n < bw0 * bh0 * 0.3) return null;
  // verso i bordi la retroilluminazione è più scura: si allarga finché le colonne/righe sono ancora «verdi» in modo largo
  const soft = i => { const r = px[i * 4], gg = px[i * 4 + 1], b = px[i * 4 + 2]; return gg > 55 && gg >= b + 12 && gg >= r - 25; };
  const colOk = x => { let n = 0; for (let y = y0; y <= y1; y++) n += soft(y * w + x); return n > (y1 - y0 + 1) * 0.45; };
  const rowOk = y => { let n = 0; for (let x = x0; x <= x1; x++) n += soft(y * w + x); return n > (x1 - x0 + 1) * 0.45; };
  while (x0 > 0 && colOk(x0 - 1)) x0--; while (x1 < w - 1 && colOk(x1 + 1)) x1++;
  while (y0 > 0 && rowOk(y0 - 1)) y0--; while (y1 < h - 1 && rowOk(y1 + 1)) y1++;
  const sx = x0 / k, sy = y0 / k, sw = (x1 - x0 + 1) / k, sh = (y1 - y0 + 1) / k, sc = Math.min(4, 1400 / sw);
  const out = document.createElement("canvas"); out.width = Math.round(sw * sc); out.height = Math.round(sh * sc);
  const o = out.getContext("2d", { willReadFrequently: true }); o.imageSmoothingQuality = "high"; o.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height);
  // grigio (rosso e verde: le cifre scure risaltano sul verde) e soglia locale (la luce cala verso i bordi)
  const OW = out.width, OH = out.height, im = o.getImageData(0, 0, OW, OH), d = im.data, gv = new Float64Array(OW * OH), I = new Float64Array((OW + 1) * (OH + 1));
  for (let i = 0; i < OW * OH; i++) gv[i] = d[i * 4] * 0.6 + d[i * 4 + 1] * 0.4;
  for (let y = 0; y < OH; y++) { let rs = 0; for (let x = 0; x < OW; x++) { rs += gv[y * OW + x]; I[(y + 1) * (OW + 1) + x + 1] = I[y * (OW + 1) + x + 1] + rs; } }
  const R = Math.max(8, Math.round(OH / 3)), dark = new Uint8Array(OW * OH);
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    const xa = Math.max(0, x - R), xb = Math.min(OW, x + R), ya = Math.max(0, y - R), yb = Math.min(OH, y + R);
    const m = (I[yb * (OW + 1) + xb] - I[ya * (OW + 1) + xb] - I[yb * (OW + 1) + xa] + I[ya * (OW + 1) + xa]) / ((xb - xa) * (yb - ya));
    dark[y * OW + x] = gv[y * OW + x] < m * 0.8 ? 1 : 0;
  }
  // i segmenti delle cifre (7 segmenti) si uniscono ingrossando il nero
  const rr = Math.max(1, Math.round(OH / 70));
  for (let y = 0; y < OH; y++) for (let x = 0; x < OW; x++) {
    let v = 0; for (let dy = -rr; dy <= rr && !v; dy++) for (let dx = -rr; dx <= rr && !v; dx++) { const xx = x + dx, yy = y + dy; if (xx >= 0 && yy >= 0 && xx < OW && yy < OH && dark[yy * OW + xx]) v = 1; }
    const i = (y * OW + x) * 4; d[i] = d[i + 1] = d[i + 2] = v ? 0 : 255; d[i + 3] = 255;
  }
  o.putImageData(im, 0, 0);
  return out;
}
