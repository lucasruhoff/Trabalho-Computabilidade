// graph.js - Desenho do autômato em SVG.
(function (root) {
  'use strict';
  const R = 24;  // raio do estado
  const SVGNS = 'http://www.w3.org/2000/svg';
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  class GraphView {
    constructor(svg, cb) {
      this.svg = svg;
      this.cb = cb || {};
      this.a = null;
      this.tool = 'select';
      this.sel = null;          // nome do estado selecionado
      this.pending = null;      // origem de transição em criação
      this.hl = { states: new Map(), edges: new Set() };
      this.vb = { x: 0, y: 0, w: 900, h: 500 };
      this.drag = null;
      this.pan = null;

      svg.innerHTML =
        '<defs>' +
        '<marker id="arr" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto"><path class="ah" d="M0,0 L10,5 L0,10 z"/></marker>' +
        '<marker id="arr-hot" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto"><path class="ah hot" d="M0,0 L10,5 L0,10 z"/></marker>' +
        '</defs><g id="g-edges"></g><g id="g-nodes"></g>';
      this.gEdges = svg.querySelector('#g-edges');
      this.gNodes = svg.querySelector('#g-nodes');

      svg.addEventListener('pointerdown', (e) => this._down(e));
      window.addEventListener('pointermove', (e) => this._move(e));
      window.addEventListener('pointerup', (e) => this._up(e));
      svg.addEventListener('wheel', (e) => this._wheel(e), { passive: false });
      if (window.ResizeObserver) new ResizeObserver(() => this._applyVB()).observe(svg);
      window.addEventListener('keydown', (e) => this._key(e));
    }

    // API pública
    setAutomaton(a) { this.a = a; this.sel = null; this.pending = null; this.render(); }
    setTool(t) { this.tool = t; this.pending = null; this.svg.setAttribute('class', 'tool-' + t); this.render(); }
    setHighlight(states, edges) { this.hl = { states: states || new Map(), edges: edges || new Set() }; this.render(); }

    fit() {
      if (!this.a || !this.a.estados.length) { this.vb = { x: 0, y: 0, w: 900, h: 500 }; return this._applyVB(); }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const s of this.a.estados) {
        x0 = Math.min(x0, s.x); x1 = Math.max(x1, s.x); y0 = Math.min(y0, s.y); y1 = Math.max(y1, s.y);
      }
      const mx = 110, my = 100;
      this.vb = { x: x0 - mx, y: y0 - my, w: Math.max(260, x1 - x0 + 2 * mx), h: Math.max(220, y1 - y0 + 2 * my) };
      this._applyVB();
    }

    // geometria
    _size() { const r = this.svg.getBoundingClientRect(); return { W: Math.max(1, r.width), H: Math.max(1, r.height) }; }

    _applyVB() {
      const { W, H } = this._size();
      const v = this.vb;
      const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
      // mantém a proporção do elemento para que zoom/pan sejam previsíveis
      const aspect = W / H;
      let w = v.w, h = v.h;
      if (w / h < aspect) w = h * aspect; else h = w / aspect;
      v.x = cx - w / 2; v.y = cy - h / 2; v.w = w; v.h = h;
      this.svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + v.w + ' ' + v.h);
    }

    _pt(e) {
      const r = this.svg.getBoundingClientRect();
      return { x: this.vb.x + ((e.clientX - r.left) / r.width) * this.vb.w, y: this.vb.y + ((e.clientY - r.top) / r.height) * this.vb.h };
    }

    _nodeAt(target) { const g = target.closest && target.closest('.node'); return g ? g.getAttribute('data-n') : null; }
    _edgeAt(target) { const g = target.closest && target.closest('.edge'); return g ? { de: g.getAttribute('data-de'), para: g.getAttribute('data-para') } : null; }

    // interação
    _down(e) {
      if (e.button !== 0 || !this.a) return;
      const n = this._nodeAt(e.target);
      const ed = this._edgeAt(e.target);
      const p = this._pt(e);
      if (n) {
        if (this.tool === 'edge') {
          if (this.pending == null) { this.pending = n; this.render(); this._hint(); }
          else { const from = this.pending; this.pending = null; this.render(); this._hint(); this.cb.onEdgeEdit && this.cb.onEdgeEdit(from, n); }
          return;
        }
        const s = this.a.estados.find((x) => x.nome === n);
        // duplo clique (detectado aqui porque o desenho é refeito entre os cliques)
        const now = Date.now();
        if (this._last && this._last.n === n && now - this._last.t < 380 && !this._last.moved) {
          this._last = null;
          if (this.cb.onToggleFinal) this.cb.onToggleFinal(n);
          return;
        }
        this._last = { n, t: now, moved: false };
        this.sel = n;
        this.drag = { n, dx: p.x - s.x, dy: p.y - s.y, moved: false, sx: e.clientX, sy: e.clientY };
        this.render();
        this.cb.onSelect && this.cb.onSelect(n);
        e.preventDefault();
        return;
      }
      if (ed) { this.cb.onEdgeEdit && this.cb.onEdgeEdit(ed.de, ed.para); return; }
      // fundo
      if (this.tool === 'state') { this.cb.onAddState && this.cb.onAddState(p.x, p.y); return; }
      if (this.tool === 'edge') { this.pending = null; this.render(); this._hint(); return; }
      this.sel = null;
      this.render();
      this.cb.onSelect && this.cb.onSelect(null);
      this.pan = { sx: e.clientX, sy: e.clientY, vb: Object.assign({}, this.vb) };
      this.svg.classList.add('panning');
    }

    _move(e) {
      if (this.drag) {
        const d = this.drag;
        if (Math.abs(e.clientX - d.sx) + Math.abs(e.clientY - d.sy) > 3) d.moved = true;
        if (!d.moved) return;
        if (this._last) this._last.moved = true;
        const p = this._pt(e);
        const s = this.a.estados.find((x) => x.nome === d.n);
        s.x = Math.round(p.x - d.dx); s.y = Math.round(p.y - d.dy);
        this.render();
      } else if (this.pan) {
        const { W, H } = this._size();
        const p = this.pan;
        this.vb.x = p.vb.x - ((e.clientX - p.sx) / W) * p.vb.w;
        this.vb.y = p.vb.y - ((e.clientY - p.sy) / H) * p.vb.h;
        this._applyVB();
      }
    }

    _up() {
      if (this.drag && this.drag.moved && this.cb.onMoved) this.cb.onMoved();
      this.drag = null;
      if (this.pan) { this.pan = null; this.svg.classList.remove('panning'); }
    }

    _wheel(e) {
      if (!this.a) return;
      e.preventDefault();
      const f = e.deltaY < 0 ? 0.88 : 1 / 0.88;
      const p = this._pt(e);
      const v = this.vb;
      const w = Math.min(6000, Math.max(120, v.w * f));
      const k = w / v.w;
      v.x = p.x - (p.x - v.x) * k; v.y = p.y - (p.y - v.y) * k; v.w = w; v.h = v.h * k;
      this._applyVB();
    }

    _key(e) {
      if (e.key === 'Escape' && this.pending) { this.pending = null; this.render(); this._hint(); return; }
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.sel && this.cb.onDelete) {
        const tag = (document.activeElement && document.activeElement.tagName) || '';
        if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
        e.preventDefault();
        const n = this.sel;
        this.sel = null;
        this.cb.onDelete(n);
      }
    }

    _hint() {
      const el = document.getElementById('graph-hint');
      if (!el) return;
      const t = this.tool;
      el.textContent = t === 'state' ? 'Clique no fundo para criar um estado'
        : t === 'edge' ? (this.pending ? 'Agora clique no estado de destino (o mesmo estado cria um laço) - Esc cancela' : 'Clique no estado de ORIGEM')
        : 'Arraste os estados - clique numa seta para editar - duplo clique alterna final - roda = zoom';
    }

    // desenho
    render() {
      const a = this.a;
      if (!a) return;
      this._hint();
      const pos = new Map(a.estados.map((s) => [s.nome, s]));

      // agrupa transições por par (origem → destino)
      const pairs = new Map();
      for (const t of a.transicoes) for (const d of t.para) {
        if (!pos.has(t.de) || !pos.has(d)) continue;
        const k = t.de + '\u0001' + d;
        if (!pairs.has(k)) pairs.set(k, { de: t.de, para: d, syms: [] });
        pairs.get(k).syms.push(t.simbolo);
      }

      // direção "livre" de cada estado, para posicionar laços
      const pull = new Map(a.estados.map((s) => [s.nome, { x: 0, y: 0 }]));
      for (const p of pairs.values()) {
        if (p.de === p.para) continue;
        const A = pos.get(p.de), B = pos.get(p.para);
        const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
        pull.get(p.de).x += dx / L; pull.get(p.de).y += dy / L;
        pull.get(p.para).x -= dx / L; pull.get(p.para).y -= dy / L;
      }
      if (a.inicial && pull.has(a.inicial)) pull.get(a.inicial).x -= 1.2;

      let eh = '';
      for (const p of pairs.values()) {
        const A = pos.get(p.de), B = pos.get(p.para);
        const label = root.AF.compressSymbols(p.syms, a.alfabeto);
        const hot = this.hl.edges.has(p.de + '|' + p.para);
        const hasEps = p.syms.includes(root.AF.EPS);
        let d, lx, ly;
        if (p.de === p.para) {
          const v = pull.get(p.de);
          const th = Math.hypot(v.x, v.y) < 0.7 ? -Math.PI / 2 : Math.atan2(-v.y, -v.x);
          const ux = Math.cos(th), uy = Math.sin(th), tx = -uy, ty = ux;
          const sx = A.x + R * Math.cos(th - 0.62), sy = A.y + R * Math.sin(th - 0.62);
          const ex = A.x + (R + 2) * Math.cos(th + 0.62), ey = A.y + (R + 2) * Math.sin(th + 0.62);
          const c1x = A.x + ux * (R + 62) - tx * 34, c1y = A.y + uy * (R + 62) - ty * 34;
          const c2x = A.x + ux * (R + 62) + tx * 34, c2y = A.y + uy * (R + 62) + ty * 34;
          d = 'M' + sx + ',' + sy + ' C' + c1x + ',' + c1y + ' ' + c2x + ',' + c2y + ' ' + ex + ',' + ey;
          lx = A.x + ux * (R + 52); ly = A.y + uy * (R + 52);
        } else {
          const rev = pairs.has(p.para + '\u0001' + p.de);
          const bow = rev ? 34 : 0;
          const dx = B.x - A.x, dy = B.y - A.y, L = Math.hypot(dx, dy) || 1;
          const nx = -dy / L, ny = dx / L;
          const cx = (A.x + B.x) / 2 + nx * bow * 1.6, cy = (A.y + B.y) / 2 + ny * bow * 1.6;
          const u1 = unit(cx - A.x, cy - A.y), u2 = unit(cx - B.x, cy - B.y);
          const sx = A.x + u1.x * R, sy = A.y + u1.y * R;
          const ex = B.x + u2.x * (R + 2), ey = B.y + u2.y * (R + 2);
          d = 'M' + sx + ',' + sy + ' Q' + cx + ',' + cy + ' ' + ex + ',' + ey;
          const mx = 0.25 * sx + 0.5 * cx + 0.25 * ex, my = 0.25 * sy + 0.5 * cy + 0.25 * ey;
          const sgn = rev ? 1 : -1;
          lx = mx + nx * sgn * 13; ly = my + ny * sgn * 13;
          if (!rev && Math.abs(ny) < 0.2) { lx = mx; ly = my - 13; }
        }
        const w = Math.max(22, label.length * 7.6 + 12);
        eh += '<g class="edge' + (hot ? ' hot' : '') + '" data-de="' + esc(p.de) + '" data-para="' + esc(p.para) + '">' +
          '<path class="hit" d="' + d + '"/>' +
          '<path class="line" d="' + d + '" marker-end="url(#' + (hot ? 'arr-hot' : 'arr') + ')"/>' +
          '<g class="lbl" transform="translate(' + lx.toFixed(1) + ',' + ly.toFixed(1) + ')">' +
          '<rect x="' + (-w / 2) + '" y="-10" width="' + w + '" height="20" rx="6"/>' +
          '<text' + (hasEps && label === root.AF.EPS ? ' style="fill:var(--accent)"' : '') + '>' + esc(label) + '</text></g></g>';
      }
      this.gEdges.innerHTML = eh;

      let nh = '';
      for (const s of a.estados) {
        const st = this.hl.states.get(s.nome) || '';
        const fin = a.finais.includes(s.nome);
        const fs = s.nome.length > 7 ? 9 : s.nome.length > 4 ? 11 : 14;
        const cls = 'node' + (st ? ' ' + st : '') + (this.sel === s.nome ? ' sel' : '') + (this.pending === s.nome ? ' pending' : '');
        nh += '<g class="' + cls + '" data-n="' + esc(s.nome) + '" transform="translate(' + s.x + ',' + s.y + ')">' +
          '<circle class="halo" r="' + (R + 6) + '"/>' +
          '<circle class="body" r="' + R + '"/>' +
          (fin ? '<circle class="ring" r="' + (R - 5) + '"/>' : '') +
          '<text style="font-size:' + fs + 'px">' + esc(s.nome) + '</text>' +
          (a.inicial === s.nome ? '<path class="start-arrow" d="M' + (-R - 38) + ',0 L' + (-R - 3) + ',0" marker-end="url(#arr)"/>' : '') +
          '</g>';
      }
      this.gNodes.innerHTML = nh;
    }
  }

  function unit(x, y) { const L = Math.hypot(x, y) || 1; return { x: x / L, y: y / L }; }

  root.GraphView = GraphView;
})(typeof self !== 'undefined' ? self : this);
