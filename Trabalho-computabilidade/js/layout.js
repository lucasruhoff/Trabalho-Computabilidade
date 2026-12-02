//layout.js - Posicionamento automático dos estados no diagrama.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./automaton.js'));
  else Object.assign(root.AF, factory(root.AF));
})(typeof self !== 'undefined' ? self : this, function (AF) {
  'use strict';
  const { EPS, buildDelta, stateNames } = AF;

  function autoLayout(a, force) {
    const need = force ? a.estados : a.estados.filter((s) => typeof s.x !== 'number' || typeof s.y !== 'number');
    if (!need.length) return;
    const delta = buildDelta(a);
    const syms = a.alfabeto.concat(EPS);
    const layer = new Map();
    const order = [];
    const visit = (start) => {
      if (layer.has(start)) return;
      layer.set(start, layer.size ? Math.max(...layer.values()) + 1 : 0);
      const q = [start];
      while (q.length) {
        const s = q.shift();
        order.push(s);
        for (const sym of syms) for (const t of delta(s, sym)) {
          if (!layer.has(t)) { layer.set(t, layer.get(s) + 1); q.push(t); }
        }
      }
    };
    if (a.inicial != null) visit(a.inicial);
    for (const n of stateNames(a)) visit(n);
    const byLayer = new Map();
    for (const n of order) {
      const l = layer.get(n);
      if (!byLayer.has(l)) byLayer.set(l, []);
      byLayer.get(l).push(n);
    }
    const pos = new Map();
    for (const [l, list] of byLayer) {
      list.forEach((n, i) => pos.set(n, { x: 90 + l * 150, y: 240 + (i - (list.length - 1) / 2) * 90 }));
    }
    for (const s of need) { const p = pos.get(s.nome); if (p) { s.x = p.x; s.y = p.y; } }
  }

  return { autoLayout };
});