// Spese fisse / ricorrenti (raccolta "recurring"): mutuo, affitto, telefono, abbonamenti.
// Record: { id, name, cat, every (mesi: 1, 2, 3, 6, 12), day (1–31), start "YYYY-MM", end "YYYY-MM" | null,
//           steps: [{ from: "YYYY-MM", amt }] (importo e sue variazioni con decorrenza), u, del }
// Ogni mese dovuto diventa una spesa con id fisso "rec-<id>-<mese>": due dispositivi non creano doppioni, e una spesa
// cancellata non torna. Le spese create da sole hanno auto: 1; se l'utente le modifica (auto: 0) non si toccano più.

const ym = m => { const [y, mo] = m.split("-").map(Number); return y * 12 + mo - 1; };
const fromYm = n => `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, "0")}`;

/** Importo in vigore nel mese m (l'ultima variazione con decorrenza ≤ m), o null prima dell'inizio. */
export function amountAt(rec, m) {
  const st = [...(rec.steps || [])].filter(s => s.from && s.amt != null).sort((a, b) => (a.from < b.from ? -1 : 1));
  let v = null; for (const s of st) if (s.from <= m) v = s.amt;
  return v;
}

/** Mesi dovuti da start a min(end, fino), uno ogni «every» mesi. */
export function dueMonths(rec, upTo) {
  if (!rec.start) return [];
  const out = [], e = rec.end && rec.end < upTo ? rec.end : upTo, step = Math.max(1, rec.every | 0 || 1);
  for (let n = ym(rec.start); n <= ym(e); n += step) out.push(fromYm(n));
  return out;
}

/** Prossima scadenza dal mese m in poi (anche m), o null se finita. */
export function nextDue(rec, m) {
  if (!rec.start) return null;
  const step = Math.max(1, rec.every | 0 || 1); let n = ym(rec.start);
  if (n < ym(m)) n += Math.ceil((ym(m) - n) / step) * step;
  const r = fromYm(n); return rec.end && r > rec.end ? null : r;
}

const dayIn = (m, day) => { const [y, mo] = m.split("-").map(Number), last = new Date(y, mo, 0).getDate(); return `${m}-${String(Math.min(Math.max(1, day | 0 || 1), last)).padStart(2, "0")}`; };

/** Spese da creare o aggiornare fino al mese upTo compreso (le auto non toccate seguono nome, categoria e importo). */
export function planEntries(state, upTo) {
  const byId = new Map((state.entries || []).map(e => [e.id, e])), out = [];
  for (const rec of state.recurring || []) {
    if (rec.del) continue;
    for (const m of dueMonths(rec, upTo)) {
      const amt = amountAt(rec, m); if (amt == null) continue;
      const id = `rec-${rec.id}-${m}`, ex = byId.get(id);
      const want = { id, m, d: dayIn(m, rec.day), cat: rec.cat || "other", amt, note: rec.name, src: "recurring", rec: rec.id, auto: 1 };
      if (!ex) out.push(want);
      else if (ex.auto && !ex.del && (ex.amt !== amt || ex.cat !== want.cat || ex.note !== want.note || ex.d !== want.d)) out.push({ ...ex, ...want });
    }
  }
  return out;
}
