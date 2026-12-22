/** Données échangées par le mini-jeu « Partage du trésor ». */
export const TRESOR_VALUES = [12, 9, 7, 5, 3] as const;
export const TRESOR_ROUNDS = 5;
export const TRESOR_PICK_MS = 11000;
export const TRESOR_REVEAL_MS = 4200;

export interface TresorState {
  round: number;
  phase: "pick" | "reveal" | "done";
  phaseEndsAt: number;
  /** Pièces dans chaque coffre, de gauche à droite. */
  chests: number[];
  /** Qui a choisi (le coffre reste secret jusqu'à la révélation). */
  chosen: string[];
  /** Choix de chacun, à la révélation. */
  picks: Record<string, number> | null;
  gains: Record<string, number>;
  scores: Record<string, number>;
}

export interface TresorInput {
  round: number;
  pick: number;
}

/** Gain de chacun : le coffre partagé entre ceux qui l'ont choisi (arrondi en dessous). */
export function shareOut(chests: number[], picks: Record<string, number>): Record<string, number> {
  const count = chests.map((_, i) => Object.values(picks).filter((p) => p === i).length);
  return Object.fromEntries(Object.entries(picks).map(([id, p]) => [id, Math.floor(chests[p]! / count[p]!)]));
}
