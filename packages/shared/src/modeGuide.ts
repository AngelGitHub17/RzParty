/** Guide des modes : familles, durée, besoins et mode d'emploi en trois étapes (galerie du salon et aide en jeu). */
import type { GameModeId, PublicPlayer } from "./types.ts";

export const MODE_FAMILIES = {
  aventure: { label: "Plateaux et aventures", icon: "🎲" },
  minijeux: { label: "Que des mini-jeux", icon: "⚡" },
  famille: { label: "Tranquille, en famille", icon: "🧩" },
  ambiance: { label: "Ambiance entre amis", icon: "🎉" },
} as const;
export type ModeFamily = keyof typeof MODE_FAMILIES;

export interface ModeGuide {
  family: ModeFamily;
  length: "court" | "moyen" | "long";
  /** Une phrase courte pour la galerie. */
  tagline: string;
  /** Mode d'emploi : trois étapes. */
  steps: [string, string, string];
  /** Tout le monde joue dans la même équipe. */
  coop?: boolean;
  /** Joueurs humains (un téléphone chacun) nécessaires. */
  humans?: number;
  /** Au moins un bot nécessaire. */
  bots?: number;
  isNew?: boolean;
}

export const MODE_GUIDE: Record<GameModeId, ModeGuide> = {
  plateau: { family: "aventure", length: "long", tagline: "La grande course, avec pièces, objets et raccourcis.", steps: ["Un mini-jeu décide de l'ordre, puis chacun lance le dé à son tour.", "Les cases donnent ou prennent des pièces ; la boutique vend des objets.", "Le premier arrivé au bout du plateau gagne."] },
  kermesse: { family: "aventure", length: "long", tagline: "Achète des stands, fais payer les visiteurs, deviens le plus riche.", steps: ["Lance les dés et achète les stands libres où tu t'arrêtes. Si tu refuses, ils partent aux enchères.", "Quand un autre s'arrête chez toi, il te paie. Avec les trois stands d'une allée, tu factures plus cher et tu peux les agrandir avant de lancer les dés.", "Après le dernier tour, on additionne les tickets et la valeur des stands : le plus riche gagne."] },
  ile: { family: "aventure", length: "long", tagline: "La course au sommet, avec six défis et un volcan.", steps: ["Un mini-jeu donne l'ordre et un dé bonus aux meilleurs.", "On avance de case en case ; six défis demandent de faire assez aux dés.", "Au sommet, il faut faire 6 ou plus pour briser la statue et gagner."] },
  voyage: { family: "aventure", length: "long", tagline: "Le tour du globe à la recherche de photos-souvenirs.", steps: ["Un mini-jeu rapporte des pièces, puis chacun joue une carte de transport.", "Arrête-toi pile sur une destination à la une, avec 10 pièces, pour sa photo.", "Le plus de photos à la fin gagne."] },
  roue: { family: "aventure", length: "moyen", tagline: "Tourne la roue, vise la banque.", steps: ["Chacun part avec 500 médailles et tourne la roue à son tour.", "Elle donne, prend, ou lance une bataille dont la banque est l'enjeu.", "Après la Bataille finale, le plus de médailles gagne."] },
  survie: { family: "minijeux", length: "court", tagline: "Des mini-jeux à la chaîne, le dernier debout gagne.", steps: ["Les mini-jeux s'enchaînent sans plateau.", "Le dernier perd une vie (ou le premier marque des points, selon le réglage).", "Il ne reste qu'un joueur, ou un joueur atteint le score : c'est gagné."] },
  libre: { family: "minijeux", length: "moyen", tagline: "Vous choisissez chaque mini-jeu.", steps: ["Le chef choisit le mini-jeu suivant dans la liste.", "3, 2 ou 1 point selon la place.", "Le plus de points après la dernière manche gagne."] },
  bataille: { family: "minijeux", length: "court", tagline: "Soleil contre Lune, au tir à la corde.", steps: ["Deux équipes sont formées.", "Après chaque mini-jeu, l'équipe la mieux classée tire la corde d'un cran.", "La première qui amène le foulard dans son camp gagne."] },
  solo: { family: "minijeux", length: "court", tagline: "Un parcours à franchir seul contre les bots.", bots: 1, steps: ["Chaque étape est un mini-jeu contre les bots.", "Il faut finir assez bien classé, sinon une vie s'envole.", "Franchis toutes les étapes avant de perdre tes vies."] },
  defis: { family: "minijeux", length: "court", coop: true, bots: 1, tagline: "Tous ensemble contre les bots, pour le record.", steps: ["À chaque mini-jeu, votre meilleur joueur doit battre le meilleur bot.", "Réussi : des points et un multiplicateur. Raté : un cœur en moins.", "Tenez le plus longtemps possible pour battre le record."] },
  loto: { family: "famille", length: "moyen", tagline: "Un bingo de personnages, à toucher vite.", steps: ["Choisis ta grille de 16 personnages.", "Quand un personnage sort, touche-le avant la boule suivante.", "La première ligne de 4 gagne."] },
  trios: { family: "famille", length: "moyen", tagline: "Rassemble trois personnages de la même couleur.", steps: ["Un mini-jeu décide de l'ordre pour se servir au centre.", "Échange un de tes personnages pour former des rangées d'une couleur.", "Une rangée vaut 3 points, deux d'un coup 10. Le plus de points gagne."] },
  bateau: { family: "famille", length: "moyen", coop: true, tagline: "Embarquez tout le monde sans chavirer.", steps: ["Un mini-jeu donne à chacun un personnage, petit si on a bien joué.", "Pose-le sur la vergue de ta couleur, en gardant l'équilibre.", "Embarquez assez de monde sans faire chavirer le bateau."] },
  paires: { family: "famille", length: "moyen", tagline: "Un jeu de mémoire où les cartes bougent.", steps: ["Retourne deux personnages à ton tour.", "Même couleur : une paire, et tu rejoues. Sinon, tu perds un cœur.", "Le plus de paires à la fin gagne."] },
  dessin: { family: "ambiance", length: "moyen", isNew: true, tagline: "Dessine un mot secret, fais-le deviner aux autres.", steps: ["À ton tour, choisis un mot parmi trois et dessine-le sur ton écran. Ni lettres, ni chiffres !", "Les autres écrivent ce qu'ils reconnaissent ; des lettres se dévoilent peu à peu.", "Plus on trouve vite, plus on marque, et le dessinateur gagne des points si on le comprend."] },
  baratin: { family: "ambiance", length: "moyen", isNew: true, tagline: "Invente un mensonge crédible, démasque la vérité.", steps: ["Une phrase vraie mais étonnante s'affiche, avec un trou. Invente de quoi le remplir.", "Toutes les réponses sont mélangées avec la vraie : vote pour celle que tu crois.", "2 points si tu trouves la vraie, 1 point par joueur que ton baratin a piégé."] },
  quiz: { family: "ambiance", length: "court", tagline: "Qui connaît le mieux ses amis ?", steps: ["Un joueur répond en secret à une question sur lui.", "Les autres devinent sa réponse.", "Un point par bonne réponse, le plus de points gagne."] },
  amitie: { family: "ambiance", length: "court", tagline: "Mesurez votre complicité, duo par duo.", steps: ["Répondez en secret aux mêmes questions.", "Plus deux joueurs répondent pareil, plus leur duo monte.", "Le taux d'amitié de chaque duo est révélé à la fin."] },
  mots: { family: "ambiance", length: "court", tagline: "Un mot de la catégorie, vite, avant l'explosion.", steps: ["Celui qui tient la bombe donne un mot de la catégorie.", "Le mot est accepté : la bombe passe au voisin.", "Elle explose dans tes mains : un BOUM. Le moins de BOUM gagne."] },
  tictac: { family: "ambiance", length: "court", tagline: "Désamorce, passe la bombe, respire.", steps: ["Réussis la consigne affichée pour passer la bombe.", "Une erreur raccourcit la mèche.", "Le moins de BOUM à la fin gagne."] },
  intrus: { family: "ambiance", length: "moyen", tagline: "Un tricheur se cache parmi vous.", steps: ["À chaque mini-jeu, un joueur reçoit en secret de quoi tricher.", "Ensuite, chacun désigne celui qu'il soupçonne.", "Bon soupçon : +2. Tricheur jamais repéré : +3."] },
  cris: { family: "ambiance", length: "court", humans: 2, tagline: "Attrape le téléphone qui fait le bon cri.", steps: ["Montez le son et posez les téléphones au milieu de la table.", "Une bête s'affiche : attrape le téléphone qui pousse son cri.", "Touche ton visage dessus. Le premier au score gagne."] },
  cache: { family: "ambiance", length: "moyen", humans: 2, tagline: "Une vraie partie de cache-cache avec les téléphones.", steps: ["Les autres ferment les yeux, le cacheur cache les téléphones.", "Chaque téléphone sonne toutes les 10 secondes.", "Trouvez-les tous avant la fin du temps."] },
};

/** Ordre d'affichage dans la galerie. */
export const MODE_ORDER: GameModeId[] = ["plateau", "kermesse", "ile", "voyage", "roue", "survie", "libre", "bataille", "solo", "defis", "loto", "trios", "bateau", "paires", "dessin", "baratin", "quiz", "amitie", "mots", "tictac", "intrus", "cris", "cache"];

/** Ce qui manque aux joueurs présents pour jouer à ce mode, ou null. */
export function modeNeeds(mode: GameModeId, players: Pick<PublicPlayer, "isBot">[]): string | null {
  const g = MODE_GUIDE[mode];
  const humans = players.filter((p) => !p.isBot).length;
  if (g.humans && humans < g.humans) return `Il faut au moins ${g.humans} joueurs avec leur téléphone (les bots n'en ont pas).`;
  if (g.bots && players.length - humans < g.bots) return "Il faut au moins un bot comme adversaire.";
  return null;
}

/** Réactions rapides envoyées pendant la partie. */
export const REACTIONS = ["👏", "😂", "😱", "😭", "😎", "🔥", "❤️", "🍀"] as const;
