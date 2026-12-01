# Flamma Conecta

> Protótipo demonstrativo · Desenvolvido por **ScorpionBits** para a Flamma Treinamentos.

Plataforma de jogos educacionais personalizáveis em que o participante parte de uma
**palavra central** e descobre, palavra por palavra, uma **rede de conhecimentos**.
A cada acerto, a palavra se ilumina, novas conexões surgem e todo o grafo se reorganiza
organicamente por meio de uma simulação física (d3-force).

O instrutor cria seus próprios desafios em um editor visual — sem programação — e pode usá-los
para revisão de conteúdo ou como avaliação.

---

## Stack

| Camada | Tecnologia |
|---|---|
| UI | React 18 + TypeScript (strict) + Vite 7 |
| Estilo | Tailwind CSS 3, fontes Inter e JetBrains Mono (self-hosted via Fontsource) |
| Grafo | d3-force (simulação), d3-zoom (câmera), SVG |
| Animações de interface | Framer Motion |
| Ícones | Lucide React |
| Rotas | React Router 7 |
| Persistência | LocalStorage (camada de repositórios substituível) |
| Testes | Vitest |
| Publicação | Vercel (configurado em `vercel.json`) |

## Como executar

Pré-requisito: Node.js 20.19+ (ou 22.12+).

```bash
npm install
```

```bash
npm run dev
```

Acesse `http://localhost:5173`.

| Script | O que faz |
|---|---|
| `npm run dev` | servidor de desenvolvimento |
| `npm run build` | checagem de tipos + build de produção em `dist/` |
| `npm run preview` | serve o build de produção localmente |
| `npm run lint` | ESLint |
| `npm run test` | testes unitários (Vitest) |

## Telas

- **Página inicial** (`/`) — apresentação, prévia animada da rede se descobrindo sozinha,
  atalhos para experimentar, criar desafio e "Como funciona".
- **Treinamentos** (`/treinamentos`) — biblioteca: jogar, editar, duplicar, excluir e importar JSON.
- **Jogo** (`/jogar/:id`) — escolha do modo, grafo interativo, campo de resposta, dicas,
  painel lateral (palavras disponíveis, histórico, estatísticas), cronômetro e progresso.
- **Resultados** (`/resultado/:id`) — animação de conclusão, pontuação, tempo, descobertas,
  erros, dicas, grafo completo, exportação CSV e versão para impressão.
- **Editor** (`/editor/novo` ou `/editor/:id`) — criação visual de desafios com prévia ao vivo.

## Como criar um treinamento (sem programação)

1. Clique em **Criar meu próprio desafio** (ou *Treinamentos → Novo treinamento*).
2. Preencha **título** e **descrição**.
3. Renomeie a palavra central (primeira da lista, com a coroa) — ou escolha outra em *Palavra central*.
4. Adicione palavras:
   - **Uma a uma** no campo *Nova palavra* — ela já nasce conectada à palavra selecionada no grafo
     (ou à central);
   - **Inserção rápida**: cole várias, uma por linha. Formato opcional:
     `Palavra | alternativa 1, alternativa 2 | dica`.
5. Crie conexões:
   - **no grafo**: clique numa palavra e depois em outra (clicar de novo remove a conexão);
   - **na palavra**: expanda a linha e use *+ conectar a…*;
   - **na aba Conexões**: escolha as duas palavras e clique em `+`.
6. Expanda uma palavra para cadastrar **respostas alternativas** (sinônimos) e **dica**.
7. Em **Configurações**: empresa/cliente, cor de destaque, modo padrão, limite de tempo da
   avaliação, dicas na avaliação, aceitação automática e valores de pontuação.
8. Acompanhe o painel de **validação** (embaixo do grafo) e clique em **Testar** — o desafio é salvo
   e aberto imediatamente para jogar.

Use **Exportar/Importar** para levar o desafio para outro navegador ou computador (arquivo JSON).
O treinamento de demonstração é somente leitura: ao editá-lo, o editor cria uma cópia.

### Validações antes do teste

- palavra central definida e existente;
- identificadores únicos;
- nenhuma resposta (ou alternativa) que, após normalização, indique duas palavras diferentes;
- conexões apenas entre palavras existentes, sem duplicatas e sem ligar uma palavra a ela mesma;
- todas as palavras alcançáveis a partir da palavra central;
- aviso quando uma resposta é o início de outra (ex.: *Meta* / *Metas*).

## Como alterar o tema demonstrativo

O conteúdo fica isolado da interface em [`src/data/leadershipTraining.ts`](src/data/leadershipTraining.ts):

```ts
export const leadershipSpec: TrainingSpec = {
  id: 'demo-lideranca',
  title: 'Liderança de Alta Performance',
  description: '...',
  central: 'Liderança',
  words: [{ label: 'Comunicação', alternatives: ['Comunicar'], hint: '...' }, /* ... */],
  links: [['Liderança', 'Comunicação'], /* ... */],
};
```

Cada palavra é cadastrada **uma única vez** em `words`; as conexões são pares não direcionados em
`links` (inclusive conexões transversais). Para adicionar outro treinamento embutido, crie um arquivo
semelhante e registre-o em [`src/data/builtinTrainings.ts`](src/data/builtinTrainings.ts).
Alternativamente, monte o tema no editor e exporte o JSON.

## Regras do jogo

- A palavra central começa revelada; as vizinhas aparecem com 1ª e última letra, quantidade de letras
  e as conexões com palavras já descobertas.
- A resposta é aceita **automaticamente** ao ser digitada corretamente (sem Enter); Enter/botão também
  funcionam. Se a resposta for o início de outra mais longa, o jogo aguarda ~0,6 s para não
  interromper a digitação.
- A comparação ignora maiúsculas/minúsculas, acentos, espaços extras, hifens e pontuação.
- Só é possível descobrir palavras conectadas a uma palavra já revelada. Palavras válidas, porém
  bloqueadas, são informadas sem serem reveladas e sem penalidade.
- **Pontuação** (configurável por treinamento): +100 por palavra, −10 por tentativa incorreta
  confirmada, −25 por dica, +250 ao completar a rede. A central não pontua, a pontuação nunca fica
  negativa e digitar letras não penaliza.
- **Dicas**: a 1ª mostra o texto do instrutor (se houver); as seguintes revelam letras. Nunca
  revelam a palavra inteira.

### Modos

| | Revisão | Avaliação |
|---|---|---|
| Tentativas | ilimitadas | registradas |
| Dicas | sim | desativadas por padrão |
| Tempo | cronômetro informativo | limite configurável (padrão 10 min) |
| Fim | ao completar | ao completar ou esgotar o tempo |

> ⚠️ O modo avaliação deste protótipo é **demonstrativo**: as respostas ficam no navegador e não
> possuem proteção contra inspeção. Uma versão de produção deve validar respostas no servidor.

## Arquitetura

```
src/
  types/       contratos (Training, WordNode, WordConnection, GameSettings, GameState, GameResult, ThemeConfig)
  engine/      motor puro (sem React/D3): regras, validação, máscara, pontuação, fábrica de treinamentos
  data/        treinamento demonstrativo
  services/    persistência (interfaces de repositório + LocalStorage) e exportação CSV
  hooks/       ponte React ↔ motor (sessão de jogo, carregamento, preferências)
  components/
    graph/     ForceGraph (d3-force + SVG + zoom/arrasto), simulação, adaptadores
    game/      cabeçalho, barra de resposta, painel lateral, diálogos
    editor/    linhas de palavra, inserção rápida, configurações, validação
    layout/    marca, rodapé, tema por cliente
    ui/        diálogo, toasts
  pages/       Home, Biblioteca, Jogo, Resultado, Editor
  tests/       testes unitários
```

Detalhes em [`MASTER_PLAN.md`](MASTER_PLAN.md).

### O grafo dinâmico

- Forças: repulsão (`forceManyBody`), atração por conexões com distância proporcional ao tamanho dos
  rótulos (`forceLink`), centralização adaptada à proporção da tela (`forceX/forceY`, mais forte na
  palavra central), **colisão retangular** customizada (rótulos não se sobrepõem), amortecimento e
  resfriamento suaves.
- Os nós da simulação são **preservados** entre atualizações; palavras novas nascem junto do vizinho
  descoberto; a simulação é **reaquecida** e toda a rede se reorganiza até estabilizar.
- React cria os elementos; o tick da simulação atualiza apenas atributos SVG (sem re-render por quadro).
- Zoom/pan (roda, pinça, arrastar o fundo), arrastar palavras (mouse e toque), centralizar,
  ajustar à tela, seleção com destaque de vizinhança. A câmera acompanha o crescimento da rede até o
  usuário assumir o controle (o botão "ajustar" reativa o acompanhamento).
- Efeitos: pulsação, ondas e partículas no nó descoberto, brilho nas conexões recém-reveladas.
- `prefers-reduced-motion`: o layout é resolvido sem animação e os efeitos são desativados.

### Persistência e futura integração com Supabase

A UI e o motor dependem apenas das interfaces `TrainingRepository`, `ProgressRepository` e
`ResultRepository` ([`src/services/repositories.ts`](src/services/repositories.ts)), todas assíncronas.
Para usar Supabase, implemente essas interfaces e troque a composição no objeto `repositories`.

## Publicação no GitHub Pages

O workflow [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml) roda lint, testes
e build a cada push e publica a pasta `dist/` no GitHub Pages.

1. No GitHub: *Settings → Pages → Build and deployment → Source:* **GitHub Actions** (configuração única).
2. Faça um push (ou rode o workflow manualmente em *Actions → Publicar no GitHub Pages → Run workflow*).
3. O site fica em `https://<usuário>.github.io/<repositório>/`.

Como funciona:
- `VITE_BASE=/<repositório>/` no build faz o Vite e o roteador usarem a subpasta.
- O build gera `404.html` (cópia do `index.html`), então links diretos e recarregar a página em
  rotas como `/jogar/...` funcionam mesmo sem reescrita de rotas no servidor.

Para testar localmente o build do Pages:

```bash
VITE_BASE=/prototipo-flamma/ npm run build
```

## Publicação na Vercel

O projeto já contém [`vercel.json`](vercel.json) (build `npm run build`, saída `dist/`, rewrite de SPA).

1. Envie o repositório ao GitHub.
2. Na Vercel: *Add New → Project*, importe o repositório (framework detectado: Vite).
3. Clique em *Deploy*.

Ou pela CLI:

```bash
npx vercel
```

```bash
npx vercel --prod
```

Nenhuma variável de ambiente é necessária nesta versão.

## Funcionalidades implementadas

- Jogo completo com aceitação automática, sinônimos, bloqueio de palavras inacessíveis e conexões múltiplas/transversais.
- Grafo físico animado, com zoom, pan, arrasto, centralização, ajuste à tela e seleção.
- Modos revisão e avaliação (limite de tempo, registro de tentativas, dicas configuráveis).
- Pontuação configurável, dicas progressivas, cronômetro, progresso.
- Progresso salvo automaticamente e retomável; resultados armazenados localmente.
- Tela de resultados com CSV (separador `;`, compatível com Excel pt-BR) e impressão.
- Editor visual: criar, editar, duplicar, excluir, inserção rápida, conexões por clique, validação,
  teste imediato, exportar/importar JSON, cor de destaque e nome do cliente.
- Responsivo (desktop, tablet, celular, telão), navegação por teclado, foco visível, alternativa
  textual ao grafo, suporte a toque e `prefers-reduced-motion`.

## Limitações do protótipo

- Dados apenas no navegador (LocalStorage): limpar os dados do site apaga treinamentos e resultados.
- Sem autenticação, backend, multi-empresa ou controle de acesso.
- Modo avaliação sem proteção contra inspeção das respostas.
- Team Building (equipes, ranking, sessões ao vivo) apenas preparado na arquitetura — não implementado.
- Logotipo do cliente ainda não é exibido (campo previsto em `ThemeConfig`).
- Grafos muito grandes (100+ palavras) não foram otimizados.

## Evolução futura

- Supabase: autenticação de instrutores, armazenamento de treinamentos e registro de resultados.
- Validação de respostas no servidor para avaliações oficiais.
- Modo Team Building com salas, equipes, ranking em tempo real e telão do facilitador.
- Painel do instrutor com relatórios por turma.
- Personalização completa por cliente (logotipo, paleta, domínio).
- Biblioteca de modelos de treinamento e geração assistida de palavras/conexões.
