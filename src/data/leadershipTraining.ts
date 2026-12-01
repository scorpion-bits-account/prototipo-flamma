/**
 * Treinamento demonstrativo — "Liderança de Alta Performance".
 *
 * Para trocar o tema da demonstração, edite este arquivo (ou crie outro com a mesma
 * estrutura e registre-o em `data/builtinTrainings.ts`). Cada palavra é cadastrada uma
 * única vez em `words`; as conexões são pares não direcionados em `links`.
 */
import { buildTrainingFromSpec, type TrainingSpec } from '../engine/trainingFactory';

export const leadershipSpec: TrainingSpec = {
  id: 'demo-lideranca',
  title: 'Liderança de Alta Performance',
  description:
    'Descubra como diferentes competências se conectam para construir uma liderança eficiente.',
  central: 'Liderança',
  words: [
    { label: 'Comunicação', alternatives: ['Comunicar'], hint: 'Base para alinhar expectativas e transmitir ideias à equipe.' },
    { label: 'Empatia', alternatives: ['Empático'], hint: 'Capacidade de se colocar no lugar do outro.' },
    { label: 'Delegação', alternatives: ['Delegar'], hint: 'Distribuir tarefas e responsabilidades com confiança.' },
    { label: 'Feedback', alternatives: ['Retorno'], hint: 'Retorno construtivo sobre o desempenho.' },
    { label: 'Estratégia', alternatives: ['Estratégico'], hint: 'Visão de longo prazo que orienta as decisões.' },
    { label: 'Clareza', hint: 'Mensagem fácil de entender, sem ruídos.' },
    { label: 'Escuta ativa', alternatives: ['Escutar', 'Ouvir'], hint: 'Ouvir com atenção total, sem interromper.' },
    { label: 'Assertividade', alternatives: ['Assertivo'], hint: 'Expressar-se com firmeza e respeito.' },
    { label: 'Confiança', alternatives: ['Confiar'], hint: 'Crença na integridade e na capacidade do outro.' },
    { label: 'Respeito', hint: 'Consideração pelas pessoas e suas diferenças.' },
    { label: 'Compreensão', alternatives: ['Compreender'], hint: 'Entender o contexto e os sentimentos do outro.' },
    { label: 'Autonomia', hint: 'Liberdade para decidir como executar o trabalho.' },
    { label: 'Responsabilidade', hint: 'Assumir compromissos e responder pelos resultados.' },
    { label: 'Prioridades', alternatives: ['Priorização', 'Prioridade', 'Priorizar'], hint: 'O que deve ser feito primeiro.' },
    { label: 'Desenvolvimento', hint: 'Crescimento profissional contínuo das pessoas.' },
    { label: 'Reconhecimento', alternatives: ['Reconhecer'], hint: 'Valorizar publicamente as conquistas.' },
    { label: 'Melhoria contínua', alternatives: ['Kaizen'], hint: 'Aperfeiçoar processos um pouco a cada dia.' },
    { label: 'Planejamento', alternatives: ['Planejar'], hint: 'Organizar ações e recursos antes de executar.' },
    { label: 'Objetivos', alternatives: ['Objetivo', 'Metas', 'Meta'], hint: 'Onde a equipe quer chegar.' },
    { label: 'Indicadores', alternatives: ['KPI', 'KPIs', 'Indicador', 'Métricas'], hint: 'Números que medem o desempenho.' },
  ],
  links: [
    ['Liderança', 'Comunicação'],
    ['Liderança', 'Empatia'],
    ['Liderança', 'Delegação'],
    ['Liderança', 'Feedback'],
    ['Liderança', 'Estratégia'],
    ['Comunicação', 'Clareza'],
    ['Comunicação', 'Escuta ativa'],
    ['Comunicação', 'Assertividade'],
    ['Empatia', 'Confiança'],
    ['Empatia', 'Respeito'],
    ['Empatia', 'Compreensão'],
    ['Delegação', 'Autonomia'],
    ['Delegação', 'Responsabilidade'],
    ['Delegação', 'Prioridades'],
    ['Feedback', 'Desenvolvimento'],
    ['Feedback', 'Reconhecimento'],
    ['Feedback', 'Melhoria contínua'],
    ['Estratégia', 'Planejamento'],
    ['Estratégia', 'Objetivos'],
    ['Estratégia', 'Indicadores'],
    // Conexões transversais
    ['Escuta ativa', 'Empatia'],
    ['Confiança', 'Autonomia'],
    ['Clareza', 'Feedback'],
    ['Objetivos', 'Prioridades'],
    ['Desenvolvimento', 'Reconhecimento'],
    ['Responsabilidade', 'Indicadores'],
  ],
};

export const leadershipTraining = buildTrainingFromSpec(leadershipSpec);
