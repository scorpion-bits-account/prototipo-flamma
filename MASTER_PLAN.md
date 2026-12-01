# MASTER PLAN — Flamma Conecta (protótipo ScorpionBits)

> Protótipo comercial de validação para a Flamma Treinamentos: jogos de "rede de palavras"
> personalizáveis para revisão de conteúdo e avaliação em treinamentos corporativos.

## 1. Situação inicial

O repositório estava vazio (nenhum commit, nenhum arquivo). Não havia conteúdo a preservar.

## 2. Arquitetura

```
src/
  types/        Contratos de dados (Training, WordNode, WordConnection, GameSettings,
                GameState, GameResult, ThemeConfig, ...). Sem dependências.
  utils/        Funções puras: normalização de respostas, ids, formatação, CSV, cores.
  engine/       Motor do jogo — TypeScript puro, sem React e sem D3.
                graph.ts       índice do grafo (adjacência, índice de respostas)
                validation.ts  validação estrutural de treinamentos
                mask.ts        máscara de palavras ocultas (1ª/última letra, tamanho)
                scoring.ts     regras de pontuação (configuráveis por treinamento)
                game.ts        estado da partida: respostas, desbloqueio, dicas, tempo, fim
                result.ts      geração do GameResult
                trainingFactory.ts  criação/duplicação/importação de treinamentos
  data/         Treinamento demonstrativo (Liderança de Alta Performance) e padrões.
  services/     Persistência via interfaces de repositório (assíncronas). Implementação
                atual: LocalStorage. Futuro: Supabase sem alterar UI/motor.
  hooks/        Ponte React ↔ motor (useGameSession, useTrainings, useReducedMotion...).
  components/
    graph/      ForceGraph: simulação física d3-force + renderização SVG + zoom/arrasto.
    game/       Cabeçalho, barra de resposta, painel lateral, diálogos do jogo.
    editor/     Seções do editor de desafios.
    layout/     Marca, rodapé, shell das páginas.
    ui/         Botões, diálogos, toasts e primitivas visuais.
  pages/        Home, Biblioteca, Jogo, Resultado, Editor.
  tests/        Testes unitários (Vitest) do motor e utilitários.
```

### Separação de responsabilidades

| Responsabilidade        | Onde                                   |
|-------------------------|----------------------------------------|
| Regras do jogo          | `engine/game.ts`                       |
| Estado da partida       | `GameState` + `hooks/useGameSession.ts`|
| Validação de respostas  | `utils/normalize.ts` + `engine/graph.ts`|
| Pontuação               | `engine/scoring.ts`                    |
| Simulação física        | `components/graph/simulation.ts`       |
| Renderização do grafo   | `components/graph/ForceGraph.tsx`      |
| Persistência            | `services/*`                           |
| Editor                  | `pages/EditorPage.tsx` + `components/editor/*` |

### Modelo de dados

- A rede é uma lista de `WordNode` e uma lista de `WordConnection` **não direcionadas**.
- Cada palavra é cadastrada uma única vez; quantas conexões quiser.
- `Training.settings` guarda modo padrão, limite de tempo, dicas e pontuação.
- `Training.theme` (`ThemeConfig`) prepara a personalização por cliente (empresa, cor, logo).
- `GameMode = 'review' | 'evaluation'`; `TeamSessionConfig` documentado como extensão futura.

### Grafo dinâmico (prioridade máxima)

- `d3-force` com: repulsão (`forceManyBody`), atração por conexões (`forceLink` com distância
  adaptada à largura dos rótulos), centralização (`forceX/forceY`, mais forte na palavra
  central), colisão retangular customizada (sem sobreposição de rótulos), amortecimento
  (`velocityDecay`) e resfriamento suave (`alphaDecay`).
- Os objetos de simulação são preservados entre atualizações (posições/velocidades);
  novos nós nascem junto do vizinho já descoberto; a simulação é reaquecida (`alpha`).
- React cria os elementos SVG; o tick da simulação atualiza apenas atributos `transform`
  e coordenadas das linhas (sem re-render React por frame).
- Zoom/pan com `d3-zoom`, arrasto de nós por Pointer Events (mouse e toque), seleção de nós
  com destaque de vizinhança, centralizar e "ajustar à tela" animados, câmera que acompanha
  o crescimento da rede até o usuário assumir o controle.
- Efeitos: pulsação do nó, partículas de sucesso, brilho nas conexões recém-descobertas.
- `prefers-reduced-motion`: a simulação é resolvida sem animação e os efeitos são removidos.

## 3. Fases

| Fase | Escopo | Status |
|------|--------|--------|
| 1 | Estrutura do projeto (Vite, TS strict, Tailwind, ESLint, Vitest) e design system | ⏳ |
| 2 | Motor de regras, modelo de dados e testes | ⏳ |
| 3 | Grafo dinâmico e simulação física | ⏳ |
| 4 | Interface e experiência do jogador | ⏳ |
| 5 | Editor visual de desafios | ⏳ |
| 6 | Modos de jogo, resultados e persistência | ⏳ |
| 7 | Responsividade, acessibilidade e polimento visual | ⏳ |
| 8 | Testes finais e preparação para publicação | ⏳ |

## 4. Critérios de aceitação

- [ ] Iniciar e finalizar o treinamento demonstrativo.
- [ ] Respostas corretas desbloqueiam novas palavras.
- [ ] O grafo se reorganiza organicamente após cada descoberta.
- [ ] Sem sobreposições persistentes de nós.
- [ ] Respostas aceitas sem acentos e sem diferença de maiúsculas.
- [ ] Conexões transversais funcionam.
- [ ] O editor cria um desafio inteiramente novo.
- [ ] O desafio criado é jogável imediatamente.
- [ ] Progresso salvo localmente.
- [ ] Cronômetro, dicas e pontuação funcionam.
- [ ] Layout funciona em desktop e mobile.
- [ ] Sem erros relevantes no console.
- [ ] `npm run lint`, `npm run test` e `npm run build` executam com sucesso.
