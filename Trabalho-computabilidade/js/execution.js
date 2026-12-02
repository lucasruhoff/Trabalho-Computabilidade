// Explora todos os caminhos em largura (árvore de execução).
// Cada configuração é (estado, posição na entrada). Em cada passo,
// expandimos cada ramo ativo em uma transição (ε ou símbolo).
// Se algum nó chega em (final, fim da entrada) → ACEITA.
// Se ninguém mais avança → REJEITADA.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./automaton.js'));
  else Object.assign(root.AF, factory(root.AF));
})(typeof self !== 'undefined' ? self : this, function (AF) {
  'use strict';
  const { EPS, MAX_NODES, buildDelta, epsClosure } = AF;

  //parte mais importante
  function createRun(a, texto, maxNodes) {
    const limit = maxNodes || MAX_NODES;
    const input = Array.from(texto);
    const n = input.length;
    const delta = buildDelta(a);
    const finais = new Set(a.finais);
    const nodes = [];

    function successors(state, pos) {
      const out = [];

      for (const t of delta(state, EPS)) out.push({ to: t, via: EPS, pos });

      if (pos < n) for (const t of delta(state, input[pos])) out.push({ to: t, via: input[pos], pos: pos + 1 });
      return out;
    }

    function make(parent, state, pos, via, born) {
      const node = { id: nodes.length, parent, state, pos, via, born, status: 'active', children: [] };
      nodes.push(node);

      if (pos === n && finais.has(state)) node.status = 'accept';

      else {
        let loop = false;
        for (let p = parent; p !== null; p = nodes[p].parent) {
          if (nodes[p].state === state && nodes[p].pos === pos) { loop = true; break; }
        }
        if (loop) node.status = 'loop';
        else if (successors(state, pos).length === 0) node.status = pos === n ? 'reject' : 'dead';
      }
      
      return node;
    }

    const root = make(null, a.inicial, 0, null, 0);
    const steps = [[root.id]];
    let result = null, truncated = false, k = 0;

    for (;;) {
      const cur = steps[k].map((id) => nodes[id]);
      if (cur.some((x) => x.status === 'accept')) { result = 'ACEITA'; break; }
      const frontier = cur.filter((x) => x.status === 'active');
      if (!frontier.length) { result = 'REJEITADA'; break; }
      const next = [];
      for (const f of frontier) {
        for (const s of successors(f.state, f.pos)) {
          if (nodes.length >= limit) { truncated = true; break; }
          const c = make(f.id, s.to, s.pos, s.via, k + 1);
          f.children.push(c.id);
          next.push(c.id);
        }
        if (truncated) break;
      }
      k++;
      steps.push(next);
      if (truncated) { result = 'LIMITE'; break; }
    }
    return { input, nodes, steps, result, truncated };
  }
  // 
  function pathTo(run, id) {
    const out = [];
    for (let n = run.nodes[id]; n; n = n.parent === null ? null : run.nodes[n.parent]) out.push(n);
    return out.reverse();
  }

  function acceptsBySubset(a, texto) {
    const delta = buildDelta(a);
    let cur = epsClosure(a, [a.inicial]);
    for (const c of Array.from(texto)) {
      const nx = new Set();
      for (const s of cur) for (const t of delta(s, c)) nx.add(t);
      cur = epsClosure(a, [...nx]);
    }
    return cur.some((s) => a.finais.includes(s));
  }

  return { createRun, pathTo, acceptsBySubset };
});