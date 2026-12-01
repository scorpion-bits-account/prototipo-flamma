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

| Fase | Escopo | Status | Verificação |
|------|--------|--------|-------------|
| 1 | Estrutura do projeto (Vite, TS strict, Tailwind, ESLint, Vitest) e design system | ✅ | `tsc -b`, lint e build limpos |
| 2 | Motor de regras, modelo de dados e testes | ✅ | 55 testes unitários (Vitest) |
| 3 | Grafo dinâmico e simulação física | ✅ | Playwright: reorganização após cada acerto, sem sobreposição |
| 4 | Interface e experiência do jogador | ✅ | Playwright: partida completa do demo até o resultado |
| 5 | Editor visual de desafios | ✅ | Playwright: desafio novo criado, validado, testado e concluído |
| 6 | Modos de jogo, resultados e persistência | ✅ | avaliação com limite e sem dicas; retomada após recarregar |
| 7 | Responsividade, acessibilidade e polimento visual | ✅ | iPhone 13 sem rolagem horizontal; `reducedMotion` emulado |
| 8 | Testes finais e preparação para publicação | ✅ | `npm run lint/test/build`, `npm audit` sem vulnerabilidades, `vercel.json` |

### Decisões relevantes

- **Aceitação automática com prefixos**: se o texto digitado é o início de outra resposta aceita
  (ex.: "Prioridade" → "Prioridades"), a aceitação espera ~650 ms sem digitação para não "comer"
  as letras seguintes. Coberto por teste (`isPrefixOfLongerAnswer`).
- **Semente radial**: quando muitas palavras aparecem de uma vez (editor, resultados), as posições
  iniciais seguem uma árvore radial (BFS a partir da central) antes da simulação refinar.
- **Treinamento demo somente leitura**: editar cria uma cópia; o repositório recusa sobrescrevê-lo.
- **Penalidade só em submissão manual**: digitação nunca penaliza; palavras bloqueadas ou repetidas
  informam sem descontar pontos.
- **Câmera viva**: acompanha o crescimento da rede até o usuário mover/zoomar; "ajustar" reativa.

## 4. Critérios de aceitação

- [x] Iniciar e finalizar o treinamento demonstrativo.
- [x] Respostas corretas desbloqueiam novas palavras.
- [x] O grafo se reorganiza organicamente após cada descoberta.
- [x] Sem sobreposições persistentes de nós (colisão retangular).
- [x] Respostas aceitas sem acentos e sem diferença de maiúsculas.
- [x] Conexões transversais funcionam (testadas: Escuta ativa↔Empatia, Confiança↔Autonomia, ...).
- [x] O editor cria um desafio inteiramente novo.
- [x] O desafio criado é jogável imediatamente (botão Testar).
- [x] Progresso salvo localmente (retomada testada após recarregar a página).
- [x] Cronômetro, dicas e pontuação funcionam.
- [x] Layout funciona em desktop e mobile.
- [x] Sem erros ou avisos no console nos fluxos testados.
- [x] `npm run lint`, `npm run test` e `npm run build` executam com sucesso.

## 5. Próximos passos sugeridos

- Implementar os repositórios em Supabase (auth de instrutores, treinamentos, resultados).
- Validação de respostas no servidor para o modo avaliação.
- Modo Team Building (salas, equipes, ranking ao vivo) sobre o mesmo motor.
- Exibir logotipo do cliente (`ThemeConfig.logoUrl`).
