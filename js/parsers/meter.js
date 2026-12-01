// Foto del contatore → lettura. Le righe che iniziano con «@D » vengono dal display trovato nella foto (ocr.meterDisplay)
// e valgono di più. Si scartano i numeri di serie: cifre attaccate a lettere («24R4E5KAA02114001»), numeri dopo «N.»,
// «COD», «matricola», «S/N», e numeri di 9 cifre o più. Con l'ultima lettura (last) vince il valore più vicino sopra di lei.
const SERIAL = /\b(?:n|nr|no|cod|matr(?:icola)?|s\/?n|serial|id|pdr|pod|art)\b\.?\s*:?\s*$/i;
export function parseMeter(text, { last } = {}) {
  const cand = [];
  String(text).split(/\n/).forEach((line, li) => {
    // rulli meccanici: le linee tra i rulli lette come «1» («012121211» = 0 2 2 2 1): si tolgono
    line = line.replace(/\b\d(?:1\d){3,}1?\b/g, m => { const e = [...m].filter((_, i) => i % 2 === 0).join(""); return m.length % 2 ? e : e; });
    const disp = line.startsWith("@D "), l = (disp ? line.slice(3) : line).replace(/(?<=\d)[oO]|[oO](?=\d)/g, "0").replace(/(?<=\d)[lI|]|[lI|](?=\d)/g, "1");
    for (const m0 of l.matchAll(/\d(?:[\d ]*\d)?(?:[.,] ?\d{1,3})?/g)) {
      let m = { 0: m0[0], index: m0.index };
      // «A1 0 1 2 3 4,5»: la prima cifra attaccata a una lettera è un'etichetta, il resto può essere la lettura
      if (/[\p{L}]$/u.test(l.slice(0, m.index)) && m[0].includes(" ")) { const sp = m[0].indexOf(" ") + 1; m = { 0: m[0].slice(sp), index: m.index + sp }; }
      const raw = m[0].trim(), before = l.slice(0, m.index), after = l.slice(m.index + m[0].length);
      if (/[\p{L}]$/u.test(before) || /^[\p{L}]/u.test(after)) continue;          // parte di un codice alfanumerico
      if (SERIAL.test(before)) continue;
      const s = raw.replace(/\s/g, ""), digits = s.replace(/\D/g, "");
      if (digits.length > 9 || digits.length < 3) continue;
      const v = parseFloat(s.replace(",", ".")); if (!isFinite(v)) continue;
      let score = digits.length;
      if (disp) score += 20;
      if (/^0\d{3,}/.test(s)) score += 3;                                          // contatori: zeri davanti
      if (/[=:]\s*$/.test(before)) score += 6;
      if (/^\s*(?:kwh|m3|m³|mc|smc|kvarh|l)\b/i.test(after) || /\b(?:kwh|m3|m³|smc)\b/i.test(l)) score += 4;
      if (/^\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/.test(raw + after)) continue;       // data
      cand.push({ v, score, li });
      // numero con spazi: anche i suoi pezzi da soli («7 02221» → 02221), la cifra in più può essere rumore
      if (/\s/.test(raw)) for (const tk of raw.split(/\s+/)) if (tk.replace(/\D/g, "").length >= 4) { const tv = parseFloat(tk.replace(",", ".")); if (isFinite(tv)) cand.push({ v: tv, score: tk.replace(/\D/g, "").length + (disp ? 20 : 0) + (/^0\d{3,}/.test(tk) ? 3 : 0), li }); }
    }
  });
  cand.sort((a, b) => b.score - a.score || a.li - b.li);
  const seen = new Set(), opts = cand.filter(c => !seen.has(c.v) && seen.add(c.v)).map(c => c.v);
  let value = opts.length ? opts[0] : null;
  if (last != null && opts.length) { const up = opts.filter(v => v >= last).sort((a, b) => a - b); if (up.length) value = up[0]; }
  return { value, options: opts.slice(0, 4) };
}
