/**
 * Mode « La Grande Kermesse » : un tour de fête foraine en 28 cases. On achète les stands sur
 * lesquels on s'arrête, on les agrandit, et les visiteurs paient des tickets. Le plus riche à la
 * fermeture gagne. Les réglages, les prix et les règles de calcul sont ici : le serveur les applique,
 * les navigateurs les affichent.
 */

/** Nombre de tours proposés (la partie s'arrête toujours : pas de partie interminable). */
export const KERMESSE_ROUND_CHOICES = [8, 12, 16] as const;
export const KERMESSE_START_CASH = 800;
/** Reçu à chaque passage par l'Entrée. */
export const KERMESSE_SALARY = 200;
/** Prix de la sortie du Labyrinthe des miroirs. */
export const KERMESSE_EXIT_PRICE = 50;
/** Essais pour sortir en faisant un double ; au dernier, on sort en payant. */
export const KERMESSE_LOST_TURNS = 3;
/** Coup de pouce donné à un joueur ruiné : personne n'est éliminé. */
export const KERMESSE_RESCUE = 200;
/** Enjeu d'un duel. */
export const KERMESSE_DUEL_STAKE = 100;
/** Gains du mini-jeu, par place. */
export const KERMESSE_PRIZES = [120, 70, 40, 20] as const;
/** Un mini-jeu tous les N tours. */
export const KERMESSE_GAME_EVERY = 2;
export const KERMESSE_MAX_LEVEL = 3;
/** Nom de chaque niveau d'un stand. */
export const KERMESSE_LEVELS = ["Petit stand", "Stand décoré", "Grand stand", "Attraction vedette"] as const;

export interface KermesseAlley {
  name: string;
  hex: string;
}
/** Les six allées (familles de trois stands). */
export const KERMESSE_ALLEYS: KermesseAlley[] = [
  { name: "Allée des Gourmands", hex: "#F45FAE" },
  { name: "Allée des Canards", hex: "#18BDBD" },
  { name: "Allée des Adroits", hex: "#FF8A1F" },
  { name: "Allée des Frissons", hex: "#9257E8" },
  { name: "Allée des Manèges", hex: "#F0483E" },
  { name: "Allée des Étoiles", hex: "#2F7BEF" },
];

export type KermesseCellKind = "entree" | "stand" | "train" | "surprise" | "duel" | "taxe" | "labyrinthe" | "fontaine" | "clown";

export interface KermesseCell {
  kind: KermesseCellKind;
  name: string;
  icon: string;
  /** Allée (stands seulement). */
  alley?: number;
  /** Prix d'achat (stands et petits trains). */
  price?: number;
  help: string;
}

const stand = (alley: number, name: string, icon: string, price: number): KermesseCell => ({ kind: "stand", alley, name, icon, price, help: `Stand de l'${KERMESSE_ALLEYS[alley]!.name}.` });
const surprise = (): KermesseCell => ({ kind: "surprise", name: "Surprise", icon: "🎁", help: "Une carte au hasard, bonne ou mauvaise." });
const train = (name: string): KermesseCell => ({ kind: "train", name, icon: "🚂", price: 150, help: "Un petit train rapporte 40 tickets par visite, 100 si tu as les deux." });

/** Les 28 cases, dans l'ordre du parcours. Les coins sont les cases 0, 7, 14 et 21. */
export const KERMESSE_CELLS: KermesseCell[] = [
  { kind: "entree", name: "Entrée", icon: "🎪", help: `Chaque passage rapporte ${KERMESSE_SALARY} tickets.` },
  stand(0, "Barbe à papa", "🍭", 60),
  stand(0, "Gaufres", "🧇", 60),
  stand(0, "Pommes d'amour", "🍎", 80),
  surprise(),
  train("Petit train du Lac"),
  stand(1, "Pêche aux canards", "🦆", 100),
  { kind: "labyrinthe", name: "Labyrinthe des miroirs", icon: "🪞", help: "Simple visite : il ne se passe rien. Mais quand on y est perdu, il faut en sortir !" },
  stand(1, "Bateaux tamponneurs", "🚤", 100),
  stand(1, "Toboggan d'eau", "🌊", 120),
  { kind: "duel", name: "Ring des duels", icon: "🥊", help: `Défie un joueur au mini-jeu : le gagnant prend ${KERMESSE_DUEL_STAKE} tickets au perdant.` },
  stand(2, "Chamboule-tout", "🥫", 140),
  stand(2, "Tir aux ballons", "🎯", 140),
  stand(2, "Marteau de force", "🔨", 160),
  { kind: "fontaine", name: "Fontaine aux vœux", icon: "⛲", help: "Toutes les amendes tombent dans la fontaine. Celui qui s'y arrête ramasse tout !" },
  stand(3, "Train fantôme", "👻", 180),
  stand(3, "Maison hantée", "🏚️", 180),
  surprise(),
  stand(3, "Chute libre", "🗼", 200),
  train("Petit train des Collines"),
  stand(4, "Chevaux de bois", "🎠", 220),
  { kind: "clown", name: "Le clown farceur", icon: "🤡", help: "Il te perd dans le Labyrinthe des miroirs, sans passer par l'Entrée !" },
  stand(4, "Autos tamponneuses", "🚗", 220),
  stand(4, "Chaises volantes", "🪂", 250),
  { kind: "taxe", name: "Grand nettoyage", icon: "🧹", help: "Paie 10 % de tes tickets (150 au plus) à la fontaine." },
  stand(5, "Montagnes russes", "🎢", 300),
  stand(5, "Grande roue", "🎡", 300),
  stand(5, "Feu d'artifice", "🎆", 350),
];
export const KERMESSE_SIZE = KERMESSE_CELLS.length;
export const KERMESSE_CORNERS = { entree: 0, labyrinthe: 7, fontaine: 14, clown: 21 } as const;

export interface KermesseStand {
  owner: string;
  level: number;
}
export type KermesseStands = Record<number, KermesseStand>;

const round5 = (n: number): number => Math.round(n / 5) * 5;
const RENT_FACTOR = [0.2, 0.55, 1, 1.6];
/** Une allée complète rapporte moitié plus. */
export const KERMESSE_ALLEY_BONUS = 1.5;

/** Les cases d'une allée. */
export function kermesseAlleyCells(alley: number): number[] {
  return KERMESSE_CELLS.flatMap((c, i) => (c.kind === "stand" && c.alley === alley ? [i] : []));
}

/** L'allée de cette case est-elle toute à ce joueur ? */
export function kermesseAlleyComplete(stands: KermesseStands, cell: number, owner: string): boolean {
  const c = KERMESSE_CELLS[cell];
  if (!c || c.kind !== "stand") return false;
  return kermesseAlleyCells(c.alley!).every((i) => stands[i]?.owner === owner);
}

/** Prix d'une visite sur une case à un niveau donné (avant le bonus d'allée). */
export function kermesseBaseRent(cell: number, level: number): number {
  return round5((KERMESSE_CELLS[cell]?.price ?? 0) * (RENT_FACTOR[level] ?? 0));
}

/** Prix que paie un visiteur sur cette case (0 si elle est libre). */
export function kermesseRent(stands: KermesseStands, cell: number): number {
  const s = stands[cell];
  const c = KERMESSE_CELLS[cell];
  if (!s || !c) return 0;
  if (c.kind === "train") {
    const both = KERMESSE_CELLS.every((x, i) => x.kind !== "train" || stands[i]?.owner === s.owner);
    return both ? 100 : 40;
  }
  const base = kermesseBaseRent(cell, s.level);
  return kermesseAlleyComplete(stands, cell, s.owner) ? round5(base * KERMESSE_ALLEY_BONUS) : base;
}

/** Prix d'un agrandissement (un niveau). */
export function kermesseUpgradePrice(cell: number): number {
  return round5((KERMESSE_CELLS[cell]?.price ?? 0) * 0.5);
}

/** Tickets investis dans une case (achat et agrandissements) : c'est sa valeur en fin de partie. */
export function kermesseValue(stands: KermesseStands, cell: number): number {
  const s = stands[cell];
  return s ? (KERMESSE_CELLS[cell]!.price ?? 0) + s.level * kermesseUpgradePrice(cell) : 0;
}

/** Prix pour racheter le stand d'un autre joueur : le double de sa valeur. Une attraction vedette ne se rachète pas. */
export function kermesseBuyoutPrice(stands: KermesseStands, cell: number): number | null {
  const s = stands[cell];
  if (!s || KERMESSE_CELLS[cell]?.kind !== "stand" || s.level >= KERMESSE_MAX_LEVEL) return null;
  return kermesseValue(stands, cell) * 2;
}

/** Fortune : tickets en poche et valeur de ses stands. */
export function kermesseWealth(cash: number, stands: KermesseStands, id: string): number {
  return Object.keys(stands).reduce((sum, key) => (stands[Number(key)]!.owner === id ? sum + kermesseValue(stands, Number(key)) : sum), cash);
}

/** Stands que ce joueur peut agrandir avant de lancer les dés : ceux de ses allées complètes. */
export function kermesseUpgradable(stands: KermesseStands, id: string, cash: number): number[] {
  return Object.keys(stands)
    .map(Number)
    .filter((c) => stands[c]!.owner === id && KERMESSE_CELLS[c]!.kind === "stand" && stands[c]!.level < KERMESSE_MAX_LEVEL && kermesseUpgradePrice(c) <= cash && kermesseAlleyComplete(stands, c, id));
}

export type KermesseCardEffect =
  | { type: "cash"; amount: number }
  | { type: "each"; amount: number }
  | { type: "goto"; cell: number }
  | { type: "step"; steps: number }
  | { type: "perdu" }
  | { type: "plan" }
  | { type: "deco" }
  | { type: "perStand"; amount: number };

export interface KermesseCard {
  icon: string;
  text: string;
  effect: KermesseCardEffect;
}

/** Les cartes Surprise. */
export const KERMESSE_CARDS: KermesseCard[] = [
  { icon: "🧸", text: "Tu gagnes la grosse peluche et tu la revends : +100 tickets.", effect: { type: "cash", amount: 100 } },
  { icon: "🎟️", text: "Un carnet de tickets traînait par terre : +50 tickets.", effect: { type: "cash", amount: 50 } },
  { icon: "📸", text: "Ta photo fait l'affiche de la kermesse : +150 tickets.", effect: { type: "cash", amount: 150 } },
  { icon: "🎂", text: "C'est ton anniversaire ! Chaque joueur t'offre 30 tickets.", effect: { type: "each", amount: 30 } },
  { icon: "🍦", text: "Tournée générale de glaces : tu offres 20 tickets à chacun.", effect: { type: "each", amount: -20 } },
  { icon: "🍿", text: "Tu as renversé le pop-corn : 50 tickets à la fontaine.", effect: { type: "cash", amount: -50 } },
  { icon: "🔌", text: "La sono grille : 80 tickets de réparation à la fontaine.", effect: { type: "cash", amount: -80 } },
  { icon: "🧽", text: "Contrôle de propreté : 20 tickets par stand à la fontaine.", effect: { type: "perStand", amount: -20 } },
  { icon: "🎪", text: "Raccourci par les coulisses : file à l'Entrée et touche ta recette.", effect: { type: "goto", cell: 0 } },
  { icon: "🎡", text: "On t'attend à la Grande roue : vas-y tout de suite.", effect: { type: "goto", cell: 26 } },
  { icon: "🌬️", text: "Un coup de vent te pousse de 3 cases en arrière.", effect: { type: "step", steps: -3 } },
  { icon: "🪞", text: "Tu suis ton propre reflet… te voilà perdu dans le Labyrinthe.", effect: { type: "perdu" } },
  { icon: "🗺️", text: "Tu trouves le plan du Labyrinthe : garde-le pour en sortir gratuitement.", effect: { type: "plan" } },
  { icon: "🎀", text: "Une fanfare passe devant chez toi : un de tes stands gagne un niveau gratuit.", effect: { type: "deco" } },
];

export interface KermessePawn {
  cell: number;
  /** Perdu dans le Labyrinthe : essais déjà faits (null = libre). */
  lost: number | null;
  /** Plan du Labyrinthe en poche. */
  plan: boolean;
}

export type KermessePhase = "roll" | "dice" | "move" | "buy" | "upgrade" | "buyout" | "duel" | "auction" | "card" | "effect" | "done";

export interface KermesseTurn {
  playerId: string;
  phase: KermessePhase;
  dice: [number, number] | null;
  /** Change à chaque lancer (animation des dés). */
  rollId: number;
  /** Ce qui se passe, après le nom du joueur. */
  message: string;
  /** Achat, agrandissement ou rachat proposé. */
  offer: { cell: number; price: number } | null;
  /** Adversaires possibles d'un duel. */
  targets: string[] | null;
  card: { icon: string; text: string } | null;
  endsAt: number | null;
}

export interface KermesseAuction {
  cell: number;
  min: number;
  /** Joueurs qui ont déjà répondu (leurs offres restent secrètes). */
  done: string[];
  /** Résultat, une fois l'enchère finie. */
  result: { winner: string | null; price: number } | null;
}

export interface KermesseState {
  round: number;
  rounds: number;
  order: string[];
  pawns: Record<string, KermessePawn>;
  cash: Record<string, number>;
  wealth: Record<string, number>;
  stands: KermesseStands;
  /** Tickets dans la fontaine. */
  pot: number;
  turn: KermesseTurn | null;
  auction: KermesseAuction | null;
  /** Derniers paiements, pour faire voler les tickets. `id` augmente à chaque paiement. */
  payment: { id: number; from: string | null; to: string | null; amount: number } | null;
  /** Les derniers événements, du plus récent au plus ancien. */
  log: string[];
}
