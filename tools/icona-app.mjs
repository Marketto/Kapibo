// R04 Icona dell'app, sul modello di Ottoteca (l'icona più riuscita, misurata il 2026-12-07) con le scelte del
// proprietario (2026-12-08): mascotte alta ~82% e **centrata** sull'ingombro vero (margini uguali sopra e sotto,
// come nelle icone di prima); accessorio dell'app (il «logo») tenuto davanti, largo ~25% dell'icona; sfondo a gradiente
// pastello con 4 puntini di luce, oppure lo sfondo attuale dell'app se è più curato; angoli 22%.
// Rifinitura come Ottoteca: contorno d'inchiostro spesso attorno alla sagoma, ombra a bande sul lato destro,
// lucido sul lato sinistro, ombra a terra. Funzioni pure: tools/icons.mjs misura l'ingombro nel browser.

export const ICONA = { alt: 0.82, larMax: 0.86, rx: 0.22, maskAlt: 0.62, accessorio: 0.25, inchiostro: 0.016 };

/**
 * Trasformazione che porta l'ingombro della mascotte {x, y, width, height} al centro dell'icona di lato `lato`.
 * occhi: x del punto tra gli occhi (unità del disegno). Mascotte frontale: si centra in orizzontale sugli occhi,
 * non sull'ingombro (una coda o un oggetto di lato non la spostano), senza uscire dal bordo (margine 4%).
 */
export function adatta(box, lato = 120, { maskable = false, occhi } = {}) {
  const k = Math.min((maskable ? ICONA.maskAlt : ICONA.alt) * lato / box.height, (maskable ? ICONA.maskAlt : ICONA.larMax) * lato / box.width);
  let tx = lato / 2 - (occhi ?? box.x + box.width / 2) * k;
  const m = 0.04 * lato, sx = box.x * k, dx = (box.x + box.width) * k;
  tx = Math.min(Math.max(tx, m - sx), lato - m - dx);
  const ty = lato / 2 - (box.y + box.height / 2) * k;
  return { k, tx, ty, transform: `translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${k.toFixed(4)})` };
}

/** Filtro di rifinitura (contorno d'inchiostro, ombra a destra, lucido a sinistra), in unità dell'icona. */
export function rifinitura(id, inchiostro, lato = 120) {
  const r = (ICONA.inchiostro * lato).toFixed(2), s = (0.035 * lato).toFixed(2), h = (0.02 * lato).toFixed(2);
  return `<filter id="${id}" x="-15%" y="-15%" width="130%" height="130%" color-interpolation-filters="sRGB">`
    + `<feMorphology in="SourceAlpha" operator="dilate" radius="${r}" result="d"/><feFlood flood-color="${inchiostro}"/><feComposite in2="d" operator="in" result="ink"/>`
    + `<feOffset in="SourceAlpha" dx="-${s}" dy="-${(s * 0.3).toFixed(2)}" result="o1"/><feComposite in="SourceAlpha" in2="o1" operator="out" result="b1"/>`
    + `<feFlood flood-color="${inchiostro}" flood-opacity=".16"/><feComposite in2="b1" operator="in" result="ombra"/>`
    + `<feOffset in="SourceAlpha" dx="${h}" dy="${h}" result="o2"/><feComposite in="SourceAlpha" in2="o2" operator="out" result="b2"/>`
    + `<feFlood flood-color="#fff" flood-opacity=".28"/><feComposite in2="b2" operator="in" result="lucido"/>`
    + `<feMerge><feMergeNode in="ink"/><feMergeNode in="SourceGraphic"/><feMergeNode in="ombra"/><feMergeNode in="lucido"/></feMerge></filter>`;
}

/**
 * SVG completo dell'icona. stops: tre tinte del gradiente; sfondo: markup già pronto (lo sfondo attuale dell'app);
 * inchiostro: colore del contorno (attiva la rifinitura); extra: markup in unità dell'icona sopra la mascotte (logo).
 */
export function iconaSVG({ inner, box, stops, sfondo, inchiostro, extra = "", defs = "", maskable = false, lato = 120, occhi }) {
  const { k, ty, transform } = adatta(box, lato, { maskable, occhi });
  const rx = maskable ? 0 : Math.round(ICONA.rx * lato);
  const [a, b, c] = stops?.length === 3 ? stops : [stops?.[0], stops?.[0], stops?.[0]];
  const p = (x, y, r) => `<circle cx="${(x * lato).toFixed(1)}" cy="${(y * lato).toFixed(1)}" r="${(r * lato).toFixed(1)}"/>`;
  const fondo = sfondo || `<rect width="${lato}" height="${lato}" rx="${rx}" fill="url(#ibg)"/>`
    + `<g fill="#fff" opacity=".55">${p(0.176, 0.188, 0.02)}${p(0.84, 0.273, 0.014)}${p(0.82, 0.82, 0.021)}${p(0.137, 0.781, 0.012)}</g>`;
  const piede = (box.y + box.height) * k + ty, cx = lato / 2;
  const terra = inchiostro ? `<ellipse cx="${cx}" cy="${(piede + 0.006 * lato).toFixed(1)}" rx="${(box.width * k * 0.36).toFixed(1)}" ry="${(0.028 * lato).toFixed(1)}" fill="${inchiostro}" opacity=".16"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${lato} ${lato}">`
    + `<defs>${sfondo ? "" : `<linearGradient id="ibg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset=".5" stop-color="${b}"/><stop offset="1" stop-color="${c}"/></linearGradient>`}${inchiostro ? rifinitura("irif", inchiostro, lato) : ""}${defs}</defs>`
    + fondo + terra
    + `<g${inchiostro ? ' filter="url(#irif)"' : ""}><g transform="${transform}">${togliEffetti(inner)}</g>${extra}</g></svg>`;
}

/** Via scintille e stati animati: nell'icona restano solo mascotte e accessorio. */
export const togliEffetti = svg => svg.replace(/<g class="m-fx m-twinkles">[\s\S]*?<\/g>/g, "");

/** Due riquadri {x, y, width, height} si toccano? */
export const copre = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/**
 * Accessorio tenuto in una mano, di lato (scelta del proprietario, 2026-12-08): mai davanti a occhi, naso e bocca.
 * corpo e viso in unità dell'icona; w = larghezza dell'accessorio. Restituisce il riquadro e il lato scelto.
 * Se un oggetto non serve a dire cosa fa l'app, meglio nessun accessorio.
 */
export function diLato(corpo, viso, w, lato = 120, verso = "destra") {
  const m = 0.04 * lato, y = Math.min(Math.max(viso.y + viso.height + 0.08 * lato, corpo.y + corpo.height * 0.5), corpo.y + corpo.height - w * 0.55);
  const x = verso === "destra" ? Math.min(corpo.x + corpo.width - w * 0.45, lato - m - w) : Math.max(corpo.x - w * 0.55, m);
  let r = { x, y, width: w, height: w };
  if (copre(r, viso)) r = { ...r, y: viso.y + viso.height + 0.02 * lato };
  return r;
}
