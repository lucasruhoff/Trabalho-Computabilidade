// Gera os arquivos .json da pasta /exemplos a partir de js/examples.js: node tests/exportar-exemplos.js 
'use strict';
const fs = require('fs');
const path = require('path');
const AF = require('../js/engine.js');
const EXEMPLOS = require('../js/examples.js');

const dir = path.join(__dirname, '..', 'exemplos');
fs.mkdirSync(dir, { recursive: true });
const nomes = ['1-numeros-reais', '2-palavras-chave', '3-terceiro-simbolo-do-fim', '4-par-de-as-ou-termina-em-b', '5-a-b-c-estrela'];
EXEMPLOS.forEach((ex, i) => {
  const a = AF.fromJSON(ex);
  AF.autoLayout(a);
  fs.writeFileSync(path.join(dir, nomes[i] + '.json'), JSON.stringify(AF.toJSON(a), null, 2) + '\n');
  console.log('gerado exemplos/' + nomes[i] + '.json');
});