/** Succès : des objectifs suivis sur le profil, dont certains débloquent des chapeaux et des accessoires. */
import type { Avatar } from "./avatar.ts";
import type { ProfileStats } from "./types.ts";

export interface Succes {
  id: string;
  icon: string;
  name: string;
  /** Ce qu'il faut faire. */
  goal: string;
  target: number;
  value(s: ProfileStats): number;
  /** Récompense : une valeur de chapeau ou d'accessoire. */
  reward?: { slot: "hat" | "extra"; value: string };
}

const hat = (value: string) => ({ slot: "hat", value }) as const;
const extra = (value: string) => ({ slot: "extra", value }) as const;
const miniGames = (s: ProfileStats) => Object.keys(s.perGame).length;
const modes = (s: ProfileStats) => Object.keys(s.modes).length;

/** L'ordre compte : la version 3DS a la même liste (`source/succes.c`). Toujours ajouter à la fin. */
export const SUCCES: Succes[] = [
  { id: "premiere", icon: "🎈", name: "C'est parti !", goal: "Finir une partie", target: 1, value: (s) => s.gamesPlayed, reward: hat("helice") },
  { id: "habitue", icon: "🎟️", name: "Habitué", goal: "Finir 10 parties", target: 10, value: (s) => s.gamesPlayed, reward: hat("toque") },
  { id: "pilier", icon: "🏠", name: "Pilier de RzParty", goal: "Finir 50 parties", target: 50, value: (s) => s.gamesPlayed, reward: extra("ailes") },
  { id: "victoire", icon: "🥇", name: "Première victoire", goal: "Gagner une partie", target: 1, value: (s) => s.gamesWon },
  { id: "champion", icon: "🏆", name: "Champion", goal: "Gagner 10 parties", target: 10, value: (s) => s.gamesWon, reward: extra("medaille") },
  { id: "legende", icon: "👑", name: "Légende", goal: "Gagner 50 parties", target: 50, value: (s) => s.gamesWon, reward: hat("aureole") },
  { id: "serie", icon: "🔥", name: "En feu", goal: "Gagner 3 parties d'affilée", target: 3, value: (s) => s.bestStreak, reward: hat("sorcier") },
  { id: "manches25", icon: "⚡", name: "Bon réflexe", goal: "Gagner 25 manches", target: 25, value: (s) => s.roundsWon },
  { id: "manches100", icon: "💯", name: "Machine à gagner", goal: "Gagner 100 manches", target: 100, value: (s) => s.roundsWon },
  { id: "curieux", icon: "🔍", name: "Curieux", goal: "Essayer 10 mini-jeux différents", target: 10, value: miniGames },
  { id: "collection", icon: "🧺", name: "Collectionneur", goal: "Essayer 30 mini-jeux différents", target: 30, value: miniGames, reward: hat("champignon") },
  { id: "explorateur", icon: "🧭", name: "Explorateur", goal: "Finir 5 modes différents", target: 5, value: modes, reward: hat("fleurs") },
  { id: "globe", icon: "🌍", name: "Tour complet", goal: "Finir 15 modes différents", target: 15, value: modes },
  { id: "fetard", icon: "🌙", name: "Fêtard", goal: "Aller au bout d'une Soirée RzParty", target: 1, value: (s) => s.parties },
  { id: "noctambule", icon: "🦉", name: "Noctambule", goal: "Aller au bout de 5 Soirées", target: 5, value: (s) => s.parties },
  { id: "roi", icon: "🎉", name: "Roi de la soirée", goal: "Gagner une Soirée RzParty", target: 1, value: (s) => s.partiesWon },
];

export function succesDone(s: Succes, stats: ProfileStats): boolean {
  return s.value(stats) >= s.target;
}

/** Succès qui débloque cette pièce, ou null si elle est à tout le monde. */
export function succesFor(slot: string, value: string): Succes | null {
  return SUCCES.find((s) => s.reward?.slot === slot && s.reward.value === value) ?? null;
}

/** Cette pièce est-elle portable avec ces statistiques ? Sans statistiques (invité, nouveau profil), rien n'est débloqué. */
export function isUnlocked(slot: string, value: string, stats?: ProfileStats): boolean {
  const s = succesFor(slot, value);
  return !s || (stats !== undefined && succesDone(s, stats));
}

/** Retire de l'avatar ce qui n'est pas encore débloqué. */
export function allowedAvatar(avatar: Avatar, stats?: ProfileStats): Avatar {
  return { ...avatar, hat: isUnlocked("hat", avatar.hat, stats) ? avatar.hat : "aucun", extra: isUnlocked("extra", avatar.extra, stats) ? avatar.extra : "aucun" };
}
