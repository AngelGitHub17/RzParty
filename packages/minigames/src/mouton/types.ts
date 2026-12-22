/** Données échangées par le mini-jeu « Drôle de mouton ». */
export interface MoutonRound {
  cols: number;
  rows: number;
}
export const MOUTON_ROUNDS: MoutonRound[] = [
  { cols: 3, rows: 3 },
  { cols: 4, rows: 3 },
  { cols: 4, rows: 4 },
  { cols: 4, rows: 5 },
  { cols: 5, rows: 5 },
  { cols: 5, rows: 5 },
  { cols: 5, rows: 6 },
];
export const MOUTON_ASK_MS = 14000;
export const MOUTON_REVEAL_MS = 2200;
export const MOUTON_BLOCK_MS = 1500;
export const MOUTON_POINTS = [3, 2, 1] as const;

/** Ce qui rend le mouton différent : toujours une forme, jamais seulement une couleur. */
export const ODDITIES = ["chapeau", "dodo", "cornes", "retourne", "fleur", "surpris", "moustache", "clin"] as const;
export type Oddity = (typeof ODDITIES)[number];

export interface MoutonState {
  round: number;
  phase: "ask" | "reveal" | "done";
  phaseEndsAt: number;
  cols: number;
  rows: number;
  oddity: Oddity;
  /** Place du mouton différent. */
  odd: number;
  correct: string[];
  /** Joueurs bloqués après une erreur (jusqu'à cette heure). */
  blocked: Record<string, number>;
  scores: Record<string, number>;
}

export interface MoutonInput {
  round: number;
  pick: number;
}
