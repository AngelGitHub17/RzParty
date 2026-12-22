/** Données échangées par le mini-jeu « Coupe juste ». */
export const BAGUETTE_ROUNDS = 5;
export const BAGUETTE_CUT_MS = 12000;
export const BAGUETTE_REVEAL_MS = 4200;

/** Parts demandées (comptées depuis la gauche). */
export const PARTS = [
  { label: "la moitié", value: 1 / 2 },
  { label: "un tiers", value: 1 / 3 },
  { label: "les deux tiers", value: 2 / 3 },
  { label: "un quart", value: 1 / 4 },
  { label: "les trois quarts", value: 3 / 4 },
  { label: "un cinquième", value: 1 / 5 },
  { label: "les quatre cinquièmes", value: 4 / 5 },
  { label: "10 %", value: 0.1 },
  { label: "40 %", value: 0.4 },
  { label: "60 %", value: 0.6 },
  { label: "85 %", value: 0.85 },
] as const;

export interface BaguetteState {
  round: number;
  phase: "cut" | "reveal" | "done";
  phaseEndsAt: number;
  /** Part demandée (indice dans PARTS). */
  part: number;
  /** Longueur de la baguette (0,7 à 1), pour qu'on ne puisse pas se repérer à l'écran. */
  length: number;
  /** Décalage de la baguette (-1 à 1, dans la place qui reste). */
  shift: number;
  /** Où le couteau est posé au départ. */
  knife: number;
  cut: string[];
  /** Coupes de chacun, à la révélation. */
  cuts: Record<string, number> | null;
  gains: Record<string, number>;
  scores: Record<string, number>;
}

export interface BaguetteInput {
  round: number;
  /** Position de la coupe, de 0 (à gauche) à 1. */
  at: number;
}

/** Points d'une coupe : 20 pile au bon endroit, 1 de moins par point de pourcentage d'écart. */
export function cutScore(at: number, target: number): number {
  return Math.max(0, 20 - Math.round(Math.abs(at - target) * 100));
}
