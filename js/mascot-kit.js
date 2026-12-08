// Kit della mascotte (R01): parti kawaii già curate come Hari (Hari Hari Puzzle) e Otto (Ottoteca).
// Funzioni pure, niente DOM: le usano js/mascot.js (la mascotte dell'app), tools/icons.mjs e i controlli.
// Proporzioni (viewBox 120×120): testa ~55% dell'altezza, occhi grandi e bassi sotto la metà del viso,
// corpo piccolo seduto, zampe con cuscinetti, ombra a terra. Due stili: "soft" (sfumature) o "cel" (bande nette).
// Stati nello stesso disegno (data-mood): happy, joy, wow, think, sleep, oops, sad, love.
// Gruppi animabili: GROUPS (sempre presenti, li vuole tools/mascotte-check.mjs) e PARTS (dipendono dalla scheda).

export const MOODS = ["happy", "joy", "wow", "think", "sleep", "oops", "sad", "love"];
/** Gruppi che ogni mascotte completa ha: css/mascot.css e js/mascot-live.js li animano. */
export const GROUPS = ["m-body", "m-head", "m-look", "m-shine", "m-lids", "m-ground", "m-paws", "m-feet"];
/** Gruppi facoltativi, secondo la scheda: orecchie, coda, corona (aculei, criniera), ciuffo, stelline, effetti degli stati. */
export const PARTS = ["m-ear", "m-tail", "m-crown", "m-tuft", "m-twinkle", "m-fx"];

// Ingombro [x0, y0, x1, y1] della testa con orecchie e corona (viewBox 120), per la mini. Misurato con getBBox.
const EARS_BOX = { round: [15.5, 15.5, 104.5, 83], pointy: [19, 7.7, 101, 83], long: [20, 3.5, 100, 83] };
const CROWN_BOX = { mane: [8.5, 7.4, 110, 96.6], spikes: [6.6, 3.4, 113.1, 83], tuft: [20, 11.1, 100, 83] };

/** Colore valido per il kit: #rgb o #rrggbb. */
export const isColor = c => /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c || "");

/** Tinta più chiara (k > 0) o più scura (k < 0) di un colore #rrggbb. */
export function tint(hex, k) {
  if (/^#[0-9a-f]{3}$/i.test(hex)) hex = "#" + [...hex.slice(1)].map(x => x + x).join(""); // #abc → #aabbcc
  const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, a = Math.abs(k);
  const ch = s => Math.round(((n >> s) & 255) + (to - ((n >> s) & 255)) * a);
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

const f = n => String(Math.round(n * 10) / 10);
/** Stellina a 4 punte (riflessi, scintille). */
export const star4 = (x, y, r) => `M${f(x)} ${f(y - r)}Q${f(x)} ${f(y)} ${f(x + r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y + r)}Q${f(x)} ${f(y)} ${f(x - r)} ${f(y)}Q${f(x)} ${f(y)} ${f(x)} ${f(y - r)}Z`;
/** Generatore pseudo-casuale con seme fisso: dettagli «naturali» ma sempre uguali. */
export function rnd(seed) { let s = seed % 2147483647 || 1; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
const heart = (x, y, s) => `M${f(x)} ${f(y + s * 0.9)}C${f(x - s * 1.6)} ${f(y - s * 0.1)} ${f(x - s * 0.7)} ${f(y - s * 1.3)} ${f(x)} ${f(y - s * 0.4)}C${f(x + s * 0.7)} ${f(y - s * 1.3)} ${f(x + s * 1.6)} ${f(y - s * 0.1)} ${f(x)} ${f(y + s * 0.9)}Z`;

/** Aculeo o ciocca morbida, con la base su un'ellisse (cx, cy, rx, ry) all'angolo deg. */
function spike(cx, cy, rx, ry, deg, len, w) {
  const a = deg * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux;
  const bx = cx + ux * rx * 0.92, by = cy + uy * ry * 0.92;
  const P = (r, o) => `${f(bx + ux * r + px * o)} ${f(by + uy * r + py * o)}`;
  return `M${P(0, -w / 2)}Q${P(len * 0.55, -w * 0.42)} ${P(len - 1.6, -1.2)}Q${P(len + 1, 0)} ${P(len - 1.6, 1.2)}Q${P(len * 0.55, w * 0.42)} ${P(0, w / 2)}Z`;
}

const DEFAULTS = {
  style: "soft", ears: "round", tail: "puff", crown: "none", muzzle: false, whiskers: false, pattern: "none",
  seed: 7, accessory: null,
};

/** Colori completi a partire da quelli dell'app (solo `body` è obbligatorio). */
export function palette(c) {
  const body = isColor(c.body) ? c.body : "#ffd6a5"; // nel modello il colore è ancora un segnaposto
  return {
    body, line: c.line || tint(body, -0.62), belly: c.belly || tint(body, 0.62), dark: c.dark || tint(body, -0.22),
    light: c.light || tint(body, 0.35), cheek: c.cheek || "#ff9fb8", pad: c.pad || "#ffb0c4", eye: c.eye || "#24123f",
    iris: c.iris || "#5b3cc4", irisLight: c.irisLight || "#9fd8ff", nose: c.nose || tint(body, -0.7), accent: c.accent || "#ffd36e",
    crown: c.crown || tint(body, -0.22), // criniera, aculei: di base la tinta scura del corpo
  };
}

/**
 * La mascotte completa (o la versione mini per le misure piccole) come stringa SVG.
 * @param {object} spec   { colors, style, ears, tail, crown, muzzle, whiskers, pattern, seed, accessory(c, k) }
 * @param {object} [o]    { mood, size, uid, mini, label }
 */
export function buildMascot(spec, { mood = "happy", size = 140, uid = "m", mini = false, label = "" } = {}) {
  const s = { ...DEFAULTS, ...spec }, c = palette(spec.colors || { body: "#ffd6a5" }), id = uid, cel = s.style === "cel";
  const W = mini ? { out: 3.6, part: 2.6, det: 1.6 } : { out: 2.6, part: 1.8, det: 1.1 };
  const L = (w, extra = "") => `class="m-ol" style="stroke:var(--m-line,${c.line})" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"${extra}`;
  const fill = (name, solid) => cel ? solid : `url(#${id}-${name})`;
  const r = rnd(s.seed);

  // --- Definizioni: sfumature (soft) o ritagli per le bande (cel)
  const grad = (n, a, b, x = ".36", y = ".3") => `<radialGradient id="${id}-${n}" cx="${x}" cy="${y}" r=".85"><stop offset="0" stop-color="${a}"/><stop offset=".55" stop-color="${tint(b, 0.05)}"/><stop offset="1" stop-color="${tint(b, -0.12)}"/></radialGradient>`;
  const defs = `<defs>
${grad("head", c.light, c.body)}${grad("body", c.light, c.body, ".4", ".25")}${grad("belly", "#ffffff", c.belly, ".5", ".25")}
<linearGradient id="${id}-iris" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tint(c.iris, -0.55)}"/><stop offset=".55" stop-color="${c.iris}"/><stop offset="1" stop-color="${c.irisLight}"/></linearGradient>
<radialGradient id="${id}-blush"><stop offset="0" stop-color="${c.cheek}" stop-opacity=".9"/><stop offset="1" stop-color="${c.cheek}" stop-opacity="0"/></radialGradient>
<radialGradient id="${id}-ground"><stop offset="0" stop-color="${c.line}" stop-opacity=".3"/><stop offset="1" stop-color="${c.line}" stop-opacity="0"/></radialGradient>
<clipPath id="${id}-ch"><ellipse cx="60" cy="50" rx="40" ry="33"/></clipPath>
<clipPath id="${id}-cb"><ellipse cx="60" cy="94" rx="27" ry="21"/></clipPath>
<clipPath id="${id}-e1"><ellipse cx="44" cy="54" rx="8.6" ry="10.6"/></clipPath><clipPath id="${id}-e2"><ellipse cx="76" cy="54" rx="8.6" ry="10.6"/></clipPath>
</defs>`;

  // --- Orecchie (dietro la testa), con interno rosa
  const ear = (side) => {
    const m = side < 0 ? "" : ` transform="translate(120 0) scale(-1 1)"`, cls = side < 0 ? "m-ear l" : "m-ear r";
    const inner = `style="fill:var(--m-pad,${c.pad})"`;
    const shapes = {
      round: `<circle cx="27" cy="27" r="11.5" fill="${fill("head", c.body)}" ${L(W.out)}/><circle cx="27.5" cy="28" r="6" ${inner}/>`,
      pointy: `<path d="M19 38L22 10Q24 6 28 9L44 26Z" fill="${fill("head", c.body)}" ${L(W.out)}/><path d="M24 30L25.5 15L36 26Z" ${inner}/>`,
      long: `<path d="M34 26C28 12 30 3 35.5 3.5C41 4 43.5 13 42 26Z" fill="${fill("head", c.body)}" ${L(W.out)}/><path d="M36 23C33 13 34 7.5 36.2 7.8C38.4 8 39.8 14 39.4 23Z" ${inner}/>`,
    };
    return shapes[s.ears] ? `<g class="${cls}" style="transform-origin:${side < 0 ? "34px 30px" : "86px 30px"}"><g${m}>${shapes[s.ears]}</g></g>` : "";
  };

  // --- Corona: aculei (riccio), criniera (leone), ciuffo
  const crown = () => {
    if (s.crown === "spikes") {
      let back = "", mid = "", hi = "";
      for (let i = 0; i < 17; i++) { const d = -200 + (220 * i) / 16; back += spike(60, 50, 40, 33, d, 15 + 3 * Math.sin(i * 2.3), 13); }
      for (let i = 0; i < 16; i++) { const d = -194 + (208 * i) / 15; mid += spike(60, 50, 40, 33, d, 10 + 2 * Math.sin(i * 1.7 + 1), 11); }
      for (let i = 0; i < 9; i++) { const a = (-180 + 180 * i / 8) * Math.PI / 180; hi += `M${f(60 + Math.cos(a) * 44)} ${f(50 + Math.sin(a) * 37)}l${f(Math.cos(a) * 6)} ${f(Math.sin(a) * 6)}`; }
      return `<g class="m-crown" style="transform-origin:60px 50px"><path d="${back}" fill="${c.crown}" ${L(W.part)}/><path d="${mid}" fill="${c.dark}" ${L(W.det, ' stroke-opacity=".7"')}/><path d="${hi}" stroke="${c.light}" stroke-width="1.6" stroke-linecap="round" opacity=".8"/></g>`;
    }
    if (s.crown === "mane") {
      let out = "";
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, rr = 9 + (i % 2) * 1.5; out += `<circle cx="${f(60 + Math.cos(a) * 41)}" cy="${f(52 + Math.sin(a) * 35)}" r="${f(rr)}"/>`; }
      return `<g class="m-crown" style="transform-origin:60px 52px"><g fill="${c.crown}" ${L(W.part)}>${out}</g></g>`;
    }
    return "";
  };
  const tuft = s.crown === "tuft" ? `<g class="m-tuft" style="transform-origin:60px 20px"><path d="M52 21c-2-7 4-10 7-5 1-7 9-6 8 0 4-3 8 1 5 5" fill="${fill("head", c.body)}" ${L(W.part)}/></g>` : "";

  // --- Testa: forma, ombre (sfumata o a bande), muso, macchie
  const head = () => {
    const shade = cel
      ? `<g clip-path="url(#${id}-ch)"><ellipse cx="72" cy="66" rx="44" ry="34" fill="${c.dark}"/><ellipse cx="57" cy="47" rx="41" ry="31" fill="${c.body}"/><path d="M30 34c9-11 25-15 39-12-15 1-28 7-35 17z" fill="${c.light}"/></g>`
      : `<ellipse cx="44" cy="32" rx="11" ry="6" transform="rotate(-25 44 32)" fill="#fff" opacity=".45"/>`;
    const spots = s.pattern === "spots" ? Array.from({ length: 5 }, () => `<circle cx="${f(30 + r() * 60)}" cy="${f(24 + r() * 14)}" r="${f(2 + r() * 2.5)}" fill="${c.dark}" opacity=".55"/>`).join("") : "";
    const muzzle = s.muzzle ? `<ellipse cx="60" cy="65" rx="15" ry="10" fill="${fill("belly", c.belly)}"/>` : "";
    return `<ellipse cx="60" cy="50" rx="40" ry="33" fill="${fill("head", c.body)}"/>${shade}${spots}${muzzle}<ellipse cx="60" cy="50" rx="40" ry="33" fill="none" ${L(W.out)}/>`;
  };

  // --- Occhi a strati: base scura, iride sfumata, pupilla, riflesso colorato, 2 riflessi bianchi + stellina, palpebra e ciglia
  const eye = (cx, side) => {
    const cy = 54;
    if (mini) return `<ellipse cx="${cx}" cy="${cy}" rx="8.6" ry="10.6" fill="${c.eye}"/><ellipse cx="${cx}" cy="${cy + 4}" rx="6" ry="5" fill="${c.iris}"/><ellipse class="m-shine" cx="${cx + 3}" cy="${cy - 4}" rx="3.6" ry="4.2" fill="#fff"/>`;
    const iris = cel
      ? `<g clip-path="url(#${id}-e${side < 0 ? 1 : 2})"><ellipse cx="${cx}" cy="${cy + 9}" rx="9" ry="6.5" fill="${c.iris}"/><ellipse cx="${cx}" cy="${cy + 11}" rx="6" ry="3.2" fill="${c.irisLight}"/></g>`
      : `<ellipse cx="${cx}" cy="${cy + 1}" rx="7.4" ry="9.4" fill="url(#${id}-iris)"/><ellipse cx="${cx}" cy="${cy - 0.5}" rx="4" ry="5.2" fill="${c.eye}"/><ellipse cx="${cx}" cy="${cy + 6.4}" rx="4.6" ry="2.2" fill="${c.irisLight}" opacity=".55"/>`;
    return `<g class="m-eye">
  <ellipse cx="${cx}" cy="${cy}" rx="8.6" ry="10.6" fill="${c.eye}"/>${iris}
  <g class="m-shine"><ellipse cx="${cx + 2.8}" cy="${cy - 4.2}" rx="3.3" ry="4" fill="#fff"/><circle cx="${cx - 3.4}" cy="${cy + 4.4}" r="1.7" fill="#fff"/><circle cx="${cx + 4}" cy="${cy + 3.4}" r=".9" fill="#fff" opacity=".9"/><path d="${star4(cx - 3.8, cy - 5.2, 1.7)}" fill="#fff" opacity=".85"/></g>
  <path class="m-lid" d="M${cx - 8.8} ${cy - 1}C${cx - 8} ${cy - 13} ${cx + 8} ${cy - 13} ${cx + 8.8} ${cy - 1}" fill="none" stroke="${c.eye}" stroke-width="1.8" stroke-linecap="round"/>
  <path d="M${cx + side * 7.2} ${cy - 7}l${side * 3.4} -2.4M${cx + side * 8.6} ${cy - 3.6}l${side * 3.8} -.9" stroke="${c.eye}" stroke-width="1.4" stroke-linecap="round"/>
</g>`;
  };

  // --- Viso: guance con trattini, naso lucido, baffi, bocche e stati
  const face = () => {
    const blush = x => `<ellipse cx="${x}" cy="64" rx="8.5" ry="5" fill="url(#${id}-blush)"/>${mini ? "" : `<path d="M${x - 4} 66l2-3.4M${x} 66l2-3.4M${x + 4} 66l2-3.4" stroke="${tint(c.cheek, -0.25)}" stroke-width="1" stroke-linecap="round" opacity=".8"/>`}`;
    const whisk = s.whiskers && !mini ? `<g stroke="${c.line}" stroke-width="1" stroke-linecap="round" opacity=".55"><path d="M30 63l-11-2M30 67l-10 3M90 63l11-2M90 67l10 3"/></g>` : "";
    const nose = `<ellipse cx="60" cy="61.5" rx="3.3" ry="2.4" fill="${c.nose}"/>${mini ? "" : `<ellipse cx="58.8" cy="60.8" rx="1.1" ry=".6" fill="#fff" opacity=".85"/>`}`;
    const k = c.line;
    return `${blush(33)}${blush(87)}${whisk}
<g class="m-look"><g class="m-eyes-open m-lids" style="transform-origin:60px 54px">${eye(44, -1)}${eye(76, 1)}</g></g>
${nose}
<path class="m-mouth" d="M54 65.5q3 3.2 6 0q3 3.2 6 0" fill="none" stroke="${k}" stroke-width="${W.part}" stroke-linecap="round" stroke-linejoin="round"/>
<g class="m-st m-st-joy m-st-love" fill="none" stroke="${c.eye}" stroke-width="2.6" stroke-linecap="round"><path d="M37 56q7-8 14 0M69 56q7-8 14 0"/></g>
<g class="m-st m-st-joy"><path d="M53.5 65q6.5 9 13 0z" fill="#b84358" ${L(W.det)}/><ellipse cx="60" cy="68.4" rx="2.8" ry="1.5" fill="#ff9fb2"/></g>
<g class="m-st m-st-wow"><ellipse cx="60" cy="68" rx="3" ry="3.6" fill="#7a2140" ${L(W.det)}/><path d="${star4(52, 46, 2.4)}${star4(84, 46, 2.4)}" fill="#fff"/></g>
<g class="m-st m-st-think"><path d="M56 67q4-1.5 8 0" fill="none" stroke="${k}" stroke-width="${W.part}" stroke-linecap="round"/><circle cx="94" cy="30" r="2" fill="${c.line}" opacity=".5"/><circle cx="99" cy="24" r="2.8" fill="${c.line}" opacity=".4"/></g>
<g class="m-st m-st-sleep" fill="none" stroke="${c.eye}" stroke-width="2.2" stroke-linecap="round"><path d="M37 55q7 6 14 0M69 55q7 6 14 0"/><path d="M57 67q3 1.6 6 0"/></g>
<g class="m-st m-st-sleep m-fx" fill="${c.iris}" font-family="Nunito,system-ui,sans-serif" font-weight="900"><text x="88" y="24" font-size="11">z</text><text x="97" y="15" font-size="8">z</text></g>
<g class="m-st m-st-oops"><path d="M55 67.5q2.5-2 5 0t5 0" fill="none" stroke="${k}" stroke-width="${W.part}" stroke-linecap="round"/><path d="M92 30C95 35 97 38 92 41C87 38 89 35 92 30Z" fill="#a8dcff" stroke="#5aa6d6" stroke-width="1.2"/></g>
<g class="m-st m-st-sad"><path d="M55 68q5-4 10 0" fill="none" stroke="${k}" stroke-width="${W.part}" stroke-linecap="round"/><path d="M37 40l9-3M83 40l-9-3" stroke="${c.line}" stroke-width="1.8" stroke-linecap="round"/><path d="M36 63C34 67 34 70 37 71C40 70 40 67 36 63Z" fill="#a8dcff" stroke="#5aa6d6" stroke-width="1"/></g>
<g class="m-st m-st-love m-fx"><g fill="#ff5c8a" ${L(W.det)}><path d="${heart(22, 22, 4)}"/><path d="${heart(100, 18, 3.4)}"/><path d="${heart(104, 40, 2.8)}"/></g></g>`;
  };

  // --- Corpo seduto, pancia, coda, zampe con cuscinetti, accessorio dell'app
  const tail = { puff: `<circle cx="86" cy="100" r="8.5" fill="${fill("body", c.body)}" ${L(W.out)}/><circle cx="84" cy="97.5" r="3" fill="#fff" opacity=".35"/>`,
    long: `<path d="M80 104c14 2 25-3 28-14 1-5-4-7-7-3-5 7-12 9-21 8z" fill="${fill("body", c.body)}" ${L(W.out)}/><path d="M92 104c8-1 13-5 15-11l-2-3c-3 6-8 9-14 10z" fill="${c.dark}" opacity=".6"/>` }[s.tail];
  const body = () => {
    const shade = cel ? `<g clip-path="url(#${id}-cb)"><ellipse cx="74" cy="104" rx="28" ry="24" fill="${c.dark}"/></g>` : "";
    const belly = `<ellipse cx="59" cy="99" rx="17" ry="14" fill="${fill("belly", c.belly)}"/>`;
    return `<ellipse cx="60" cy="94" rx="27" ry="21" fill="${fill("body", c.body)}"/>${shade}${belly}<ellipse cx="60" cy="94" rx="27" ry="21" fill="none" ${L(W.out)}/>`;
  };
  const foot = x => `<ellipse cx="${x}" cy="111" rx="9" ry="5.2" fill="${fill("body", c.body)}" ${L(W.part)}/><ellipse cx="${x}" cy="112" rx="3.6" ry="2.2" style="fill:var(--m-pad,${c.pad})"/>${[-4.4, 0, 4.4].map(o => `<circle cx="${x + o}" cy="${f(108.6 + Math.abs(o) / 6)}" r="1.3" style="fill:var(--m-pad,${c.pad})"/>`).join("")}`;
  const paw = (x, rot) => `<ellipse cx="${x}" cy="94" rx="6" ry="5.2" transform="rotate(${rot} ${x} 94)" fill="${fill("body", c.body)}" ${L(W.part)}/><path d="M${x - 2} 90.6v2M${x + 1.4} 90.8v2" stroke="${c.line}" stroke-width=".9" stroke-linecap="round"/>`;
  const acc = typeof s.accessory === "function" ? s.accessory(c, { L, W, fill }) : "";
  const fx = `<g class="m-fx m-twinkles"><path class="m-twinkle" d="${star4(14, 46, 4)}" fill="#ffd36e"/><path class="m-twinkle" d="${star4(108, 64, 3.2)}" fill="#ffb3c9" style="animation-delay:-.8s"/><path class="m-twinkle" d="${star4(104, 96, 2.6)}" fill="#9fdcff" style="animation-delay:-1.6s"/></g>`;

  const state = `<style>.m-st{display:none}${MOODS.map(m => `[data-mood="${m}"] .m-st-${m}`).join(",")}{display:inline}[data-mood="joy"] .m-eyes-open,[data-mood="love"] .m-eyes-open,[data-mood="sleep"] .m-eyes-open{display:none}${["joy", "wow", "think", "sleep", "oops", "sad"].map(m => `[data-mood="${m}"] .m-mouth`).join(",")}{display:none}</style>`;
  const svgOpen = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="${size}" height="${size}" class="m-svg m-${s.style}" data-mood="${MOODS.includes(mood) ? mood : "happy"}"${label ? ` role="img" aria-label="${label.replace(/[<>&"]/g, "")}"` : ` aria-hidden="true"`} focusable="false">`;

  // Mini: solo la testa, ingrandita quanto entra nel riquadro con 4 di margine (ingombri misurati in Chromium).
  const box = [EARS_BOX[s.ears] || EARS_BOX.round, CROWN_BOX[s.crown] || EARS_BOX.round];
  const [x0, y0, x1, y1] = [0, 1, 2, 3].map(i => (i < 2 ? Math.min : Math.max)(...box.map(b => b[i])) + (i < 2 ? -1.5 : 1.5));
  const k = Math.min(112 / (x1 - x0), 112 / (y1 - y0), 1.32), mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
  if (mini) return `${svgOpen}${state}${defs}<g transform="translate(60 60) scale(${k.toFixed(3)}) translate(${(-mx).toFixed(2)} ${(-my).toFixed(2)})">${crown()}${ear(-1)}${ear(1)}${head()}${tuft}${face()}</g></svg>`;
  return `${svgOpen}${state}${defs}
<ellipse class="m-ground" cx="60" cy="114.5" rx="31" ry="4.6" fill="url(#${id}-ground)"/>
<g class="m-body">
${tail ? `<g class="m-tail" style="transform-origin:80px 102px">${tail}</g>` : ""}
${body()}
<g class="m-feet">${foot(47)}${foot(73)}</g>
${acc ? `<g class="m-acc">${acc}</g>` : ""}
<g class="m-paws">${paw(48, -18)}${paw(72, 18)}</g>
<g class="m-head" style="transform-origin:60px 80px">${crown()}${ear(-1)}${ear(1)}${head()}${tuft}${face()}</g>
${fx}
</g></svg>`;
}
