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
  // capibara: orecchie piccole in alto, muso largo e piatto più scuro con due narici (al posto del muso tondo del kit)
  const dark = tint(COLORS.body, -0.14), lite = tint(COLORS.body, 0.28), nos = tint(COLORS.body, -0.6);
  const snout = `<path d="M31 69c0-10.5 11-15.5 29-15.5S89 58.5 89 69c0 10.5-12 16-29 16S31 79.5 31 69z" fill="${dark}"/><path d="M38 62c4-4 12-5.6 22-5.6s18 1.6 22 5.6c-6-1.6-13-2.4-22-2.4s-16 .8-22 2.4z" fill="${lite}" opacity=".6"/>`;
  const capy = s0 => s0
    .replace(/<circle cx="27" cy="27" r="11.5" fill="[^"]*"/g, `<circle cx="33" cy="21.5" r="6.4" fill="${tint(COLORS.body, -0.18)}"`).replace(/<circle cx="27.5" cy="28" r="6"/g, '<circle cx="33.3" cy="22.2" r="2.9" opacity=".6"')
    .replace(/<ellipse cx="60" cy="65" rx="15" ry="10" fill="[^"]*"\/>/, snout)
    .replace(/<ellipse cx="60" cy="61.5" rx="3.3" ry="2.4" fill="[^"]*"\/>(<ellipse cx="58.8"[^>]*\/>)?/, `<path d="M51.5 61.5q2.6-2.4 5.2 0M63.3 61.5q2.6-2.4 5.2 0" fill="none" stroke="${nos}" stroke-width="2.2" stroke-linecap="round"/>`);
  // testa a botte, più larga che alta, con la fronte piatta (al posto dell'ovale del kit)
  const HEAD = 'path d="M21 46C21 25 37 18 60 18S99 25 99 46V56C99 75 83 83 60 83S21 75 21 56Z"';
  svg = svg.replace(/ellipse cx="60" cy="50" rx="40" ry="33"/g, HEAD);
  svg = capy(svg)
    // occhi più piccoli e più in alto, ai lati: il muso lungo della capibara occupa la metà bassa del viso
    .replace(/<g class="m-eye">/, '<g class="m-eye" transform="matrix(.78 0 0 .78 8.5 6.4)">').replace(/<g class="m-eye">/, '<g class="m-eye" transform="matrix(.78 0 0 .78 18.2 6.4)">')
    .replace("M37 56q7-8 14 0M69 56q7-8 14 0", "M35 49.5q6-6.5 12-0M73 49.5q6-6.5 12 0").replace("M37 55q7 6 14 0M69 55q7 6 14 0", "M35 48.5q6 5 12 0M73 48.5q6 5 12 0");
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
