export type GraphNodeKind = 'central' | 'discovered' | 'available';

/** Representação visual de uma palavra no grafo (independente do motor). */
export interface GraphNodeView {
  id: string;
  kind: GraphNodeKind;
  /** Texto exibido: rótulo completo ou máscara. */
  text: string;
  masked: boolean;
  /** Quantidade de letras (exibida em um selo para palavras ocultas). */
  letters?: number;
  ariaLabel: string;
}

export type GraphLinkKind = 'solid' | 'partial' | 'faint';

export interface GraphLinkView {
  id: string;
  source: string;
  target: string;
  kind: GraphLinkKind;
}

/** Disparo de efeito de descoberta. `key` reinicia a animação. */
export interface GraphBurst {
  nodeId: string;
  key: number;
}

export interface ForceGraphHandle {
  zoomIn(): void;
  zoomOut(): void;
  /** Centraliza na palavra central mantendo a escala. */
  center(): void;
  /** Enquadra toda a rede e reativa o acompanhamento automático da câmera. */
  fit(): void;
  /** Centraliza a câmera em uma palavra específica. */
  focusNode(id: string): void;
}
