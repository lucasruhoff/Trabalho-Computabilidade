//tree.js - Desenho da árvore de execução (todas as escolhas não determinísticas).
(function (root) {
  'use strict';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ROWH = 38, PAD = 16, NODEH = 26;

  class TreeView {
    constructor(el, cb) {
      this.el = el;
      this.cb = cb || {};
      el.addEventListener('click', (e) => {
        const g = e.target.closest && e.target.closest('.t-node');
        if (g && this.cb.onSelect) this.cb.onSelect(Number(g.getAttribute('data-id')));
      });
    }

    clear(msg) {
      this.el.innerHTML = '<div class="tree-empty">' + esc(msg || 'A árvore de execução aparece aqui depois que você iniciar a execução.') + '</div>';
    }

   // run = resultado de createRun; k = passo atual.
    render(run, k, opts) {
      opts = opts || {};
      const vis = [];
      for (const n of run.nodes) { if (n.born <= k) vis.push(n); else break; }
      const N = vis.length;
      const kids = vis.map(() => []);
      for (let i = 1; i < N; i++) kids[vis[i].parent].push(i);
      const leaves = new Array(N).fill(1);
      for (let i = N - 1; i >= 0; i--) if (kids[i].length) leaves[i] = kids[i].reduce((s, c) => s + leaves[c], 0);
      const y0 = new Array(N).fill(0);
      for (let i = 0; i < N; i++) { let cur = y0[i]; for (const c of kids[i]) { y0[c] = cur; cur += leaves[c]; } }
      const Y = (i) => PAD + (y0[i] + leaves[i] / 2) * ROWH;

      const widths = vis.map((n) => Math.max(46, n.state.length * 8 + 22 + String(n.pos).length * 6));
      const colW = Math.max(...widths) + 56;
      const X = (i) => PAD + vis[i].born * colW;

      const focusPath = new Set();
      if (opts.focusId != null && opts.focusId < N) {
        for (let i = opts.focusId; i != null; i = vis[i].parent) focusPath.add(i);
      }
      const acc = opts.acceptPath || new Set();

      let edges = '', nodes = '';
      for (let i = 1; i < N; i++) {
        const p = vis[i].parent;
        const x1 = X(p) + widths[p], y1 = Y(p), x2 = X(i), y2 = Y(i), xm = (x1 + x2) / 2;
        const cls = acc.has(i) ? ' acc' : focusPath.has(i) ? ' sel' : '';
        edges += '<path class="t-edge' + cls + '" d="M' + x1 + ',' + y1 + ' C' + xm + ',' + y1 + ' ' + xm + ',' + y2 + ' ' + x2 + ',' + y2 + '"/>';
        const eps = vis[i].via === root.AF.EPS;
        edges += '<text class="t-lbl' + (eps ? ' eps' : '') + '" x="' + xm + '" y="' + ((y1 + y2) / 2 - 4) + '">' + esc(vis[i].via) + '</text>';
      }
      for (let i = 0; i < N; i++) {
        const n = vis[i];
        const w = widths[i];
        const expanded = n.status === 'active' && n.born < k;
        const cls = 't-node ' + (expanded ? 'expanded' : n.status) + (focusPath.has(i) ? ' sel' : '') + (n.born === k && n.status === 'active' ? ' front' : '');
        const mark = n.status === 'accept' ? ' ✓' : n.status === 'reject' || n.status === 'dead' ? ' ✗' : n.status === 'loop' ? ' ↻' : '';
        nodes += '<g class="' + cls + '" data-id="' + n.id + '"><title>' + esc(n.state + ' - posição ' + n.pos + ' - ' + n.status) + '</title>' +
          '<rect x="' + X(i) + '" y="' + (Y(i) - NODEH / 2) + '" width="' + w + '" height="' + NODEH + '" rx="13"/>' +
          '<text class="nm" x="' + (X(i) + 11) + '" y="' + Y(i) + '">' + esc(n.state) + mark + '</text>' +
          '<text class="ps" x="' + (X(i) + w - 10) + '" y="' + (Y(i) + 1) + '" text-anchor="end">' + n.pos + '</text></g>';
      }
      const W = PAD * 2 + (k + 1) * colW, H = PAD * 2 + leaves[0] * ROWH;
      this.el.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '" viewBox="0 0 ' + W + ' ' + H + '">' + edges + nodes + '</svg>';

      if (opts.scroll) {
        const el = this.el;
        el.scrollLeft = Math.max(0, PAD + k * colW - el.clientWidth + colW + 40);
        const fid = opts.focusId != null && opts.focusId < N ? opts.focusId : null;
        if (fid != null) el.scrollTop = Math.max(0, Y(fid) - el.clientHeight / 2);
      }
    }
  }

  root.TreeView = TreeView;
})(typeof self !== 'undefined' ? self : this);
