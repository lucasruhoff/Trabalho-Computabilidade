// Estruturas e edição do autômato (funções puras, sem DOM).

(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else Object.assign(root.AF = root.AF || {}, factory());
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const EPS = 'ε';
  const MAX_NODES = 5000;

  // estrutura e edição

  function emptyAutomaton() {
    return { nome: 'Novo autômato', descricao: '', alfabeto: [], estados: [], inicial: null, finais: [], transicoes: [] };
  }

  const clone = (a) => JSON.parse(JSON.stringify(a));
  const stateNames = (a) => a.estados.map((s) => s.nome);

  function nextName(a) {
    const used = new Set(stateNames(a));
    let i = 0;
    while (used.has('q' + i)) i++;
    return 'q' + i;
  }

  function checkStateName(a, nome, ignore) {
    if (!nome) return 'O nome do estado não pode ser vazio.';
    if (/[\s,;{}]/.test(nome)) return 'O nome do estado não pode ter espaços, vírgulas, ponto e vírgula ou chaves.';
    if (nome === EPS) return 'O nome "ε" é reservado.';
    if (a.estados.some((s) => s.nome === nome && nome !== ignore)) return 'Já existe um estado chamado "' + nome + '".';
    return null;
  }

  function addState(a, nome, x, y) {
    a.estados.push({ nome, x, y });
    if (a.inicial == null) a.inicial = nome;
  }

  function removeState(a, nome) {
    a.estados = a.estados.filter((s) => s.nome !== nome);
    a.finais = a.finais.filter((f) => f !== nome);
    a.transicoes.forEach((t) => { t.para = t.para.filter((p) => p !== nome); });
    a.transicoes = a.transicoes.filter((t) => t.de !== nome && t.para.length > 0);
    if (a.inicial === nome) a.inicial = a.estados.length ? a.estados[0].nome : null;
  }

  function renameState(a, antigo, novo) {
    const err = checkStateName(a, novo, antigo);
    if (err) return err;
    if (antigo === novo) return null;
    a.estados.forEach((s) => { if (s.nome === antigo) s.nome = novo; });
    if (a.inicial === antigo) a.inicial = novo;
    a.finais = a.finais.map((f) => (f === antigo ? novo : f));
    a.transicoes.forEach((t) => {
      if (t.de === antigo) t.de = novo;
      t.para = t.para.map((p) => (p === antigo ? novo : p));
    });
    return null;
  }

  function toggleFinal(a, nome, on) {
    const has = a.finais.includes(nome);
    const want = on === undefined ? !has : on;
    if (want && !has) a.finais.push(nome);
    if (!want && has) a.finais = a.finais.filter((f) => f !== nome);
  }

  function getDest(a, de, simbolo) {
    const t = a.transicoes.find((x) => x.de === de && x.simbolo === simbolo);
    return t ? t.para.slice() : [];
  }

  function setDest(a, de, simbolo, para) {
    const order = stateNames(a);
    const uniq = [...new Set(para)].sort((p, q) => order.indexOf(p) - order.indexOf(q));
    const i = a.transicoes.findIndex((x) => x.de === de && x.simbolo === simbolo);
    if (!uniq.length) { if (i >= 0) a.transicoes.splice(i, 1); return; }
    if (i >= 0) a.transicoes[i].para = uniq;
    else a.transicoes.push({ de, simbolo, para: uniq });
  }

  const getPairSymbols = (a, de, para) =>
    a.transicoes.filter((t) => t.de === de && t.para.includes(para)).map((t) => t.simbolo);

  function setPairSymbols(a, de, para, simbolos) {
    for (const t of a.transicoes.slice()) {
      if (t.de === de && t.para.includes(para) && !simbolos.includes(t.simbolo)) {
        setDest(a, de, t.simbolo, t.para.filter((p) => p !== para));
      }
    }
    for (const s of simbolos) {
      const d = getDest(a, de, s);
      if (!d.includes(para)) setDest(a, de, s, d.concat(para));
    }
  }

  const SYM_CLASS = (c) => (/[0-9]/.test(c) ? 'd' : /[a-z]/.test(c) ? 'l' : /[A-Z]/.test(c) ? 'u' : '');

  function parseAlphabet(texto) {
    const out = [];
    const tokens = String(texto).split(/[\s,;]+/).filter(Boolean);
    for (const tk of tokens) {
      const cs = Array.from(tk);
      if (cs.length === 3 && cs[1] === '-' && cs[0] !== '-' && cs[2] !== '-') {
        const lo = cs[0].codePointAt(0), hi = cs[2].codePointAt(0);
        if (lo > hi) return { error: 'Intervalo inválido: "' + tk + '".' };
        if (hi - lo > 300) return { error: 'Intervalo grande demais: "' + tk + '".' };
        for (let c = lo; c <= hi; c++) out.push(String.fromCodePoint(c));
      } else {
        out.push(...cs);
      }
    }
    const list = [...new Set(out)];
    if (list.includes(EPS)) return { error: 'O símbolo "ε" é reservado para transições vazias e não pode estar no alfabeto.' };
    return { list };
  }

  function setAlphabet(a, lista) {
    a.alfabeto = lista.slice();
    let removed = 0;
    for (const t of a.transicoes.slice()) {
      if (t.simbolo !== EPS && !lista.includes(t.simbolo)) { setDest(a, t.de, t.simbolo, []); removed++; }
    }
    return removed;
  }

  function compressSymbols(syms, alfabeto) {
    const idx = (s) => (s === EPS ? 1e9 : alfabeto.indexOf(s));
    const ord = [...new Set(syms)].sort((p, q) => idx(p) - idx(q));
    const parts = [];
    let i = 0;
    while (i < ord.length) {
      let j = i;
      const s = ord[i];
      if (s !== EPS && SYM_CLASS(s)) {
        while (j + 1 < ord.length && ord[j + 1] !== EPS && SYM_CLASS(ord[j + 1]) === SYM_CLASS(s) &&
               ord[j + 1].codePointAt(0) === ord[j].codePointAt(0) + 1) j++;
      }
      if (j - i >= 2) { parts.push(ord[i] + '-' + ord[j]); i = j + 1; }
      else { parts.push(ord[i]); i++; }
    }
    return parts.join(', ');
  }

  //validação e classificação

  function validate(a) {
    const erros = [];
    const nomes = stateNames(a);
    const setN = new Set();
    for (const n of nomes) {
      const e = /[\s,;{}]/.test(n) || !n ? 'Nome de estado inválido: "' + n + '".' : null;
      if (e) erros.push(e);
      if (setN.has(n)) erros.push('Estado duplicado: "' + n + '".');
      setN.add(n);
    }
    const setA = new Set();
    for (const s of a.alfabeto) {
      if (Array.from(s).length !== 1) erros.push('Símbolo do alfabeto deve ter 1 caractere: "' + s + '".');
      if (s === EPS) erros.push('"ε" não pode fazer parte do alfabeto.');
      if (/\s/.test(s)) erros.push('Símbolo do alfabeto não pode ser espaço.');
      if (setA.has(s)) erros.push('Símbolo repetido no alfabeto: "' + s + '".');
      setA.add(s);
    }
    if (a.inicial != null && !setN.has(a.inicial)) erros.push('O estado inicial "' + a.inicial + '" não existe.');
    for (const f of a.finais) if (!setN.has(f)) erros.push('O estado final "' + f + '" não existe.');
    for (const t of a.transicoes) {
      if (!setN.has(t.de)) erros.push('Transição parte de estado inexistente: "' + t.de + '".');
      if (t.simbolo !== EPS && !setA.has(t.simbolo)) erros.push('Transição usa símbolo fora do alfabeto: "' + t.simbolo + '".');
      for (const p of t.para) if (!setN.has(p)) erros.push('Transição leva a estado inexistente: "' + p + '".');
    }
    return erros;
  }

  function validateForRun(a) {
    const erros = validate(a);
    if (!a.estados.length) erros.push('Defina ao menos um estado.');
    else if (a.inicial == null) erros.push('Defina o estado inicial.');
    return erros;
  }

  function classify(a) {
    let eps = false, nd = false;
    for (const t of a.transicoes) {
      if (!t.para.length) continue;
      if (t.simbolo === EPS) eps = true;
      else if (t.para.length > 1) nd = true;
    }
    return eps ? 'AFND-ε' : nd ? 'AFND' : 'AFD';
  }

  // base de execução

  function buildDelta(a) {
    const m = new Map();
    for (const t of a.transicoes) {
      const k = t.de + '\u0000' + t.simbolo;
      const cur = m.get(k) || [];
      for (const d of t.para) if (!cur.includes(d)) cur.push(d);
      m.set(k, cur);
    }
    return (s, sym) => m.get(s + '\u0000' + sym) || [];
  }

  function epsClosure(a, estados) {
    const delta = buildDelta(a);
    const seen = new Set(estados);
    const stack = [...estados];
    while (stack.length) {
      const s = stack.pop();
      for (const t of delta(s, EPS)) if (!seen.has(t)) { seen.add(t); stack.push(t); }
    }
    return stateNames(a).filter((n) => seen.has(n));
  }

  function checkInput(a, texto) {
    const bad = [];
    for (const c of Array.from(texto)) if (!a.alfabeto.includes(c) && !bad.includes(c)) bad.push(c);
    return bad;
  }

  return {
    EPS, MAX_NODES,
    emptyAutomaton, clone, stateNames, nextName, checkStateName,
    addState, removeState, renameState, toggleFinal,
    getDest, setDest, getPairSymbols, setPairSymbols,
    parseAlphabet, setAlphabet, compressSymbols,
    validate, validateForRun, classify,
    buildDelta, epsClosure, checkInput,
  };
});