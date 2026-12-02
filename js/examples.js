// examples.js - Autômatos de exemplo (mesmo formato dos arquivos .json salvos).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EXEMPLOS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const E = 'ε';

  // Acrescenta transições de→para para cada símbolo
  function T(lista, de, simbolos, para) {
    for (const s of simbolos) {
      const t = lista.find((x) => x.de === de && x.simbolo === s);
      if (t) { for (const p of [].concat(para)) if (!t.para.includes(p)) t.para.push(p); }
      else lista.push({ de, simbolo: s, para: [].concat(para) });
    }
  }
  const est = (nome, x, y) => ({ nome, x, y });

  // 1) Números reais com sinal e notação científica que são opcionais
  function numerosReais() {
    const D = '0123456789'.split('');
    const tr = [];
    T(tr, 'q0', ['+', '-'], 'q1'); T(tr, 'q0', [E], 'q1');           // sinal opcional
    T(tr, 'q1', D, 'q2'); T(tr, 'q1', ['.'], 'q4');
    T(tr, 'q2', D, 'q2'); T(tr, 'q2', ['.'], 'q3'); T(tr, 'q2', ['e', 'E'], 'q6');
    T(tr, 'q3', D, 'q5'); T(tr, 'q3', ['e', 'E'], 'q6');
    T(tr, 'q4', D, 'q5');
    T(tr, 'q5', D, 'q5'); T(tr, 'q5', ['e', 'E'], 'q6');
    T(tr, 'q6', ['+', '-'], 'q7'); T(tr, 'q6', [E], 'q7');           // sinal do expoente opcional
    T(tr, 'q7', D, 'q8'); T(tr, 'q8', D, 'q8');
    return {
      nome: 'Números reais (sinal e notação científica opcionais)',
      descricao: 'AFND-ε. Reconhece [+|-]? (dígitos+ [. dígitos*] | . dígitos+) ([eE] [+|-]? dígitos+)?  ' +
        'q0: início - q1: após sinal - q2: parte inteira - q3: ponto após inteiro - q4: ponto inicial - ' +
        'q5: parte fracionária - q6: após e/E - q7: após sinal do expoente - q8: dígitos do expoente.',
      alfabeto: D.concat(['+', '-', '.', 'e', 'E']),
      estados: [est('q0', 70, 170), est('q1', 210, 170), est('q2', 360, 70), est('q4', 360, 270),
        est('q3', 520, 70), est('q5', 520, 270), est('q6', 690, 170), est('q7', 830, 170), est('q8', 970, 170)],
      inicial: 'q0',
      finais: ['q2', 'q3', 'q5', 'q8'],
      transicoes: tr,
      sentencas: {
        aceitas: ['0', '42', '-17', '+3.14', '.5', '5.', '-0.5e10', '6.02E+23', '1e-9'],
        rejeitadas: ['', '.', '+', '1e', '1.2.3', 'e5', '--1', '1e+'],
      },
    };
  }

  // 2) Palavras-chave de uma linguagem de programação
  function palavrasChave() {
    const kws = ['if', 'else', 'while', 'for', 'int', 'return', 'void'];
    const alfabeto = [...new Set(kws.join('').split(''))];
    const estados = [est('q0', 60, 60 + ((kws.length - 1) * 70) / 2)];
    const tr = [];
    const finais = [];
    kws.forEach((kw, r) => {
      const y = 60 + r * 70;
      for (let j = 0; j <= kw.length; j++) estados.push(est(kw + '_' + j, 190 + j * 90, y));
      T(tr, 'q0', [E], kw + '_0');
      for (let j = 0; j < kw.length; j++) T(tr, kw + '_' + j, [kw[j]], kw + '_' + (j + 1));
      finais.push(kw + '_' + kw.length);
    });
    return {
      nome: 'Palavras-chave (if, else, while, for, int, return, void)',
      descricao: 'AFND-ε. O estado inicial se ramifica por transições ε em uma cadeia para cada palavra-chave; ' +
        'só o ramo que casa com a sentença chega ao estado final (nome_n).',
      alfabeto,
      estados,
      inicial: 'q0',
      finais,
      transicoes: tr,
      sentencas: {
        aceitas: ['if', 'else', 'while', 'for', 'int', 'return', 'void'],
        rejeitadas: ['', 'iff', 'el', 'whilee', 'ret', 'fo', 'in'],
      },
    };
  }

  // 3) AFND clássico: 3º símbolo a partir do fim é 1
  function terceiroDoFim() {
    const tr = [];
    T(tr, 'q0', ['0', '1'], 'q0'); T(tr, 'q0', ['1'], 'q1');   // escolha não determinística em q0 com '1'
    T(tr, 'q1', ['0', '1'], 'q2'); T(tr, 'q2', ['0', '1'], 'q3');
    return {
      nome: 'Terceiro símbolo a partir do fim é 1',
      descricao: 'AFND (sem ε). Em q0, ler "1" tem duas escolhas: continuar em q0 ou "apostar" que este é o ' +
        'terceiro símbolo do fim (q1). Só a aposta certa chega a q3 com a entrada esgotada.',
      alfabeto: ['0', '1'],
      estados: [est('q0', 90, 130), est('q1', 250, 130), est('q2', 410, 130), est('q3', 570, 130)],
      inicial: 'q0',
      finais: ['q3'],
      transicoes: tr,
      sentencas: {
        aceitas: ['100', '0100', '0111', '110101', '1111'],
        rejeitadas: ['', '1', '000', '011', '1011', '1000'],
      },
    };
  }

  // 4) AFND-ε: união de duas linguagens
  function uniao() {
    const tr = [];
    T(tr, 'q0', [E], ['p0', 'r0']);
    T(tr, 'p0', ['a'], 'p1'); T(tr, 'p1', ['a'], 'p0'); T(tr, 'p0', ['b'], 'p0'); T(tr, 'p1', ['b'], 'p1');
    T(tr, 'r0', ['a', 'b'], 'r0'); T(tr, 'r0', ['b'], 'r1');
    return {
      nome: 'Nº par de a’s OU termina em b',
      descricao: 'AFND-ε. União de dois autômatos: o ramo p conta a’s (par), o ramo r adivinha o último símbolo b. ' +
        'O estado inicial escolhe um dos dois por transições ε.',
      alfabeto: ['a', 'b'],
      estados: [est('q0', 70, 150), est('p0', 250, 70), est('p1', 430, 70), est('r0', 250, 240), est('r1', 430, 240)],
      inicial: 'q0',
      finais: ['p0', 'r1'],
      transicoes: tr,
      sentencas: {
        aceitas: ['', 'aa', 'ab', 'aab', 'bb', 'abaab', 'aba'],
        rejeitadas: ['a', 'aaa', 'abaa', 'ba'],
      },
    };
  }

  // 5) AFND-ε: a* b* c* (cadeia de transições ε)
  function abc() {
    const tr = [];
    T(tr, 'q0', ['a'], 'q0'); T(tr, 'q0', [E], 'q1');
    T(tr, 'q1', ['b'], 'q1'); T(tr, 'q1', [E], 'q2');
    T(tr, 'q2', ['c'], 'q2');
    return {
      nome: 'a* b* c* (cadeia de transições ε)',
      descricao: 'AFND-ε. Cada bloco (a’s, b’s, c’s) pode ser vazio graças às transições ε q0→q1→q2; ' +
        'o fecho-ε de q0 é {q0, q1, q2}.',
      alfabeto: ['a', 'b', 'c'],
      estados: [est('q0', 90, 120), est('q1', 270, 120), est('q2', 450, 120)],
      inicial: 'q0',
      finais: ['q2'],
      transicoes: tr,
      sentencas: {
        aceitas: ['', 'aabbcc', 'ac', 'bbb', 'c', 'abc'],
        rejeitadas: ['ba', 'cb', 'abca', 'ccab'],
      },
    };
  }

  return [numerosReais(), palavrasChave(), terceiroDoFim(), uniao(), abc()];
});
