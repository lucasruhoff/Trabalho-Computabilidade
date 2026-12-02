//json.js - Conversão entre o objeto autômato e o formato JSON salvo.
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./automaton.js'));
  else Object.assign(root.AF, factory(root.AF));
})(typeof self !== 'undefined' ? self : this, function (AF) {
  'use strict';
  const { EPS, stateNames, validate, classify } = AF;
  const EPS_ALIASES = new Set(['ε', 'eps', 'epsilon', 'ϵ', 'λ', 'lambda', '']);

  function fromJSON(entrada) {
    let d = entrada;
    if (typeof d === 'string') {
      try { d = JSON.parse(d); } catch (e) { throw new Error('Arquivo inválido: não é um JSON bem formado.'); }
    }
    if (!d || typeof d !== 'object' || Array.isArray(d)) throw new Error('Arquivo inválido: formato de autômato não reconhecido.');
    const num = (v) => (typeof v === 'number' && isFinite(v) ? v : undefined);
    const a = {
      nome: String(d.nome == null ? 'Autômato' : d.nome),
      descricao: d.descricao == null ? '' : String(d.descricao),
      alfabeto: (Array.isArray(d.alfabeto) ? d.alfabeto : []).map(String),
      estados: (Array.isArray(d.estados) ? d.estados : []).map((e) =>
        typeof e === 'string' ? { nome: e } : { nome: String(e && e.nome), x: num(e && e.x), y: num(e && e.y) }),
      inicial: d.inicial == null || d.inicial === '' ? null : String(d.inicial),
      finais: (Array.isArray(d.finais) ? d.finais : []).map(String),
      transicoes: [],
    };
    if (d.sentencas && typeof d.sentencas === 'object') {
      a.sentencas = {
        aceitas: (Array.isArray(d.sentencas.aceitas) ? d.sentencas.aceitas : []).map(String),
        rejeitadas: (Array.isArray(d.sentencas.rejeitadas) ? d.sentencas.rejeitadas : []).map(String),
      };
    }
    for (const t of Array.isArray(d.transicoes) ? d.transicoes : []) {
      if (!t || typeof t !== 'object') throw new Error('Arquivo inválido: transição mal formada.');
      let sim = String(t.simbolo);
      if (EPS_ALIASES.has(sim.toLowerCase())) sim = EPS;
      const destinos = [].concat(t.para == null ? [] : t.para).map(String);
      const de = String(t.de);
      const prev = a.transicoes.find((x) => x.de === de && x.simbolo === sim);
      if (prev) destinos.forEach((p) => { if (!prev.para.includes(p)) prev.para.push(p); });
      else a.transicoes.push({ de, simbolo: sim, para: [...new Set(destinos)] });
    }
    const erros = validate(a);
    if (erros.length) throw new Error('Autômato inválido:\n• ' + erros.join('\n• '));
    return a;
  }

  function toJSON(a) {
    const order = stateNames(a);
    const symOrder = (s) => (s === EPS ? 1e9 : a.alfabeto.indexOf(s));
    const trans = a.transicoes
      .filter((t) => t.para.length)
      .map((t) => ({ de: t.de, simbolo: t.simbolo, para: t.para.slice() }))
      .sort((p, q) => order.indexOf(p.de) - order.indexOf(q.de) || symOrder(p.simbolo) - symOrder(q.simbolo));
    const out = {
      versao: 1,
      tipo: classify(a),
      nome: a.nome,
      descricao: a.descricao || '',
      alfabeto: a.alfabeto.slice(),
      estados: a.estados.map((s) => ({ nome: s.nome, x: Math.round(s.x || 0), y: Math.round(s.y || 0) })),
      inicial: a.inicial,
      finais: a.finais.slice(),
      transicoes: trans,
    };
    if (a.sentencas) out.sentencas = a.sentencas;
    return out;
  }

  return { fromJSON, toJSON };
});