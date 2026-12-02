// Testes automáticos do motor: node tests/engine.test.js
'use strict';
const assert = require('assert');
const AF = require('../js/engine.js');
const EXEMPLOS = require('../js/examples.js');

let ok = 0;
function t(nome, fn) {
  try { fn(); ok++; console.log('  ✓ ' + nome); }
  catch (e) { console.error('  ✗ ' + nome + '\n    ' + e.message); process.exitCode = 1; }
}

console.log('Exemplos (aceitas/rejeitadas + conferência por subconjuntos)');
for (const ex of EXEMPLOS) {
  const a = AF.fromJSON(ex);
  t(ex.nome, () => {
    for (const s of ex.sentencas.aceitas) {
      assert.strictEqual(AF.createRun(a, s).result, 'ACEITA', 'deveria aceitar "' + s + '"');
      assert.ok(AF.acceptsBySubset(a, s), 'subconjuntos deveria aceitar "' + s + '"');
    }
    for (const s of ex.sentencas.rejeitadas) {
      assert.strictEqual(AF.createRun(a, s).result, 'REJEITADA', 'deveria rejeitar "' + s + '"');
      assert.ok(!AF.acceptsBySubset(a, s), 'subconjuntos deveria rejeitar "' + s + '"');
    }
  });
}

console.log('Fecho-ε, classificação, JSON');
t('fecho-ε de a*b*c*', () => {
  const a = AF.fromJSON(EXEMPLOS[4]);
  assert.deepStrictEqual(AF.epsClosure(a, ['q0']), ['q0', 'q1', 'q2']);
});
t('classificação AFD / AFND / AFND-ε', () => {
  assert.strictEqual(AF.classify(AF.fromJSON(EXEMPLOS[2])), 'AFND');
  assert.strictEqual(AF.classify(AF.fromJSON(EXEMPLOS[3])), 'AFND-ε');
  const d = AF.fromJSON({ alfabeto: ['a'], estados: ['s'], inicial: 's', finais: ['s'], transicoes: [{ de: 's', simbolo: 'a', para: ['s'] }] });
  assert.strictEqual(AF.classify(d), 'AFD');
});
t('ida e volta em JSON preserva o autômato', () => {
  for (const ex of EXEMPLOS) {
    const a = AF.fromJSON(ex);
    const b = AF.fromJSON(JSON.stringify(AF.toJSON(a)));
    assert.deepStrictEqual(AF.toJSON(b), AF.toJSON(a));
  }
});
t('aceita "eps"/"" como ε e rejeita arquivo inválido', () => {
  const a = AF.fromJSON({ alfabeto: ['a'], estados: ['s', 'f'], inicial: 's', finais: ['f'], transicoes: [{ de: 's', simbolo: 'eps', para: 'f' }] });
  assert.strictEqual(a.transicoes[0].simbolo, 'ε');
  assert.throws(() => AF.fromJSON('{nao é json'));
  assert.throws(() => AF.fromJSON({ alfabeto: ['a'], estados: ['s'], inicial: 'zz', finais: [], transicoes: [] }));
  assert.throws(() => AF.fromJSON({ alfabeto: ['a'], estados: ['s'], inicial: 's', finais: [], transicoes: [{ de: 's', simbolo: 'x', para: ['s'] }] }));
});

console.log('Execução passo-a-passo');
t('ramos não determinísticos aparecem como filhos distintos', () => {
  const a = AF.fromJSON(EXEMPLOS[2]);
  const r = AF.createRun(a, '100');
  const filhosDaRaiz = r.nodes[0].children.map((id) => r.nodes[id].state).sort();
  assert.deepStrictEqual(filhosDaRaiz, ['q0', 'q1']);
});
t('entrada vazia aceita quando inicial é final (via ε)', () => {
  const a = AF.fromJSON(EXEMPLOS[4]);
  const r = AF.createRun(a, '');
  assert.strictEqual(r.result, 'ACEITA');
  assert.ok(r.steps.length >= 3); // q0 -ε→ q1 -ε→ q2
});
t('ciclo de transições ε termina (ramo marcado como loop)', () => {
  const a = AF.fromJSON({ alfabeto: ['a'], estados: ['x', 'y'], inicial: 'x', finais: [],
    transicoes: [{ de: 'x', simbolo: 'ε', para: ['y'] }, { de: 'y', simbolo: 'ε', para: ['x'] }] });
  const r = AF.createRun(a, 'a');
  assert.strictEqual(r.result, 'REJEITADA');
  assert.ok(r.nodes.some((n) => n.status === 'loop'));
});
t('limite de ramos devolve LIMITE em vez de travar', () => {
  const tr = [];
  ['s'].forEach((s) => tr.push({ de: s, simbolo: 'a', para: ['s', 't'] }, { de: 't', simbolo: 'a', para: ['s', 't'] }));
  const a = AF.fromJSON({ alfabeto: ['a'], estados: ['s', 't'], inicial: 's', finais: [], transicoes: tr });
  const r = AF.createRun(a, 'a'.repeat(40), 500);
  assert.strictEqual(r.result, 'LIMITE');
});
t('símbolos fora do alfabeto são detectados', () => {
  const a = AF.fromJSON(EXEMPLOS[2]);
  assert.deepStrictEqual(AF.checkInput(a, '10x2'), ['x', '2']);
});

console.log('Edição');
t('renomear estado atualiza inicial, finais e transições', () => {
  const a = AF.fromJSON(EXEMPLOS[3]);
  assert.strictEqual(AF.renameState(a, 'p0', 'par'), null);
  assert.ok(a.finais.includes('par'));
  assert.ok(a.transicoes.some((x) => x.para.includes('par')));
  assert.ok(AF.renameState(a, 'q0', 'par'), 'nome repetido deve dar erro');
});
t('remover estado limpa transições e reatribui inicial', () => {
  const a = AF.fromJSON(EXEMPLOS[3]);
  AF.removeState(a, 'q0');
  assert.strictEqual(a.inicial, 'p0');
  assert.ok(AF.validate(a).length === 0);
});
t('alfabeto: intervalos e remoção de transições órfãs', () => {
  assert.deepStrictEqual(AF.parseAlphabet('0-3, a').list, ['0', '1', '2', '3', 'a']);
  assert.deepStrictEqual(AF.parseAlphabet('+, -, .').list, ['+', '-', '.']);
  const a = AF.fromJSON(EXEMPLOS[2]);
  const rem = AF.setAlphabet(a, ['0']);
  assert.ok(rem > 0);
  assert.ok(AF.validate(a).length === 0);
  assert.strictEqual(AF.compressSymbols(['0', '1', '2', '3', 'a', 'ε'], ['0', '1', '2', '3', 'a']), '0-3, a, ε');
});

console.log('Fuzz: árvore de execução × construção de subconjuntos (autômatos aleatórios)');
t('2000 autômatos/sentenças aleatórios concordam', () => {
  let seed = 12345, cmp = 0;
  const rnd = (n) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed % n; };
  for (let it = 0; it < 2000; it++) {
    const ns = 1 + rnd(5), alf = ['a', 'b'].slice(0, 1 + rnd(2));
    const names = Array.from({ length: ns }, (_, i) => 'q' + i);
    const tr = [];
    for (const de of names) for (const s of alf.concat(['ε'])) {
      const para = names.filter(() => rnd(4) === 0);
      if (para.length) tr.push({ de, simbolo: s, para });
    }
    const a = AF.fromJSON({ alfabeto: alf, estados: names, inicial: 'q0', finais: names.filter(() => rnd(3) === 0), transicoes: tr });
    let w = '';
    for (let i = rnd(7); i > 0; i--) w += alf[rnd(alf.length)];
    const r = AF.createRun(a, w, 20000);
    if (r.result === 'LIMITE') continue; // autômato denso demais: árvore explode
    cmp++;
    assert.strictEqual(r.result === 'ACEITA', AF.acceptsBySubset(a, w), JSON.stringify(AF.toJSON(a)) + ' w=' + w);
  }
  assert.ok(cmp > 1500, 'poucos casos comparados: ' + cmp);
});

console.log('\n' + ok + ' testes OK' + (process.exitCode ? ' (HÁ FALHAS)' : ''));
