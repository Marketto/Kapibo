// R04: icone dell'app dalla mascotte (js/mascot.js), con le proporzioni di Ottoteca (tools/icona-app.mjs):
// mascotte grande e centrata, rifinita (contorno, ombre, lucido), accessorio dell'app tra le zampe (SPEC.accessory), gradiente pastello.
// Sfondo: COLORS.iconBg se impostato (una tinta o tre separate da virgola), altrimenti calcolato (contrasto ≥ 3:1 col corpo).
//   node tools/icons.mjs        CHROMIUM_PATH=/percorso/chrome se Playwright non trova il browser
import fs from "node:fs";
import { chromium } from "playwright";
import { mascotSVG, COLORS } from "../js/mascot.js";
import { palette } from "../js/mascot-kit.js";
import { iconBackground, iconGradient, contrast } from "./colors.mjs";
import { iconaSVG, togliEffetti, copre } from "./icona-app.mjs";

const stops = COLORS.iconBg ? (COLORS.iconBg.includes(",") ? COLORS.iconBg.split(",").map(x => x.trim()) : [COLORS.iconBg]) : iconGradient(COLORS.body, palette(COLORS).line);
const bg = stops[Math.floor(stops.length / 2)];
const inner = togliEffetti(mascotSVG({ size: 120, uid: "ic" }).replace(/<svg[^>]*>|<\/svg>/g, ""));
fs.mkdirSync("icons", { recursive: true });
// Favicon: la versione mini (solo la testa) si legge meglio a 16–32 px della mascotte intera.
const miniInner = mascotSVG({ size: 120, mini: true, uid: "fav" }).replace(/<svg[^>]*>|<\/svg>/g, "");
fs.writeFileSync("icons/favicon.svg", `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="28" fill="${bg}"/><g transform="translate(6 6) scale(.9)">${miniInner}</g></svg>`);

const browser = await chromium.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {});
const page = await browser.newPage();
// Ingombro vero della mascotte (con accessorio, senza scintille), misurato nel browser.
await page.setContent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="120" height="120"><g id="m">${inner}</g></svg>`);
const { box, occhi, viso, acc } = await page.evaluate(() => {
  const bb = el => { if (!el) return null; const b = el.getBBox(); return { x: b.x, y: b.y, width: b.width, height: b.height }; };
  const eyes = bb(document.querySelector("#m .m-eyes-open")), mouth = bb(document.querySelector("#m .m-mouth"));
  const viso = eyes && mouth ? { x: Math.min(eyes.x, mouth.x), y: eyes.y, width: Math.max(eyes.x + eyes.width, mouth.x + mouth.width) - Math.min(eyes.x, mouth.x), height: mouth.y + mouth.height - eyes.y } : eyes;
  return { box: bb(document.getElementById("m")), occhi: eyes ? eyes.x + eyes.width / 2 : undefined, viso, acc: bb(document.querySelector("#m .m-acc")) };
});
// R04: un oggetto non copre mai occhi, naso e bocca (meglio di lato, in una mano, o nessun oggetto).
if (acc && viso && copre(acc, viso)) { console.error("L'accessorio copre il viso della mascotte: mettilo di lato, in una mano (SPEC.accessory), o toglilo."); process.exit(1); }
const inchiostro = palette(COLORS).line;
const icon = iconaSVG({ inner, box, stops, inchiostro, occhi });
const maskable = iconaSVG({ inner, box, stops, inchiostro, occhi, maskable: true });
fs.writeFileSync("icons/icon.svg", icon);
// R17: icona piccola della barra di stato per le notifiche: sagoma bianca della versione mini (Android la vuole così).
const badge = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" style="filter:brightness(0) invert(1)">${miniInner}</svg>`;
for (const [name, svg, size] of [["icon-192.png", icon, 192], ["icon-512.png", icon, 512], ["maskable-512.png", maskable, 512], ["badge-96.png", badge, 96]]) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<body style="margin:0;background:transparent">${svg.replace("<svg ", `<svg width="${size}" height="${size}" `)}</body>`);
  await page.screenshot({ path: `icons/${name}`, omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } });
}
await browser.close();
const line = palette(COLORS).line;
console.log(`Icone OK → icons/ (sfondo ${stops.join(" → ")}; contrasto col contorno ≥ ${Math.min(...stops.map(c => contrast(line, c))).toFixed(1)}:1, col corpo ≥ ${Math.min(...stops.map(c => contrast(COLORS.body, c))).toFixed(1)}:1)`);
