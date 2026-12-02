// app.js - Interface: liga o motor (engine.js) às telas (formulários, diagrama, árvore e painel de execução).
(function () {
  'use strict';
  const AF = window.AF;
  const EPS = AF.EPS;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  // estados da aplicação
  let A = AF.emptyAutomaton();   // autômato em edição
  let run = null;                // execução atual (AF.createRun) ou null
  let k = 0;                     // passo exibido
  let focusId = null;            // ramo em destaque
  let timer = null;              // auto-play
  let tab = 'list';

  // componentes
  const graph = new GraphView($('graph'), {
    onAddState(x, y) {
      const nome = AF.nextName(A);
      AF.addState(A, nome, Math.round(x), Math.round(y));
      graph.sel = nome;
      modelChanged();
    },
    onEdgeEdit(de, para) { openEdgeDialog(de, para); },
    onToggleFinal(n) { AF.toggleFinal(A, n); modelChanged(); },
    onDelete(n) { AF.removeState(A, n); modelChanged(); },
    onMoved() { /* só posição: não invalida a execução */ },
    onSelect() {},
  });
  const tree = new TreeView($('tree'), {
    onSelect(id) { focusId = id; renderSim(false); },
  });

  // utilitários UI
  let toastTimer = null;
  function toast(msg, err) {
    const t = $('toast');
    t.textContent = msg;
    t.className = 'toast' + (err ? ' err' : '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.add('hidden'), err ? 6000 : 3200);
  }

  function stopAuto() {
    if (timer) { clearTimeout(timer); timer = null; }
    $('btn-play').textContent = 'Auto';
  }

  // qualquer alteração no autômato invalida a execução em andamento
  function modelChanged() {
    stopAuto();
    run = null; k = 0; focusId = null;
    renderAll();
  }

  // painel esquerdo
  function renderDefinition(skip) {
    if (skip !== 'name') $('in-name').value = A.nome;
    if (skip !== 'alphabet') $('in-alphabet').value = AF.compressSymbols(A.alfabeto, A.alfabeto);
    $('badge-type').textContent = AF.classify(A);
    const d = $('desc');
    d.textContent = A.descricao || '';
    d.classList.toggle('hidden', !A.descricao);
  }

  function renderStates() {
    const box = $('states');
    box.innerHTML = '';
    A.estados.forEach((s) => {
      const row = document.createElement('div');
      row.className = 'state-row';
      row.innerHTML =
        '<input type="radio" name="initial" title="Definir como estado inicial" aria-label="Inicial: ' + esc(s.nome) + '"' + (A.inicial === s.nome ? ' checked' : '') + '>' +
        '<input type="text" value="' + esc(s.nome) + '" aria-label="Nome do estado" spellcheck="false">' +
        '<input type="checkbox" title="Estado final" aria-label="Final: ' + esc(s.nome) + '"' + (A.finais.includes(s.nome) ? ' checked' : '') + '>' +
        '<button class="x-btn" title="Remover estado" aria-label="Remover ' + esc(s.nome) + '">×</button>';
      const [rad, txt, chk, del] = row.children;
      rad.addEventListener('change', () => { A.inicial = s.nome; modelChanged(); });
      chk.addEventListener('change', () => { AF.toggleFinal(A, s.nome, chk.checked); modelChanged(); });
      del.addEventListener('click', () => { AF.removeState(A, s.nome); modelChanged(); });
      txt.addEventListener('change', () => {
        const err = AF.renameState(A, s.nome, txt.value.trim());
        if (err) { toast(err, true); renderStates(); return; }
        modelChanged();
      });
      box.appendChild(row);
    });
    $('states-empty').classList.toggle('hidden', A.estados.length > 0);
  }

  function renderTransitions() {
    const names = AF.stateNames(A);
    const syms = A.alfabeto.concat(EPS);
    // formulário
    const fromSel = $('t-from'), symSel = $('t-sym');
    const pf = fromSel.value, ps = symSel.value;
    fromSel.innerHTML = names.map((n) => '<option>' + esc(n) + '</option>').join('');
    symSel.innerHTML = syms.map((s) => '<option>' + esc(s) + '</option>').join('');
    if (names.includes(pf)) fromSel.value = pf;
    if (syms.includes(ps)) symSel.value = ps;
    prefillDest();

    // lista
    const ul = $('trans-list');
    ul.innerHTML = '';
    const order = (s) => (s === EPS ? 1e9 : A.alfabeto.indexOf(s));
    const sorted = A.transicoes.slice().sort((p, q) => names.indexOf(p.de) - names.indexOf(q.de) || order(p.simbolo) - order(q.simbolo));
    if (!sorted.length) ul.innerHTML = '<li class="hint" style="cursor:default">Nenhuma transição definida.</li>';
    sorted.forEach((t) => {
      const li = document.createElement('li');
      li.innerHTML = '<span class="t">δ(' + esc(t.de) + ', <span class="' + (t.simbolo === EPS ? 'eps' : '') + '">' + esc(t.simbolo) + '</span>) = {' + esc(t.para.join(', ')) + '}</span>' +
        '<button class="x-btn" title="Remover" aria-label="Remover transição">×</button>';
      li.addEventListener('click', (e) => {
        if (e.target.closest('.x-btn')) { AF.setDest(A, t.de, t.simbolo, []); modelChanged(); return; }
        fromSel.value = t.de; symSel.value = t.simbolo; $('t-to').value = t.para.join(', ');
        $('t-to').focus();
      });
      ul.appendChild(li);
    });

    // tabela
    const tb = $('trans-table');
    let h = '<thead><tr><th class="row">δ</th>' + syms.map((s) => '<th class="' + (s === EPS ? 'eps' : '') + '">' + esc(s) + '</th>').join('') + '</tr></thead><tbody>';
    for (const n of names) {
      h += '<tr><th class="row">' + (A.inicial === n ? '→' : '&nbsp;&nbsp;') + (A.finais.includes(n) ? '*' : '&nbsp;') + esc(n) + '</th>';
      for (const s of syms) {
        h += '<td><input type="text" data-de="' + esc(n) + '" data-s="' + esc(s) + '" value="' + esc(AF.getDest(A, n, s).join(', ')) + '" aria-label="δ(' + esc(n) + ', ' + esc(s) + ')" spellcheck="false"></td>';
      }
      h += '</tr>';
    }
    tb.innerHTML = h + '</tbody>';
    tb.querySelectorAll('input').forEach((inp) => inp.addEventListener('change', () => {
      const r = parseDest(inp.value);
      if (r.error) { toast(r.error, true); renderTransitions(); return; }
      AF.setDest(A, inp.dataset.de, inp.dataset.s, r.list);
      modelChanged();
    }));
  }

  function parseDest(text) {
    const toks = text.replace(/[{}]/g, ' ').split(/[\s,;]+/).filter(Boolean);
    const names = AF.stateNames(A);
    const bad = toks.filter((t) => !names.includes(t));
    if (bad.length) return { error: 'Estado(s) inexistente(s): ' + bad.join(', ') };
    return { list: toks };
  }

  function prefillDest() {
    const f = $('t-from').value, s = $('t-sym').value;
    $('t-to').value = f && s ? AF.getDest(A, f, s).join(', ') : '';
  }

  // diálogo de transições entre dois estados
  function openEdgeDialog(de, para) {
    const dlg = $('dlg-edge');
    const syms = A.alfabeto.concat(EPS);
    const cur = new Set(AF.getPairSymbols(A, de, para));
    $('dlg-title').textContent = 'Transições ' + de + ' → ' + para;
    const chips = $('dlg-chips');
    chips.innerHTML = '';
    if (!A.alfabeto.length) chips.innerHTML = '<span class="hint">O alfabeto está vazio - só é possível usar ε. Defina o alfabeto no painel da esquerda.</span>';
    syms.forEach((s) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip' + (s === EPS ? ' eps' : '');
      b.textContent = s;
      b.setAttribute('aria-pressed', cur.has(s) ? 'true' : 'false');
      b.addEventListener('click', () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') === 'true' ? 'false' : 'true'));
      chips.appendChild(b);
    });
    $('dlg-remove').style.display = cur.size ? '' : 'none';
    dlg.onclose = () => {
      const v = dlg.returnValue;
      if (v === 'ok') {
        const sel = [...chips.querySelectorAll('.chip[aria-pressed="true"]')].map((b) => b.textContent);
        AF.setPairSymbols(A, de, para, sel);
        modelChanged();
      } else if (v === 'remove') {
        AF.setPairSymbols(A, de, para, []);
        modelChanged();
      }
    };
    dlg.returnValue = '';
    dlg.showModal();
  }

  // execução
  const lastStep = () => (run ? run.steps.length - 1 : 0);

  function curNodes() { return run ? run.steps[k].map((id) => run.nodes[id]) : []; }

  function defaultFocus(cur) {
    const n = cur.find((x) => x.status === 'accept') || cur.find((x) => x.status === 'active') || cur[0];
    return n ? n.id : null;
  }

  function validateSentence() {
    const bad = AF.checkInput(A, $('sentence').value);
    const el = $('sentence-error');
    if (bad.length) {
      el.textContent = 'Símbolo(s) fora do alfabeto: ' + bad.map((c) => '"' + c + '"').join(', ');
      el.classList.remove('hidden');
    } else el.classList.add('hidden');
    return bad;
  }

  function start() {
    stopAuto();
    const erros = AF.validateForRun(A);
    if (erros.length) { toast(erros.join('\n'), true); return false; }
    const bad = validateSentence();
    if (bad.length) { toast('A sentença usa símbolos que não estão no alfabeto.', true); return false; }
    run = AF.createRun(A, $('sentence').value);
    k = 0;
    focusId = defaultFocus(curNodes());
    renderSim(true);
    return true;
  }

  function goto(newK) {
    const old = k;
    k = Math.max(0, Math.min(lastStep(), newK));
    if (k !== old && focusId != null) {
      if (k > old) {
        // acompanha um descendente do ramo em foco
        let found = null;
        for (const n of curNodes()) {
          for (let p = n.id; p != null; p = run.nodes[p].parent) if (p === focusId) { found = n.id; break; }
          if (found != null) break;
        }
        focusId = found;
      } else {
        while (focusId != null && run.nodes[focusId].born > k) focusId = run.nodes[focusId].parent;
      }
    }
    if (focusId == null) focusId = defaultFocus(curNodes());
    renderSim(true);
  }

  function step() { if (!run) { start(); return; } if (k < lastStep()) goto(k + 1); else stopAuto(); }
  function back() { if (run) goto(k - 1); }
  function all() { if (!run && !start()) return; stopAuto(); goto(lastStep()); }
  function reset() { stopAuto(); run = null; k = 0; focusId = null; renderSim(true); }

  function togglePlay() {
    if (timer) { stopAuto(); return; }
    if (!run && !start()) return;
    if (k >= lastStep()) goto(0);
    $('btn-play').textContent = 'Pausar';
    const ms = () => 1300 - Number($('speed').value) * 120;
    const tick = () => {
      if (k >= lastStep()) { stopAuto(); return; }
      goto(k + 1);
      if (k >= lastStep()) stopAuto(); else timer = setTimeout(tick, ms());
    };
    timer = setTimeout(tick, ms());
  }

  function pathHTML(id) {
    const nodes = AF.pathTo(run, id);
    let h = '<span>' + esc(nodes[0].state) + '</span>';
    for (let i = 1; i < nodes.length; i++) {
      h += '<span class="arrow"><b>' + esc(nodes[i].via) + '</b>→</span><span>' + esc(nodes[i].state) + '</span>';
    }
    return h;
  }

  const STATUS_TXT = {
    active: 'ativo', accept: 'aceita', reject: 'fim da entrada, não final',
    dead: 'sem transição', loop: 'ciclo ε (podado)',
  };

  function renderSim(scrollTree) {
    const sent = $('sentence').value;
    const has = !!run;
    const fin = has && k === lastStep();
    const cur = curNodes();

    // botões
    $('btn-back').disabled = !has || k === 0;
    $('btn-step').disabled = has && fin;
    $('btn-all').disabled = has && fin;
    $('btn-play').disabled = has && fin && !timer;
    $('btn-reset').disabled = !has;

    // destaques no diagrama
    const hs = new Map(), he = new Set();
    const rank = { accept: 3, active: 2, dead: 1 };
    for (const n of cur) {
      const c = n.status === 'accept' ? 'accept' : n.status === 'active' ? 'active' : 'dead';
      if ((rank[c] || 0) > (rank[hs.get(n.state)] || 0)) hs.set(n.state, c);
      if (n.parent != null) he.add(run.nodes[n.parent].state + '|' + n.state);
    }
    graph.setHighlight(hs, he);

    // resultado
    const res = $('result');
    if (has && fin) {
      const R = run.result;
      res.className = 'result ' + (R === 'ACEITA' ? 'ok' : R === 'REJEITADA' ? 'bad' : 'warn');
      res.innerHTML = (R === 'LIMITE' ? 'INDETERMINADO' : R) +
        '<small>' + (R === 'ACEITA' ? 'existe ao menos um caminho que termina em estado final com a entrada consumida'
          : R === 'REJEITADA' ? 'todos os caminhos foram explorados e nenhum aceita'
          : 'limite de ' + AF.MAX_NODES + ' ramos atingido - a árvore explodiu') + '</small>';
    } else { res.className = 'result hidden'; res.innerHTML = ''; }

    // fita
    renderTape(sent, cur);

    // fatos
    const alive = [...new Set(cur.filter((n) => n.status === 'active' || n.status === 'accept').map((n) => n.state))];
    const fnode = has && focusId != null ? run.nodes[focusId] : null;
    $('f-step').textContent = has ? k + ' / ' + lastStep() : '-';
    $('f-current').textContent = fnode ? fnode.state + (fnode.born !== k ? '  (ramo do passo ' + fnode.born + ')' : '') : '-';
    $('f-possible').textContent = has ? (alive.length ? '{ ' + alive.join(', ') + ' }' : '∅ (nenhum)') : '-';
    if (fnode) {
      const rd = run.input.slice(0, fnode.pos).join(''), rest = run.input.slice(fnode.pos).join('');
      $('f-input').textContent = 'lido "' + rd + '" - resta "' + rest + '"';
    } else $('f-input').textContent = has ? '-' : (sent ? '"' + sent + '"' : 'ε (vazia)');
    const ini = A.inicial;
    $('f-closure').textContent = ini && AF.stateNames(A).includes(ini) ? '{ ' + AF.epsClosure(A, [ini]).join(', ') + ' }' : '-';

    // nota do passo
    let note = '';
    if (has) {
      if (k === 0) note = 'Configuração inicial: estado ' + run.nodes[0].state + ', entrada ainda não consumida.';
      else {
        const sym = cur.filter((n) => n.via !== EPS).length, eps = cur.filter((n) => n.via === EPS).length;
        const ended = cur.filter((n) => n.status !== 'active' && n.status !== 'accept').length;
        note = 'Passo ' + k + ': ' + cur.length + ' nova(s) configuração(ões) - ' + sym + ' consumindo símbolo, ' + eps + ' por transição ε' +
          (ended ? '; ' + ended + ' ramo(s) encerrado(s) neste passo' : '') + '.';
      }
    }
    $('step-note').textContent = note;

    renderPaths(cur);

    // árvore
    if (has) {
      const acc = new Set();
      if (fin && run.result === 'ACEITA') {
        const a = cur.find((n) => n.status === 'accept');
        if (a) AF.pathTo(run, a.id).forEach((n) => acc.add(n.id));
      }
      tree.render(run, k, { focusId, acceptPath: acc, scroll: !!scrollTree });
    } else tree.clear();
  }

  function renderTape(sent, cur) {
    const tape = $('tape');
    const chars = run ? run.input : Array.from(sent);
    if (!chars.length) {
      tape.innerHTML = '<span class="empty">Sentença vazia (ε)</span>' + (run ? '' : '');
      if (run) {
        const pos = cur.length ? '▲' + cur.length : '';
        tape.innerHTML = '<div class="cell end cur"><span class="ch">⊣</span><span class="ptr">' + pos + '</span></div><span class="empty">&nbsp;sentença vazia (ε)</span>';
      }
      return;
    }
    const cnt = new Map();
    for (const n of cur) cnt.set(n.pos, (cnt.get(n.pos) || 0) + 1);
    const minPos = cur.length ? Math.min(...cur.map((n) => n.pos)) : 0;
    let h = '';
    chars.forEach((c, i) => {
      const cls = !run ? '' : cnt.has(i) ? ' cur' : i < minPos ? ' done' : '';
      h += '<div class="cell' + cls + '"><span class="ch">' + esc(c) + '</span><span class="ptr">' + (cnt.has(i) ? '▲' + (cnt.get(i) > 1 ? cnt.get(i) : '') : '') + '</span></div>';
    });
    const n = chars.length;
    h += '<div class="cell end' + (cnt.has(n) ? ' cur' : '') + '"><span class="ch">⊣</span><span class="ptr">' + (cnt.has(n) ? '▲' + (cnt.get(n) > 1 ? cnt.get(n) : '') : '') + '</span></div>';
    tape.innerHTML = h;
  }

  function renderPaths(cur) {
    const ol = $('paths');
    if (!run) { ol.innerHTML = ''; $('paths-empty').classList.remove('hidden'); $('paths-count').textContent = ''; return; }
    $('paths-empty').classList.add('hidden');
    // folhas da árvore visível: ramos do passo atual + ramos que já encerraram
    const leaves = [];
    for (const n of run.nodes) {
      if (n.born > k) break;
      if ((n.born === k) || (n.status !== 'active')) leaves.push(n);
    }
    const rank = { accept: 0, active: 1, loop: 3, reject: 2, dead: 2 };
    leaves.sort((p, q) => rank[p.status] - rank[q.status] || p.id - q.id);
    const alive = leaves.filter((n) => n.status === 'active' || n.status === 'accept').length;
    $('paths-count').textContent = alive + ' ativo(s) - ' + (leaves.length - alive) + ' encerrado(s)';
    const MAX = 150;
    ol.innerHTML = leaves.slice(0, MAX).map((n) =>
      '<li class="path ' + n.status + (n.id === focusId ? ' sel' : '') + '" data-id="' + n.id + '">' + pathHTML(n.id) +
      '<span class="st">' + STATUS_TXT[n.status] + '</span></li>').join('') +
      (leaves.length > MAX ? '<li class="hint">... e mais ' + (leaves.length - MAX) + ' caminhos (veja a árvore)</li>' : '');
  }

  $('paths').addEventListener('click', (e) => {
    const li = e.target.closest('.path');
    if (!li) return;
    focusId = Number(li.dataset.id);
    renderSim(false);
  });

  function renderSuggest() {
    const box = $('suggest');
    const s = A.sentencas;
    if (!s) { box.innerHTML = ''; return; }
    const chip = (w, no) => '<button class="chip-s' + (no ? ' no' : '') + '" data-w="' + esc(w) + '" title="' + (no ? 'deve ser rejeitada' : 'deve ser aceita') + '">' + (w === '' ? 'ε (vazia)' : esc(w)) + '</button>';
    box.innerHTML = s.aceitas.map((w) => chip(w, false)).join('') + s.rejeitadas.map((w) => chip(w, true)).join('');
  }
  $('suggest').addEventListener('click', (e) => {
    const b = e.target.closest('.chip-s');
    if (!b) return;
    $('sentence').value = b.dataset.w;
    validateSentence();
    reset();
  });

  // render geral
  function renderAll(skip) {
    renderDefinition(skip);
    renderStates();
    renderTransitions();
    renderSuggest();
    graph.a = A;
    graph.sel = graph.sel && A.estados.some((s) => s.nome === graph.sel) ? graph.sel : null;
    validateSentence();
    renderSim(false);
  }

  function loadAutomaton(a, opts) {
    stopAuto();
    AF.autoLayout(a);
    A = a;
    run = null; k = 0; focusId = null;
    graph.setAutomaton(A);
    renderAll();
    graph.fit();
    if (opts && opts.sentence != null) $('sentence').value = opts.sentence;
    validateSentence();
    renderSim(false);
  }

  // eventos
  $('in-name').addEventListener('change', (e) => { A.nome = e.target.value; });
  $('in-alphabet').addEventListener('change', (e) => {
    const r = AF.parseAlphabet(e.target.value);
    if (r.error) { toast(r.error, true); renderDefinition(); return; }
    const removed = AF.setAlphabet(A, r.list);
    if (removed) toast(removed + ' transição(ões) removida(s) por usar símbolos que saíram do alfabeto.');
    modelChanged();
  });
  $('btn-add-state').addEventListener('click', () => {
    const nome = AF.nextName(A);
    const n = A.estados.length;
    AF.addState(A, nome, 90 + (n % 5) * 130, 90 + Math.floor(n / 5) * 120);
    graph.sel = nome;
    modelChanged();
    graph.fit();
  });
  $('form-trans').addEventListener('submit', (e) => {
    e.preventDefault();
    const de = $('t-from').value, sim = $('t-sym').value;
    if (!de) { toast('Crie um estado antes de definir transições.', true); return; }
    const r = parseDest($('t-to').value);
    if (r.error) { toast(r.error, true); return; }
    AF.setDest(A, de, sim, r.list);
    modelChanged();
  });
  $('t-from').addEventListener('change', prefillDest);
  $('t-sym').addEventListener('change', prefillDest);
  document.querySelectorAll('.tab').forEach((b) => b.addEventListener('click', () => {
    tab = b.dataset.tab;
    document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === b));
    $('tab-list').classList.toggle('hidden', tab !== 'list');
    $('tab-table').classList.toggle('hidden', tab !== 'table');
  }));
  document.querySelectorAll('.tool').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.tool').forEach((x) => x.classList.toggle('active', x === b));
    graph.setTool(b.dataset.tool);
  }));
  $('btn-layout').addEventListener('click', () => { AF.autoLayout(A, true); graph.render(); graph.fit(); });
  $('btn-fit').addEventListener('click', () => graph.fit());

  $('sentence').addEventListener('input', () => { validateSentence(); if (run) reset(); else renderSim(false); });
  $('sentence').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); if (!run) start(); else step(); } });
  $('btn-start').addEventListener('click', start);
  $('btn-step').addEventListener('click', step);
  $('btn-back').addEventListener('click', back);
  $('btn-all').addEventListener('click', all);
  $('btn-play').addEventListener('click', togglePlay);
  $('btn-reset').addEventListener('click', reset);
  window.addEventListener('keydown', (e) => {
    if (/INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName) || $('dlg-edge').open) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); step(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
  });

  // arquivo: novo / abrir / salvar / exemplos
  $('btn-new').addEventListener('click', () => {
    if (A.estados.length && !confirm('Descartar o autômato atual e começar um novo?')) return;
    $('sentence').value = '';
    loadAutomaton(AF.emptyAutomaton());
    $('sel-examples').value = '';
  });

  $('btn-save').addEventListener('click', () => {
    const erros = AF.validate(A);
    if (erros.length) { toast('Corrija antes de salvar:\n' + erros.join('\n'), true); return; }
    const json = JSON.stringify(AF.toJSON(A), null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const slug = (A.nome || 'automato').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'automato';
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = slug + '.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    toast('Autômato salvo em ' + link.download);
  });

  $('btn-open').addEventListener('click', () => $('file-open').click());
  $('file-open').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        loadAutomaton(AF.fromJSON(String(reader.result)));
        $('sel-examples').value = '';
        toast('Autômato "' + A.nome + '" aberto.');
      } catch (err) { toast(err.message, true); }
    };
    reader.onerror = () => toast('Não foi possível ler o arquivo.', true);
    reader.readAsText(f);
    e.target.value = '';
  });
  // arrastar e soltar um .json na janela
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer && e.dataTransfer.files[0];
    if (!f) return;
    f.text().then((t) => { try { loadAutomaton(AF.fromJSON(t)); toast('Autômato “' + A.nome + '” aberto.'); } catch (err) { toast(err.message, true); } });
  });

  const sel = $('sel-examples');
  (window.EXEMPLOS || []).forEach((ex, i) => {
    const o = document.createElement('option');
    o.value = String(i);
    o.textContent = (i + 1) + '. ' + ex.nome;
    sel.appendChild(o);
  });
  sel.addEventListener('change', () => {
    if (sel.value === '') return;
    const ex = window.EXEMPLOS[Number(sel.value)];
    const a = AF.fromJSON(JSON.parse(JSON.stringify(ex)));
    loadAutomaton(a, { sentence: a.sentencas && a.sentencas.aceitas.length ? a.sentencas.aceitas[Math.min(2, a.sentencas.aceitas.length - 1)] : '' });
  });

  // início
  $('speed').addEventListener('input', () => {});
  loadAutomaton(AF.emptyAutomaton());
  // abre o exemplo 3 (AFND clássico) para a tela não começar vazia
  sel.value = '2';
  sel.dispatchEvent(new Event('change'));
})();
