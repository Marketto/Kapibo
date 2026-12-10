import test from "node:test";
import assert from "node:assert/strict";
import { mascotSVG } from "../js/mascot.js";

test("Kapi mantiene i tratti leggibili della capibara anche nella versione mini", () => {
  for (const mini of [false, true]) {
    const svg = mascotSVG({ uid: mini ? "kapi-mini-test" : "kapi-test", mini });
    assert.match(svg, /M29 67c0-8\.8 12-13\.2 31-13\.2S91 58\.2 91 67/);
    assert.match(svg, /cx="56\.2" cy="62\.1" rx="1\.5" ry="1\.15"/);
    assert.match(svg, /cx="63\.8" cy="62\.1" rx="1\.5" ry="1\.15"/);
    assert.match(svg, /cx="33" cy="21\.5" r="5\.5"/);
    assert.match(svg, /cx="60" cy="13\.5" r="8\.2"/);
    assert.match(svg, /matrix\(\.72 0 0 \.72/);
    assert.doesNotMatch(svg, /stroke-width="1\.4" stroke-linecap="round"/);
    assert.doesNotMatch(svg, /NaN|undefined/);
  }
});

test("la bocca resta sotto il naso largo e la moneta resta nell'icona completa", () => {
  const svg = mascotSVG({ uid: "kapi-face-test" });
  assert.match(svg, /M60 68\.5v3\.2/);
  assert.match(svg, /M62\.6 95\.4a4\.4 4\.4 0 1 0 0 7\.2/);
});
