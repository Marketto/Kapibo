// Reporter compatto per node --test: costa pochi token agli agenti che leggono l'output di npm test.
// Se tutto passa: una riga «Test: N ok, S saltati, 0 falliti». Per ogni fallimento: nome, messaggio e posizione,
// anche per suite che non partono, hook rotti e file che non si caricano (con le ultime righe di stderr).
//   node --test --test-reporter=./tools/test-reporter.mjs tests/*.test.mjs
export default async function* compact(source) {
  let ok = 0, skip = 0;
  const fails = [], stderr = new Map(), hooks = new Map();
  const base = f => f.split(/[\\/]/).pop();
  // Dallo stderr di un file: le righe con l'errore, senza la pila delle chiamate.
  const errLines = t => t.split("\n").filter(l => /\b\w*Error\b|^\s*throw\b/.test(l) && !/^\s+at /.test(l)).slice(0, 6);
  const where = d => (d.file ? ` (${d.file.split(/[\\/]/).slice(-2).join("/")}:${d.line ?? "?"})` : "");
  for await (const { type, data } of source) {
    if (type === "test:stderr" && data.file) stderr.set(base(data.file), (stderr.get(base(data.file)) || "") + data.message);
    if (type === "test:pass" && data.details?.type !== "suite") data.skip || data.todo ? skip++ : ok++;
    if (type !== "test:fail") continue;
    const err = data.details?.error, cause = err?.cause ?? err;
    if (data.todo) { skip++; continue; } // un todo che fallisce non fa fallire node --test
    // Una suite fallisce anche solo perché un suo test è fallito (già contato): conta solo se fallisce da sé.
    if (data.details?.type === "suite" && err?.failureType === "subtestsFailed") continue;
    const msg = String(cause?.message ?? cause).split("\n"), diff = msg.slice(1).filter(l => /^\s*[+-] /.test(l));
    const body = (diff.length ? [msg[0], ...diff] : msg).slice(0, 15);
    // Hook rotto: i test dentro risultano «cancelled»; la causa vera arriva sulla suite (hookFailed).
    if (err?.failureType === "hookFailed") hooks.set(data.file, msg[0]);
    if (err?.failureType === "cancelledByParent" && hooks.get(data.file)) body.push(`causa: ${hooks.get(data.file)}`);
    fails.push({ head: `✗ ${data.name}${where(data)}`, body, file: /^test failed$/i.test(msg[0]) ? data.file : null });
  }
  // «test failed» senza dettagli (file che non si carica, errore asincrono): la causa è nello stderr del file,
  // che può arrivare dopo l'evento di fallimento.
  for (const f of fails) if (f.file && stderr.get(base(f.file))) f.body.push(...errLines(stderr.get(base(f.file))));
  if (fails.length) yield fails.map(f => `${f.head}\n  ${f.body.join("\n  ")}`).join("\n") + "\n";
  yield `Test: ${ok} ok, ${skip} saltati, ${fails.length} ${fails.length === 1 ? "fallito" : "falliti"}\n`;
}
