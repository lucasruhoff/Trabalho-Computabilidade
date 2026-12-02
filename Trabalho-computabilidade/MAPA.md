# Mapa do projeto

| Camada | Arquivos | Precisa saber? |
|---|---|---|
| **Núcleo (matéria)** | `js/automaton.js`, `js/execution.js` | **SIM** |
| Agregador | `js/engine.js` | Ignore |
| Dados | `*.json`, `js/examples.js` | Ignore |
| Salvar/abrir | `js/json.js` | Ignore |
| Layout | `js/layout.js` | Ignore |
| Interface | `js/app.js` | Só por alto |
| Desenho | `js/graph.js`, `js/tree.js` | Ignore |

## O que a matéria cobra (está tudo em `execution.js`)

- `buildDelta(a)` — função de transição δ como `Map`
- `epsClosure(a, estados)` — fecho-ε por BFS
- `createRun(a, w)` — árvore de execução em largura (todos os caminhos)
- `acceptsBySubset(a, w)` — verificação independente (subconjuntos)

## Como rodar

```bash
node tests/engine.test.js       # 2000 casos de fuzz + exemplos
node tests/exportar-exemplos.js # regera /exemplos/*.json