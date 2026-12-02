# Mapa do projeto

| Camada | Arquivos |
|---|---|---|
| **Núcleo ** | `js/automaton.js`, `js/execution.js` |
| Agregador | `js/engine.js` |
| Dados | `*.json`, `js/examples.js` |
| Salvar/abrir | `js/json.js` |
| Layout | `js/layout.js` |
| Interface | `js/app.js` |
| Desenho | `js/graph.js`, `js/tree.js` |

execution.js:
- `buildDelta(a)` — função de transição δ como `Map`
- `epsClosure(a, estados)` — fecho-ε por BFS
- `createRun(a, w)` — árvore de execução em largura (todos os caminhos)
- `acceptsBySubset(a, w)` — verificação independente (subconjuntos)

## Como rodar

```bash
node tests/engine.test.js       # 2000 casos de fuzz + exemplos
node tests/exportar-exemplos.js # regera /exemplos/*.json
