/** Soirée RzParty : plusieurs modes à la suite, avec un classement général. */
import type { GameModeId, GameSnapshot, PublicPlayer } from "./types.ts";
import type { SettingsPatch } from "./settings.ts";
import { MODE_GUIDE, MODE_ORDER, modeNeeds } from "./modeGuide.ts";

export const SOIREE_SIZES = [3, 4, 5, 6] as const;
/** Points selon la place à une étape (doublés à la dernière). */
export const SOIREE_POINTS = [10, 7, 5, 4, 3, 2, 1, 1] as const;

/** Modes où chacun a sa place : pas ceux où toute l'équipe gagne ou perd ensemble. */
export const SOIREE_MODES: GameModeId[] = MODE_ORDER.filter((id) => !MODE_GUIDE[id].coop && id !== "solo" && id !== "amitie");

/** Réglages courts de chaque mode, pour que la soirée tienne en une soirée. */
export const SOIREE_QUICK: Partial<Record<GameModeId, SettingsPatch>> = {
  plateau: { board: { size: "court" } },
  kermesse: { kermesse: { rounds: 8 } },
  voyage: { voyage: { rounds: 6 } },
  roue: { wheel: { rounds: 5 } },
  survie: { survival: { rule: "score", targetScore: 10 } },
  libre: { libre: { rounds: 5 } },
  bataille: { bataille: { pulls: 3 } },
  trios: { trios: { rounds: 4 } },
  paires: { paires: { tours: 6 } },
  dessin: { dessin: { tours: 1 } },
  baratin: { baratin: { rounds: 5 } },
  quiz: { quiz: { rounds: 5 } },
  mots: { mots: { bombs: 3 } },
  tictac: { tictac: { bombs: 3 } },
  intrus: { intrus: { rounds: 3 } },
  cris: { cris: { points: 3 } },
  cache: { cache: { tours: 1 } },
};

export interface SoireeState {
  modes: GameModeId[];
  /** Étape en cours (0 = la première). */
  step: number;
  quick: boolean;
  points: Record<string, number>;
  /** Points de l'étape qui vient de finir (vide pendant qu'on joue). */
  gains: Record<string, number>;
  /** L'étape en cours est comptée. */
  scored: boolean;
  /** Toutes les étapes sont jouées : le classement général est définitif. */
  done: boolean;
}

/** Programme demandé par le chef : vérifié, ou null. */
export function cleanProgram(raw: unknown): GameModeId[] | null {
  if (!Array.isArray(raw) || !(SOIREE_SIZES as readonly number[]).includes(raw.length)) return null;
  return raw.every((id) => (SOIREE_MODES as unknown[]).includes(id)) && new Set(raw).size === raw.length ? (raw as GameModeId[]) : null;
}

/** Modes jouables en soirée par ces joueurs. */
export function soireeChoices(available: GameModeId[], players: Pick<PublicPlayer, "isBot">[]): GameModeId[] {
  return SOIREE_MODES.filter((id) => available.includes(id) && !modeNeeds(id, players));
}

/** Compose un programme varié : on alterne les familles, sans parties longues tant que c'est possible. */
export function composeSoiree(random: () => number, size: number, choices: GameModeId[], keep: GameModeId[] = []): GameModeId[] {
  const out = keep.slice(0, size);
  while (out.length < size) {
    const free = choices.filter((id) => !out.includes(id));
    if (!free.length) break;
    const count = (id: GameModeId) => out.filter((o) => MODE_GUIDE[o].family === MODE_GUIDE[id].family).length;
    const cost = (id: GameModeId) => count(id) * 2 + (MODE_GUIDE[id].length === "long" ? 3 : 0) + random() * 1.5;
    out.push(free.map((id) => ({ id, c: cost(id) })).sort((a, b) => a.c - b.c)[0]!.id);
  }
  return out;
}

/** Classement final d'une partie : groupes d'identifiants, du premier au dernier (un groupe = égalité). */
export function finalRanking(game: Pick<GameSnapshot, "mode" | "winners" | "standings" | "board">, survivalRule: "vies" | "score"): string[][] {
  const lowest = game.mode === "mots" || game.mode === "tictac";
  /** Plus grand = mieux ; on compare d'abord la première valeur, puis la deuxième. */
  const key = (s: GameSnapshot["standings"][number]): [number, number] =>
    game.mode === "plateau" && game.board ? [-(game.board.remaining[s.playerId] ?? 0), s.score]
    : game.mode === "survie" && survivalRule === "vies" ? [s.lives, s.score]
    : [lowest ? -s.score : s.score, 0];
  const others = game.standings.filter((s) => !game.winners.includes(s.playerId)).map((s) => ({ id: s.playerId, k: key(s) }));
  others.sort((a, b) => b.k[0] - a.k[0] || b.k[1] - a.k[1]);
  const groups: string[][] = game.winners.length ? [[...game.winners]] : [];
  others.forEach((o, i) => {
    const prev = others[i - 1];
    if (prev && prev.k[0] === o.k[0] && prev.k[1] === o.k[1]) groups.at(-1)!.push(o.id);
    else groups.push([o.id]);
  });
  return groups;
}

/** Points d'une étape. À égalité, tout le groupe a les points de sa place. */
export function soireePoints(ranking: string[][], double: boolean): Record<string, number> {
  const out: Record<string, number> = {};
  let place = 0;
  for (const group of ranking) {
    for (const id of group) out[id] = (SOIREE_POINTS[place] ?? 1) * (double ? 2 : 1);
    place += group.length;
  }
  return out;
}
