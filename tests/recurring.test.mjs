// Spese fisse: scadenze, variazioni con decorrenza, niente doppioni, spese toccate dall'utente rispettate. Dati inventati.
import test from "node:test";
import assert from "node:assert/strict";
import { amountAt, dueMonths, nextDue, planEntries } from "../js/recurring.js";

const mutuo = { id: "r1", name: "Mutuo prova", cat: "mortgage", every: 1, day: 31, start: "2030-01", end: null,
  steps: [{ from: "2030-01", amt: 500 }, { from: "2030-03", amt: 520 }] };

test("importo in vigore con le variazioni", () => {
  assert.equal(amountAt(mutuo, "2029-12"), null);
  assert.equal(amountAt(mutuo, "2030-02"), 500);
  assert.equal(amountAt(mutuo, "2030-03"), 520);
  assert.equal(amountAt(mutuo, "2031-07"), 520);
});

test("scadenze ogni N mesi, con fine e prossima scadenza", () => {
  const tel = { id: "r2", start: "2030-01", every: 2, end: "2030-07", steps: [{ from: "2030-01", amt: 30 }] };
  assert.deepEqual(dueMonths(tel, "2030-12"), ["2030-01", "2030-03", "2030-05", "2030-07"]);
  assert.equal(nextDue(tel, "2030-02"), "2030-03");
  assert.equal(nextDue(tel, "2030-08"), null);
});

test("spese create una volta sola, giorno adattato al mese, aggiornate solo se non toccate", () => {
  const s = { recurring: [mutuo], entries: [] };
  const p1 = planEntries(s, "2030-03");
  assert.deepEqual(p1.map(e => [e.id, e.d, e.amt]), [["rec-r1-2030-01", "2030-01-31", 500], ["rec-r1-2030-02", "2030-02-28", 500], ["rec-r1-2030-03", "2030-03-31", 520]]);
  s.entries = p1;
  assert.equal(planEntries(s, "2030-03").length, 0);
  // variazione nuova da febbraio: si aggiornano febbraio e marzo, ma marzo l'utente l'ha cambiato a mano
  s.entries = p1.map(e => (e.m === "2030-03" ? { ...e, amt: 999, auto: 0 } : e));
  const m2 = { ...mutuo, steps: [...mutuo.steps, { from: "2030-02", amt: 510 }] };
  const p2 = planEntries({ ...s, recurring: [m2] }, "2030-03");
  assert.deepEqual(p2.map(e => [e.m, e.amt]), [["2030-02", 510]]);
  // spesa cancellata: non torna
  s.entries = p1.map(e => (e.m === "2030-01" ? { ...e, del: 1 } : e));
  assert.equal(planEntries(s, "2030-03").length, 0);
});
