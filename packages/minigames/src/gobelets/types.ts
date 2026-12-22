/** Données échangées par le mini-jeu « Gobelets mélangés ». */
export interface GobeletsRound {
  cups: number;
  swaps: number;
  swapMs: number;
}
export const GOBELETS_ROUNDS: GobeletsRound[] = [
  { cups: 3, swaps: 5, swapMs: 680 },
  { cups: 3, swaps: 8, swapMs: 520 },
  { cups: 4, swaps: 8, swapMs: 470 },
  { cups: 5, swaps: 10, swapMs: 420 },
];
export const GOBELETS_SHOW_MS = 2400;
export const GOBELETS_ASK_MS = 6000;
export const GOBELETS_REVEAL_MS = 2300;
export const GOBELETS_POINTS = { good: 2, first: 1 };

export interface GobeletsState {
  round: number;
  phase: "show" | "shuffle" | "ask" | "reveal" | "done";
  phaseEndsAt: number;
  cups: number;
  /** Place de la balle au départ (0 = à gauche). */
  start: number;
  /** Échanges de places, dans l'ordre. */
  swaps: [number, number][];
  swapMs: number;
  /** Début du mélange (heure du serveur). */
  shuffleAt: number;
  /** Place de la balle, à la révélation. */
  answer: number | null;
  correct: string[];
  wrong: string[];
  scores: Record<string, number>;
}

export interface GobeletsInput {
  round: number;
  pick: number;
}

/** Place finale d'un gobelet parti de `from`. */
export function follow(from: number, swaps: [number, number][]): number {
  let at = from;
  for (const [a, b] of swaps) at = at === a ? b : at === b ? a : at;
  return at;
}

/**
 * Position des gobelets pendant le mélange. Pour chaque gobelet (nommé par sa place de départ) :
 * `x` en nombre de places, et `z` de -1 à 1 (devant ou derrière pendant un croisement).
 */
export function cupsAt(cups: number, swaps: [number, number][], swapMs: number, t: number): { x: number; z: number }[] {
  const place = Array.from({ length: cups }, (_, i) => i);
  const done = Math.max(0, Math.min(swaps.length, Math.floor(t / swapMs)));
  for (const [a, b] of swaps.slice(0, done)) for (let c = 0; c < cups; c++) place[c] = place[c] === a ? b : place[c] === b ? a : place[c]!;
  const current = swaps[done];
  const k = current && t > 0 ? (t % swapMs) / swapMs : 0;
  const ease = k * k * (3 - 2 * k);
  return place.map((p) => {
    if (!current || (p !== current[0] && p !== current[1])) return { x: p, z: 0 };
    const to = p === current[0] ? current[1] : current[0];
    return { x: p + (to - p) * ease, z: Math.sin(ease * Math.PI) * (p === current[0] ? 1 : -1) };
  });
}
