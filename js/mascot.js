// Kapi, la capibara con lo yuzu in testa e la moneta tra le zampe (R01, R04). Disegnata con il kit di app-forge
// (js/mascot-kit.js, copia: non si modifica qui): qui solo colori, scheda e le parti della capibara (testa a botte,
// muso largo e piatto con le narici, orecchie piccole, occhi più in alto, yuzu in testa). Animazioni: css/mascot.css.
// Proposta scelta il 2026-12-08: docs/proposte/2026-12-08-mascotte-icona.json (variante C, «più capibara»).
import { list } from "./i18n.js";
import { buildMascot, tint } from "./mascot-kit.js";
export { tint };
export const COLORS = { body: "#b37a4f", cheek: "#ff9fb0", iris: "#7a4a2a", crown: "", iconBg: "#ffe3c9,#ffd2ad,#ffc79e" };
export const SPEC = {
  name: "Kapi", character: "calma, gentile, golosa", style: "soft",
  ears: "round", tail: "none", crown: "none", muzzle: true, whiskers: false, pattern: "none",
  accessory: (c, { L, W }) => `<g><circle cx="60" cy="99" r="10" fill="#ffd25e" ${L(W.part)}/><circle cx="60" cy="99" r="6.8" fill="none" stroke="#e0a62a" stroke-width="1.3"/><path d="M62.6 95.4a4.4 4.4 0 1 0 0 7.2M55.4 98h5.6M55.4 100.6h5.6" fill="none" stroke="#b9791a" stroke-width="1.5" stroke-linecap="round"/><ellipse cx="56.6" cy="94.6" rx="2.4" ry="1.4" fill="#fff" opacity=".7"/></g>`,
};
let n = 0;
export function mascotSVG({ mood = "happy", size = 140, uid, mini = false } = {}) {
  // lo yuzu sta sulla testa (dentro m-head, dietro il viso): si muove con lei
  const line = tint(COLORS.body, -0.62), yuzu = `<g class="m-yuzu"><circle cx="60" cy="13.5" r="8.2" fill="#ffc23d" class="m-ol" style="stroke:var(--m-line,${line})" stroke-width="${mini ? 2.6 : 1.8}" stroke-linejoin="round"/><circle cx="57" cy="10.5" r="2.4" fill="#fff6c9" opacity=".85"/><path d="M60 5.6c2.4-4.6 7.4-5 9.2-3-2.6 2.6-5.6 3.6-9.2 3z" fill="#7cc576" class="m-ol" style="stroke:var(--m-line,${line})" stroke-width="${mini ? 1.6 : 1.1}" stroke-linejoin="round"/></g>`;
  let svg = buildMascot({ ...SPEC, colors: { body: COLORS.body, cheek: COLORS.cheek, iris: COLORS.iris, irisLight: "#ffd9a8", belly: tint(COLORS.body, 0.38), crown: COLORS.crown } }, { mood, size, mini, uid: uid || `m${++n}` });
  // capibara: orecchie piccole e alte, muso largo e squadrato, naso largo con due narici e bocca bassa.
  const dark = tint(COLORS.body, -0.14), lite = tint(COLORS.body, 0.28), nos = tint(COLORS.body, -0.6);
  const snout = `<path d="M29 67c0-8.8 12-13.2 31-13.2S91 58.2 91 67l-3.5 8.5C85 81 73 84 60 84S35 81 32.5 75.5Z" fill="${dark}"/><path d="M36 63c5-5.2 13-7.2 24-7.2s19 2 24 7.2c-7-2.1-15-3.1-24-3.1S43 60.9 36 63z" fill="${lite}" opacity=".62"/>`;
  const capy = s0 => s0
    .replace(/<circle cx="27" cy="27" r="11.5" fill="[^"]*"/g, `<circle cx="33" cy="21.5" r="5.5" fill="${tint(COLORS.body, -0.18)}"`).replace(/<circle cx="27.5" cy="28" r="6"/g, '<circle cx="33.3" cy="22.2" r="2.4" opacity=".6"')
    .replace(/<ellipse cx="60" cy="65" rx="15" ry="10" fill="[^"]*"\/>/, snout)
    .replace(/<ellipse cx="60" cy="61.5" rx="3.3" ry="2.4" fill="[^"]*"\/>((<ellipse cx="58.8"[^>]*\/>))?/, `<path d="M51.5 62.2c0-2.2 3.8-3.8 8.5-3.8s8.5 1.6 8.5 3.8-3.8 4.1-8.5 4.1-8.5-1.9-8.5-4.1Z" fill="${nos}"/><ellipse cx="56.2" cy="62.1" rx="1.5" ry="1.15" fill="${tint(COLORS.body,-0.82)}"/><ellipse cx="63.8" cy="62.1" rx="1.5" ry="1.15" fill="${tint(COLORS.body,-0.82)}"/><path d="M54 60.4q2-1.6 5-1.5" fill="none" stroke="#fff" stroke-width="1" stroke-linecap="round" opacity=".65"/>`);
  // testa a botte, più larga che alta, con la fronte piatta (al posto dell'ovale del kit)
  const HEAD = 'path d="M21 46C21 25 37 18 60 18S99 25 99 46V56C99 75 83 83 60 83S21 75 21 56Z"';
  svg = svg.replace(/ellipse cx="60" cy="50" rx="40" ry="33"/g, HEAD);
  svg = capy(svg)
    // occhi all'86% del kit, alti e ai lati: grandi da kawaii, il muso lungo della capibara occupa la metà bassa
    // del viso (proposta del 2026-12-12, variante C: docs/proposte/2026-12-12-occhi-kapi/)
    .replace(/<g class="m-eye">/, '<g class="m-eye" transform="matrix(.86 0 0 .86 6.16 -6.54)">').replace(/<g class="m-eye">/, '<g class="m-eye" transform="matrix(.86 0 0 .86 10.64 -6.54)">')
    .replace("M37 56q7-8 14 0M69 56q7-8 14 0", "M32.68 49.5q8.32-9.02 16.65 0M70.68 49.5q8.32-9.02 16.65 0").replace("M37 55q7 6 14 0M69 55q7 6 14 0", "M32.68 48.5q8.32 6.94 16.65 0M70.68 48.5q8.32 6.94 16.65 0")
    // Bocca e stati scendono sul muso: il naso largo resta il tratto più riconoscibile della capibara.
    .replace("M54 65.5q3 3.2 6 0q3 3.2 6 0", "M60 68.5v3.2m0 0q-4 3.2-8 0m8 0q4 3.2 8 0")
    .replace("M53.5 65q6.5 9 13 0z", "M53.5 69q6.5 9 13 0z")
    .replace('cx="60" cy="68.4"', 'cx="60" cy="72.4"')
    .replace('cx="60" cy="68"', 'cx="60" cy="72"')
    .replace("M56 67q4-1.5 8 0", "M56 71q4-1.5 8 0")
    .replace("M57 67q3 1.6 6 0", "M57 71q3 1.6 6 0")
    .replace("M55 67.5q2.5-2 5 0t5 0", "M55 71.5q2.5-2 5 0t5 0")
    .replace("M55 68q5-4 10 0", "M55 72q5-4 10 0");
  // Niente ciglia vistose: il profilo degli occhi resta piccolo e naturale, da capibara.
  svg = svg.replace(/<path d="M[^"]*l[^"]*M[^"]*l[^"]*" stroke="#24123f" stroke-width="1.4" stroke-linecap="round"\/>/g, "");
  // Nel disegno mini gli occhi del kit non hanno il gruppo .m-eye: scalali allo stesso modo senza avvicinarli.
  if (mini) {
    const leftEye = '<ellipse cx="44" cy="54" rx="8.6" ry="10.6" fill="#24123f"/><ellipse cx="44" cy="58" rx="6" ry="5" fill="#7a4a2a"/><ellipse class="m-shine" cx="47" cy="50" rx="3.6" ry="4.2" fill="#fff"/>';
    const rightEye = '<ellipse cx="76" cy="54" rx="8.6" ry="10.6" fill="#24123f"/><ellipse cx="76" cy="58" rx="6" ry="5" fill="#7a4a2a"/><ellipse class="m-shine" cx="79" cy="50" rx="3.6" ry="4.2" fill="#fff"/>';
    svg = svg.replace(leftEye, '<g transform="matrix(.86 0 0 .86 6.16 7.56)">' + leftEye + '</g>')
      .replace(rightEye, '<g transform="matrix(.86 0 0 .86 10.64 7.56)">' + rightEye + '</g>');
  }
  return mini ? svg.replace(/(<g transform="translate\(60 60\)[^>]*>)/, `$1${yuzu}`) : svg.replace(/(<g class="m-head"[^>]*>)/, `$1${yuzu}`);
}

/** Disegno per i punti dove Kapi sta ferma (benvenuto, giro guidato, schermate vuote, amica che parla). */
export const KAPI_SVG = mascotSVG({ size: 140, uid: "ks" }).replace('class="m-svg', 'class="kapi m-svg');

// stati di Kapibo → stati del kit (eat = gioia, idle = felice)
const MOODS = { happy: "happy", joy: "joy", wow: "wow", think: "think", sleep: "sleep", oops: "oops", sad: "sad", love: "love", eat: "joy", idle: "happy" };
const TRICKS = ["jump", "flip", "wiggle", "wave"];
let trick = 0;
const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

let el = null, bubble = null, timer = 0;
/** Gesto del kit sul contenitore (salto, capriola, dondolio, saluto, abbraccio). */
export function gesture(g) {
  if (!el || still() || !g) return;
  el.classList.remove(...TRICKS, "hug"); void el.offsetWidth; el.classList.add(g);
  clearTimeout(el._g); el._g = setTimeout(() => el.classList.remove(g), g === "hug" || g === "wave" ? 1500 : 1100);
}
export function mount(host, bubbleEl, onTap) {
  host.innerHTML = mascotSVG({ size: 140, uid: "kh" }).replace('class="m-svg', 'class="kapi m-svg');
  host.classList.add("mascot"); el = host; bubble = bubbleEl;
  host.addEventListener("click", () => { gesture(TRICKS[trick++ % TRICKS.length]); onTap ? onTap() : (mood("happy"), say("kapi.tap")); });
  live(host);
  host.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); host.click(); } });
}
/** Stato d'animo: happy, think, sleep, wow, love (cuoricini), eat (yuzu saltellante), idle. Torna a idle da solo. */
export function mood(m, ms = 1800) {
  const svg = el?.querySelector("svg"); if (!svg) return;
  svg.dataset.mood = MOODS[m] || "happy";
  if (m === "love" || m === "eat" || m === "wow") gesture("jump");
  clearTimeout(el._m); if (m !== "idle" && m !== "think" && m !== "sleep") el._m = setTimeout(() => (svg.dataset.mood = "happy"), ms);
}

/** Viva come le mascotte di app-forge: gli occhi seguono il dito con attenuazione, i riflessi al contrario; da sola si guarda intorno. */
function live(host) {
  const look = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, last: 0 };
  const apply = () => { const svg = host.querySelector("svg"); if (!svg) return;
    svg.querySelector(".m-look")?.setAttribute("transform", `translate(${look.x.toFixed(2)} ${look.y.toFixed(2)})`);
    svg.querySelectorAll(".m-shine").forEach(s => s.setAttribute("transform", `translate(${(-look.x * 0.35).toFixed(2)} ${(-look.y * 0.35).toFixed(2)})`)); };
  const loop = () => { look.x += (look.tx - look.x) * 0.16; look.y += (look.ty - look.y) * 0.16; apply();
    look.raf = Math.abs(look.tx - look.x) + Math.abs(look.ty - look.y) > 0.02 ? requestAnimationFrame(loop) : 0; };
  const lookAt = (dx, dy) => { const d = Math.hypot(dx, dy) || 1, k = Math.min(2.4, d / 60); look.tx = dx / d * k; look.ty = dy / d * k * 0.8;
    if (!look.raf && !still()) look.raf = requestAnimationFrame(loop); };
  const center = () => { const r = host.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * 0.4]; };
  addEventListener("pointermove", e => { look.last = performance.now(); const [x, y] = center(); lookAt(e.clientX - x, e.clientY - y); }, { passive: true });
  const glance = () => {
    if (performance.now() - look.last > 4000 && !document.hidden && host.querySelector("svg")?.dataset.mood !== "sleep") {
      const a = Math.random() * Math.PI * 2, far = Math.random() < 0.35 ? 0 : 60 + Math.random() * 80; lookAt(Math.cos(a) * far, Math.sin(a) * far * 0.6); }
    setTimeout(glance, 2200 + Math.random() * 3200);
  };
  glance();
}
/** Fumetto: chiave con frasi separate da | (ne sceglie una) oppure testo già tradotto con raw. */
export function say(key, { raw = false, ms = 4200 } = {}) {
  if (!bubble) return;
  const opts = raw ? [key] : list(key), txt = opts[Math.floor(Math.random() * opts.length)] || "";
  bubble.textContent = txt; bubble.hidden = !txt; bubble.classList.remove("pop"); void bubble.offsetWidth; bubble.classList.add("pop");
  clearTimeout(timer); timer = setTimeout(() => (bubble.hidden = true), ms);
}
/** Coriandoli kawaii (si spengono con prefers-reduced-motion). */
export function confetti(n = 24) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div"); box.className = "confetti"; box.setAttribute("aria-hidden", "true");
  const e = ["🌸", "💖", "⭐", "🍊", "✨", "💰"];
  for (let i = 0; i < n; i++) { const s = document.createElement("span"); s.textContent = e[i % e.length]; s.style.left = Math.random() * 100 + "%"; s.style.animationDelay = Math.random() * 0.4 + "s"; s.style.setProperty("--dx", (Math.random() * 80 - 40) + "px"); box.appendChild(s); }
  document.body.appendChild(box); setTimeout(() => box.remove(), 2200);
}

/** Scintille al punto di pressione (si spengono con prefers-reduced-motion). */
export function sparkle(x, y, n = 7, parent = document.body) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const box = document.createElement("div"); box.className = "sparkles"; box.setAttribute("aria-hidden", "true"); box.style.cssText = `left:${x}px;top:${y}px`;
  for (let i = 0; i < n; i++) { const s = document.createElement("i"), a = (i / n) * 6.283 + Math.random() * 0.6, d = 26 + Math.random() * 22; s.style.setProperty("--dx", Math.cos(a) * d + "px"); s.style.setProperty("--dy", Math.sin(a) * d + "px"); s.style.setProperty("--h", i % 2 ? "var(--c-yuzu)" : "var(--c-pri)"); box.appendChild(s); }
  parent.appendChild(box); setTimeout(() => box.remove(), 600);
}
