/** Mode « Baratin » : inventer une fausse réponse crédible, puis démasquer la vraie. */
import { normalizeWord } from "./partyModes.ts";

export const BARATIN_ROUND_CHOICES = [5, 8, 12] as const;
export const BARATIN_MAX_LENGTH = 60;
export const BARATIN_POINTS = { truth: 2, fooled: 1 };
/** Réponses affichées au minimum (complétées par le jeu si peu de joueurs ont écrit). */
export const BARATIN_MIN_OPTIONS = 4;

export interface BaratinFact {
  /** La phrase, avec « … » à la place de la réponse. */
  text: string;
  truth: string;
  /** Autres façons d'écrire la vraie réponse. */
  also?: string[];
  /** Fausses réponses toutes prêtes (bots, et pour compléter). */
  fakes: string[];
}

export interface BaratinOption {
  text: string;
  /** À la révélation : est-ce la vraie, qui l'a inventée, qui y a cru. */
  truth?: boolean;
  authors?: string[];
  voters?: string[];
}

export interface BaratinState {
  round: number;
  rounds: number;
  text: string;
  phase: "write" | "vote" | "reveal" | "done";
  endsAt: number | null;
  /** Joueurs qui ont écrit (ou voté). */
  answered: string[];
  options: BaratinOption[];
  gains: Record<string, number>;
  scores: Record<string, number>;
}

/** Deux réponses qui veulent dire la même chose à la lecture (casse, accents, article). */
export function sameAnswer(a: string, b: string): boolean {
  const bare = (t: string) =>
    normalizeWord(t.replace(/[’']/g, " "))
      .replace(/^(le|la|les|l|un|une|des|du|de la|de l|de|d|leur|leurs|sa|son|ses) +/, "")
      .replace(/[^a-z0-9]/g, "")
      .replace(/s$/, "");
  return bare(a) === bare(b);
}

/** Faits vrais et vérifiables, choisis parce qu'ils ont l'air faux. */
export const BARATIN_FACTS: BaratinFact[] = [
  { text: "L'animal national de l'Écosse est…", truth: "la licorne", fakes: ["le mouton à tête noire", "le monstre du loch Ness", "le cerf roux", "le chat sauvage", "le macareux", "le poney des Highlands", "la loutre"] },
  { text: "Les crottes du wombat, un animal australien, ont la forme de…", truth: "cubes", also: ["dés", "carrés"], fakes: ["petites étoiles", "spaghettis", "boules parfaites", "haricots", "bâtonnets", "galettes", "poires"] },
  { text: "En 1932, l'armée australienne a mené une « guerre » contre…", truth: "des émeus", fakes: ["des lapins", "des kangourous", "des crapauds", "des sauterelles", "des chameaux", "des pingouins", "des perroquets"] },
  { text: "En 1518, à Strasbourg, des centaines de personnes n'arrivaient plus à s'arrêter de…", truth: "danser", also: ["danse"], fakes: ["rire", "chanter", "éternuer", "parler latin", "courir", "se gratter", "bâiller"] },
  { text: "À Boston, en 1919, un quartier a été submergé par une vague de…", truth: "mélasse", fakes: ["lait", "ketchup", "chocolat fondu", "peinture bleue", "bière", "grenouilles", "savon liquide"] },
  { text: "À Londres, en 1814, des rues ont été inondées par…", truth: "de la bière", fakes: ["du thé", "de l'encre", "du vinaigre", "du lait", "de la soupe", "du gin", "de l'huile de baleine"] },
  { text: "En Suisse, la loi interdit de n'avoir qu'un seul…", truth: "cochon d'Inde", also: ["cobaye"], fakes: ["couteau", "parapluie", "enfant", "ski", "poisson rouge", "voisin", "verre à fondue"] },
  { text: "Pour ne pas se perdre pendant leur sieste dans l'eau, les loutres de mer se tiennent parfois…", truth: "la patte", also: ["la main", "par la patte", "par la main", "les pattes"], fakes: ["la queue", "les moustaches", "à une bouée", "l'oreille", "à un dauphin", "dos à dos", "le ventre"] },
  { text: "Le mot « muscle » vient d'un mot latin qui veut dire…", truth: "petite souris", also: ["souris"], fakes: ["gros caillou", "homme fort", "corde tendue", "petit pain", "ressort", "taureau", "moule"] },
  { text: "Le mot « robot » vient d'un mot tchèque qui veut dire…", truth: "corvée", also: ["travail forcé", "travail"], fakes: ["métal", "jouet", "sans cœur", "marionnette", "électricité", "soldat", "casserole"] },
  { text: "Les papillons sentent le goût des choses avec…", truth: "leurs pattes", fakes: ["leurs ailes", "leurs yeux", "leur ventre", "leur dos", "leurs moustaches", "leur derrière", "leurs poils"] },
  { text: "Pour séduire sa compagne, le manchot papou lui offre…", truth: "un caillou", also: ["une pierre", "des cailloux", "un galet"], fakes: ["un poisson", "une plume", "une danse", "un bout de glace", "un coquillage", "une algue", "un câlin"] },
  { text: "Les chats ne sentent pas le goût…", truth: "sucré", also: ["du sucre"], fakes: ["salé", "du poisson", "amer", "de la viande", "du lait", "piquant", "de l'eau"] },
  { text: "Le koala a … presque identiques aux nôtres.", truth: "des empreintes digitales", also: ["les empreintes"], fakes: ["des dents", "des oreilles", "des cils", "des rêves", "des sourcils", "des ongles", "des ronflements"] },
  { text: "En 1947, dans un ordinateur géant de Harvard, le « bug » qui gênait la machine était…", truth: "un papillon de nuit", also: ["un papillon", "une mite"], fakes: ["une araignée", "un sandwich", "une souris", "une chaussette", "un chewing-gum", "une épingle à cheveux", "un cafard"] },
  { text: "La toute première webcam, à l'université de Cambridge, filmait…", truth: "une cafetière", also: ["la machine à café"], fakes: ["un poisson rouge", "la porte des toilettes", "un parking", "une plante verte", "le distributeur de bonbons", "un hamster", "la cantine"] },
  { text: "Les Romains lavaient leur linge avec…", truth: "de l'urine", also: ["du pipi", "urine", "pipi"], fakes: ["du vin blanc", "du miel", "du sable", "du lait d'ânesse", "du jus de citron", "de la bave d'escargot", "de l'huile d'olive"] },
  { text: "Au zoo d'Édimbourg, Nils Olav, gradé de la garde royale de Norvège, est…", truth: "un manchot", also: ["un pingouin"], fakes: ["un ours polaire", "un perroquet", "un âne", "un gorille", "un phoque", "un renne", "un hibou"] },
  { text: "Aux Jeux olympiques, de 1912 à 1948, on pouvait gagner une médaille en…", truth: "peinture", also: ["art", "dessin"], fakes: ["cuisine", "pêche à la ligne", "coiffure", "cirque", "jeu de cartes", "jardinage", "tricot"] },
  { text: "Jusqu'en 1920, l'une des épreuves des Jeux olympiques était…", truth: "le tir à la corde", also: ["tir à la corde"], fakes: ["le saute-mouton", "la course en sac", "le lancer de tarte", "la brouette", "le cache-cache", "le bras de fer", "la marelle"] },
  { text: "À Savonlinna, en Finlande, on organise un championnat du monde de lancer de…", truth: "téléphone portable", also: ["téléphone", "portable", "smartphone"], fakes: ["saumon", "bonnet", "bûche", "boule de neige", "botte", "crêpe", "sauna gonflable"] },
  { text: "Chaque année, à Cooper's Hill, en Angleterre, on dévale une colline à la poursuite…", truth: "d'un fromage", also: ["fromage"], fakes: ["d'un cochon", "d'une citrouille", "d'un tonneau", "d'un ballon", "d'un canard", "d'une roue de vélo", "d'un pudding"] },
  { text: "À Lopburi, en Thaïlande, un grand banquet annuel est servi à…", truth: "des singes", also: ["singes"], fakes: ["des éléphants", "des fantômes", "des chats", "des facteurs", "des poissons", "des oiseaux", "des belles-mères"] },
  { text: "À Buñol, en Espagne, tout le village se bat une fois par an à coups de…", truth: "tomates", fakes: ["oreillers", "oranges", "olives", "farine", "éventails", "melons", "œufs"] },
  { text: "Pendant vingt ans, le maire honoraire de Talkeetna, un village d'Alaska, a été…", truth: "un chat", fakes: ["un élan", "un enfant de 6 ans", "un bonhomme de neige", "un chien de traîneau", "un perroquet", "un ours empaillé", "un saumon"] },
  { text: "Sur l'île japonaise d'Aoshima, il y a bien plus de … que d'habitants.", truth: "chats", fakes: ["crabes", "vélos", "grenouilles", "tortues", "statues", "distributeurs", "renards"] },
  { text: "Les paresseux descendent de leur arbre une fois par semaine environ pour…", truth: "faire leurs besoins", also: ["faire caca", "aller aux toilettes", "faire pipi", "faire leur besoin"], fakes: ["boire", "se laver", "changer d'arbre", "se dégourdir les pattes", "chercher l'amour", "manger des fourmis", "bronzer"] },
  { text: "Si on trouvait une baignoire assez grande, la planète Saturne pourrait y…", truth: "flotter", fakes: ["fondre", "exploser", "faire des bulles", "geler", "rétrécir", "tourner à l'envers", "couler en dix ans"] },
  { text: "D'après les astronautes, la poussière de la Lune sent…", truth: "la poudre à canon", also: ["la poudre", "le brûlé"], fakes: ["le fromage", "la vanille", "l'œuf pourri", "le chien mouillé", "la craie", "la pluie", "les vieux livres"] },
  { text: "La « nomophobie » est la peur d'être privé de…", truth: "son téléphone", also: ["téléphone", "téléphone portable", "portable", "smartphone"], fakes: ["son nom", "dessert", "ses lunettes", "lumière", "ses amis", "vacances", "sommeil"] },
  { text: "La « coulrophobie » est la peur des…", truth: "clowns", fakes: ["couleuvres", "couleurs vives", "coulommiers", "couloirs", "cours d'eau", "coups de vent", "coudes"] },
  { text: "L'« arachibutyrophobie » est la peur d'avoir … collé au palais.", truth: "du beurre de cacahuète", also: ["du beurre de cacahuètes", "beurre de cacahuète"], fakes: ["un chewing-gum", "une araignée", "du caramel", "une hostie", "un timbre", "du chocolat", "un bout de papier"] },
  { text: "La peur du … s'appelle la « paraskevidékatriaphobie ».", truth: "vendredi 13", fakes: ["lundi matin", "nombre 3", "dentiste", "parapluie ouvert", "chat noir", "miroir cassé", "parachute"] },
  { text: "Aux États-Unis, dans les années 1830, on vendait des tomates en pilules comme…", truth: "médicament", also: ["médicaments"], fakes: ["poison pour les rats", "bonbon", "maquillage", "engrais", "monnaie", "appât pour la pêche", "colorant"] },
  { text: "L'inventeur de la boîte de chips en tube a demandé que ses cendres soient placées dans…", truth: "une boîte de chips", also: ["un tube de chips", "une boite de chips", "sa boîte de chips"], fakes: ["un champ de pommes de terre", "une friteuse", "une fusée", "un sablier", "une salière", "un sac de sel", "une piscine"] },
  { text: "D'après un général de Napoléon, l'empereur a dû fuir devant une attaque de…", truth: "lapins", fakes: ["abeilles", "cochons", "canards", "chèvres", "moustiques", "oies", "cuisiniers"] },
  { text: "Au premier match de basket de l'histoire, les paniers étaient des paniers à…", truth: "pêches", fakes: ["linge", "chat", "œufs", "pain", "pique-nique", "bois", "champignons"] },
  { text: "Des études ont montré que les vaches sont moins stressées en compagnie de…", truth: "leur meilleure amie", also: ["leur amie", "leurs amies", "leur meilleure copine"], fakes: ["musique classique", "leur fermier", "moutons", "leur mère", "vaches noires", "leur chien", "vaches plus petites"] },
  { text: "Pour s'appeler entre eux, les grands dauphins utilisent…", truth: "un sifflement propre à chacun", also: ["un sifflement", "des sifflements", "leur nom", "un nom", "un prénom"], fakes: ["un claquement de queue", "des bulles", "un code de lumière", "un coup de nez", "des ronds dans l'eau", "le chant des baleines", "un rot"] },
  { text: "Le drapeau du Népal est le seul drapeau de pays qui n'a pas…", truth: "quatre côtés", also: ["4 côtés", "la forme d'un rectangle", "une forme rectangulaire", "quatre coins", "4 coins"], fakes: ["de couleur", "d'envers", "de bord", "de rouge", "de mât", "de nom", "de signification"] },
  { text: "En botanique, la banane est classée parmi…", truth: "les baies", also: ["baies", "une baie"], fakes: ["les légumes", "les noix", "les racines", "les champignons", "les fleurs", "les céréales", "les haricots"] },
  { text: "Avant l'an mil, les carottes que l'on cultivait étaient souvent de couleur…", truth: "violette", also: ["violet", "mauve"], fakes: ["bleue", "noire", "rouge vif", "verte", "rose", "grise", "dorée"] },
  { text: "Le sang de la limule, un animal marin, est de couleur…", truth: "bleue", also: ["bleu"], fakes: ["verte", "jaune", "noire", "transparente", "rose", "orange", "blanche"] },
  { text: "En Islande, on a déjà modifié des chantiers de routes pour ne pas déranger…", truth: "les elfes", also: ["elfes", "des elfes", "les lutins"], fakes: ["les moutons", "un volcan", "les trolls", "un vieux pêcheur", "les baleines", "les macareux", "un joueur d'échecs"] },
  { text: "Sur Vénus, une journée dure plus longtemps qu'…", truth: "une année", also: ["un an"], fakes: ["une vie humaine", "un siècle", "une guerre", "une saison", "un hiver", "une glaciation", "un film de trois heures"] },
];
