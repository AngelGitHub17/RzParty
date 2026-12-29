/**
 * Avatar d'un joueur : une description (pas une image), dessinée en 2D (SVG) dans l'interface
 * et en 3D (Three.js) dans l'éditeur, puis sur le plateau.
 */

export const AVATAR_COLORS = [
  { id: "tomate", label: "Tomate", hex: "#F0483E" },
  { id: "abricot", label: "Abricot", hex: "#FF8A1F" },
  { id: "soleil", label: "Soleil", hex: "#F7C21B" },
  { id: "pomme", label: "Pomme", hex: "#7BCB3A" },
  { id: "sapin", label: "Sapin", hex: "#2DB866" },
  { id: "lagon", label: "Lagon", hex: "#18BDBD" },
  { id: "ciel", label: "Ciel", hex: "#4FB3F6" },
  { id: "ocean", label: "Océan", hex: "#2F7BEF" },
  { id: "raisin", label: "Raisin", hex: "#9257E8" },
  { id: "bonbon", label: "Bonbon", hex: "#F45FAE" },
  { id: "cacao", label: "Cacao", hex: "#9A6542" },
  { id: "nuage", label: "Nuage", hex: "#E9EEF4" },
  { id: "ardoise", label: "Ardoise", hex: "#5A6478" },
] as const;

export const AVATAR_SHAPES = { rond: "Rond", grand: "Grand", carre: "Carré", poire: "Poire" } as const;
export const AVATAR_EYES = {
  ronds: "Ronds",
  joyeux: "Joyeux",
  malicieux: "Malicieux",
  surpris: "Surpris",
  endormis: "Endormis",
  cils: "Avec cils",
  etoiles: "Étoiles",
} as const;
export const AVATAR_MOUTHS = {
  sourire: "Sourire",
  rire: "Grand rire",
  o: "Étonné",
  langue: "Langue",
  neutre: "Neutre",
  dents: "Dents de lapin",
  bisou: "Bisou",
} as const;
export const AVATAR_HATS = {
  aucun: "Aucun",
  casquette: "Casquette",
  couronne: "Couronne",
  pointu: "Chapeau pointu",
  bonnet: "Bonnet",
  noeud: "Nœud",
  feuille: "Feuille",
  haut: "Haut-de-forme",
  chat: "Oreilles de chat",
  cornes: "Petites cornes",
  helice: "Casquette à hélice",
  toque: "Toque de chef",
  sorcier: "Chapeau de sorcier",
  fleurs: "Couronne de fleurs",
  champignon: "Champignon",
  aureole: "Auréole",
} as const;
export const AVATAR_EXTRAS = { aucun: "Aucun", lunettes: "Lunettes", echarpe: "Écharpe", moustache: "Moustache", papillon: "Nœud papillon", cape: "Cape", medaille: "Médaille", ailes: "Ailes" } as const;
/** Pièces à débloquer avec les succès : jamais portées par un bot, ni tirées « au hasard ». */
export const REWARD_PIECES: ReadonlySet<string> = new Set(["helice", "toque", "sorcier", "fleurs", "champignon", "aureole", "medaille", "ailes"]);
/** Motif sur le corps (dans la couleur d'accent, ou plus clair pour le ventre). */
export const AVATAR_PATTERNS = { aucun: "Aucun", ventre: "Ventre clair", taches: "Taches", rayures: "Rayures" } as const;

export type AvatarShape = keyof typeof AVATAR_SHAPES;
export type AvatarEyes = keyof typeof AVATAR_EYES;
export type AvatarMouth = keyof typeof AVATAR_MOUTHS;
export type AvatarHat = keyof typeof AVATAR_HATS;
export type AvatarExtra = keyof typeof AVATAR_EXTRAS;
export type AvatarPattern = keyof typeof AVATAR_PATTERNS;

/** Une couleur d'avatar : un index dans AVATAR_COLORS, ou une couleur libre « #RRGGBB » (spectre). */
export type AvatarColor = number | string;

export interface Avatar {
  /** Couleur du corps. */
  body: AvatarColor;
  /** Couleur d'accent (chapeau, écharpe, motif…). */
  accent: AvatarColor;
  shape: AvatarShape;
  eyes: AvatarEyes;
  mouth: AvatarMouth;
  hat: AvatarHat;
  extra: AvatarExtra;
  /** Motif du corps (absent dans les anciens profils : « aucun »). */
  pattern?: AvatarPattern;
}

export const DEFAULT_AVATAR: Avatar = {
  body: 0,
  accent: 2,
  shape: "rond",
  eyes: "ronds",
  mouth: "sourire",
  hat: "aucun",
  extra: "aucun",
  pattern: "aucun",
};

const HEX = /^#[0-9a-f]{6}$/i;

/** Couleur hexadécimale (« #RRGGBB ») d'une couleur d'avatar. */
export function avatarHex(color: AvatarColor | undefined, fallback = "#999999"): string {
  if (typeof color === "string") return HEX.test(color) ? color.toUpperCase() : fallback;
  return typeof color === "number" ? (AVATAR_COLORS[color]?.hex ?? fallback) : fallback;
}

/** Teinte, saturation et luminosité (0-360, 0-100, 0-100) vers « #RRGGBB ». */
export function hslHex(h: number, s: number, l: number): string {
  const sat = s / 100, lig = l / 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = sat * Math.min(lig, 1 - lig);
  const f = (n: number) => Math.round(255 * (lig - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return `#${[f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** « #RRGGBB » vers teinte, saturation et luminosité. */
export function hexHsl(hex: string): { h: number; s: number; l: number } {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n >> 16) & 255) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  if (!d) return { h: 0, s: 0, l: Math.round(l * 100) };
  const s = d / (1 - Math.abs(2 * l - 1));
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return { h: Math.round((h * 60 + 360) % 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

const pickKey = <T extends Record<string, string>>(table: T, value: unknown, fallback: keyof T): keyof T =>
  typeof value === "string" && value in table ? (value as keyof T) : fallback;

const pickColor = (value: unknown, fallback: AvatarColor): AvatarColor =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value < AVATAR_COLORS.length
    ? value
    : typeof value === "string" && HEX.test(value)
      ? value.toUpperCase()
      : fallback;

/** Rend valide un avatar venu du réseau ou d'un fichier : toute valeur inconnue est remplacée. */
export function normalizeAvatar(raw: unknown): Avatar {
  const a = (raw && typeof raw === "object" ? raw : {}) as Partial<Record<keyof Avatar, unknown>>;
  return {
    body: pickColor(a.body, DEFAULT_AVATAR.body),
    accent: pickColor(a.accent, DEFAULT_AVATAR.accent),
    shape: pickKey(AVATAR_SHAPES, a.shape, DEFAULT_AVATAR.shape),
    eyes: pickKey(AVATAR_EYES, a.eyes, DEFAULT_AVATAR.eyes),
    mouth: pickKey(AVATAR_MOUTHS, a.mouth, DEFAULT_AVATAR.mouth),
    hat: pickKey(AVATAR_HATS, a.hat, DEFAULT_AVATAR.hat),
    extra: pickKey(AVATAR_EXTRAS, a.extra, DEFAULT_AVATAR.extra),
    pattern: pickKey(AVATAR_PATTERNS, a.pattern, "aucun"),
  };
}

const free = (table: object) => Object.keys(table).filter((k) => !REWARD_PIECES.has(k));

/** Avatar au hasard (bouton « Au hasard », bots). */
export function randomAvatar(random: () => number): Avatar {
  const one = <T,>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const body = Math.floor(random() * AVATAR_COLORS.length);
  let accent = Math.floor(random() * AVATAR_COLORS.length);
  if (accent === body) accent = (accent + 4) % AVATAR_COLORS.length;
  return {
    body,
    accent,
    shape: one(Object.keys(AVATAR_SHAPES) as AvatarShape[]),
    eyes: one(Object.keys(AVATAR_EYES) as AvatarEyes[]),
    mouth: one(Object.keys(AVATAR_MOUTHS) as AvatarMouth[]),
    hat: random() < 0.6 ? one(free(AVATAR_HATS) as AvatarHat[]) : "aucun",
    extra: random() < 0.4 ? one(free(AVATAR_EXTRAS) as AvatarExtra[]) : "aucun",
    pattern: random() < 0.35 ? one(Object.keys(AVATAR_PATTERNS) as AvatarPattern[]) : "aucun",
  };
}
