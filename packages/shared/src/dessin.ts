/** Mode « Gribouillis » : un joueur dessine un mot secret, les autres le devinent. */
import { normalizeWord } from "./partyModes.ts";

export const DESSIN_TOUR_CHOICES = [1, 2, 3] as const;

/** La feuille : 1000 × 750 unités, quel que soit l'écran. */
export const SHEET = { w: 1000, h: 750 } as const;
export const INK_COLORS = ["#1E2230", "#F0483E", "#F2902B", "#FFC83D", "#2DB866", "#5CC4F2", "#2F6BEF", "#9257E8", "#8A5530", "#F58AB8", "#9AA5B4", "#FFFFFF"] as const;
/** La gomme est un trait de la couleur de la feuille. */
export const INK_ERASER = INK_COLORS.length - 1;
export const INK_WIDTHS = [7, 16, 36] as const;
/** Limites d'un dessin (le serveur refuse le reste). */
export const INK_MAX_STROKES = 600;
export const INK_MAX_POINTS = 200;
export const INK_MAX_NUMBERS = 40_000;

export interface InkStroke {
  /** Couleur (indice dans INK_COLORS) et épaisseur (indice dans INK_WIDTHS). */
  c: number;
  w: number;
  /** Points à la suite : x1, y1, x2, y2… */
  p: number[];
}

/** Morceau de dessin : `strokes` remplace tout ce qui suit le trait n° `from` (annuler, effacer, compléter). */
export interface InkUpdate {
  ink: true;
  from: number;
  strokes: InkStroke[];
}

/** Vérifie un morceau de dessin venu du réseau. Renvoie une copie propre, ou null. */
export function cleanInk(raw: unknown, count: number): InkUpdate | null {
  const u = raw as Partial<InkUpdate> | null;
  if (!u || typeof u !== "object" || !Number.isInteger(u.from) || u.from! < 0 || u.from! > count || !Array.isArray(u.strokes) || u.strokes.length > 40) return null;
  if (u.from! + u.strokes.length > INK_MAX_STROKES) return null;
  const strokes: InkStroke[] = [];
  for (const s of u.strokes) {
    if (!s || typeof s !== "object" || !Number.isInteger(s.c) || s.c < 0 || s.c >= INK_COLORS.length || !Number.isInteger(s.w) || s.w < 0 || s.w >= INK_WIDTHS.length) return null;
    if (!Array.isArray(s.p) || s.p.length < 2 || s.p.length % 2 || s.p.length > INK_MAX_POINTS * 2) return null;
    if (!s.p.every((n) => typeof n === "number" && Number.isFinite(n))) return null;
    strokes.push({ c: s.c, w: s.w, p: s.p.map((n, i) => Math.round(Math.min(i % 2 ? SHEET.h : SHEET.w, Math.max(0, n)))) });
  }
  return { ink: true, from: u.from!, strokes };
}

export interface DessinState {
  turn: number;
  turns: number;
  drawer: string;
  phase: "choose" | "draw" | "reveal" | "done";
  endsAt: number | null;
  /** Le mot à trous : « _ a _ _ ». */
  mask: string;
  /** Le mot, à la révélation. */
  word: string | null;
  found: { id: string; points: number }[];
  /** Dernières propositions (fausses) des joueurs. */
  guesses: { n: number; id: string; text: string }[];
  /** Points du dessinateur pour ce tour, à la révélation. */
  drawerPoints: number;
  scores: Record<string, number>;
}

/** Forme de comparaison : sans accents, sans article, sans espaces ni tirets. */
function bare(text: string): string {
  return normalizeWord(text.replace(/[’']/g, " ").replace(/œ/gi, "oe"))
    .replace(/^(le|la|les|l|un|une|des|du|de la|de l) +/, "")
    .replace(/[^a-z0-9]/g, "");
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

/** Une proposition est-elle la bonne, presque la bonne (une lettre d'écart), ou fausse ? */
export function judgeGuess(guess: string, word: string): "ok" | "presque" | "non" {
  const g = bare(guess);
  const w = bare(word);
  if (!g) return "non";
  if (g === w || g === `${w}s` || `${g}s` === w) return "ok";
  return w.length >= 4 && distance(g, w) === 1 ? "presque" : "non";
}

/** Le mot à trous, avec les lettres déjà dévoilées. Les espaces et les tirets restent visibles. */
export function maskWord(word: string, shown: ReadonlySet<number>): string {
  return [...word].map((ch, i) => (/[\p{L}0-9]/u.test(ch) && !shown.has(i) ? "_" : ch)).join("");
}

/** Points de celui qui trouve : de 4 à 10 selon le temps restant (0 à 1), +2 pour le premier. */
export function guessPoints(left: number, first: boolean): number {
  return 4 + Math.round(6 * Math.min(1, Math.max(0, left))) + (first ? 2 : 0);
}
/** Points du dessinateur : jusqu'à 10 si tout le monde trouve. */
export function drawerPoints(found: number, guessers: number): number {
  return guessers ? Math.round((10 * found) / guessers) : 0;
}

// ───────────── Mots et croquis des bots ─────────────

const DARK = 0, RED = 1, ORANGE = 2, YELLOW = 3, GREEN = 4, SKY = 5, BLUE = 6, VIOLET = 7, BROWN = 8, PINK = 9, GREY = 10;

const line = (c: number, w: number, ...p: number[]): InkStroke => ({ c, w, p });
/** Arc d'ellipse, de l'angle a0 à a1 (en tours ; 0 = à droite, dans le sens des aiguilles d'une montre). */
const oval = (c: number, w: number, x: number, y: number, rx: number, ry: number, a0 = 0, a1 = 1): InkStroke => {
  const n = Math.max(6, Math.round(28 * Math.abs(a1 - a0)));
  return { c, w, p: Array.from({ length: n + 1 }, (_, i) => (a0 + ((a1 - a0) * i) / n) * Math.PI * 2).flatMap((a) => [Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry)]) };
};
const dot = (c: number, w: number, x: number, y: number): InkStroke => ({ c, w, p: [x, y, x + 1, y + 1] });
const rect = (c: number, w: number, x: number, y: number, l: number, h: number) => line(c, w, x, y, x + l, y, x + l, y + h, x, y + h, x, y);
const rays = (c: number, x: number, y: number, r0: number, r1: number, n: number) =>
  Array.from({ length: n }, (_, i) => (i / n) * Math.PI * 2).map((a) => line(c, 1, Math.round(x + Math.cos(a) * r0), Math.round(y + Math.sin(a) * r0), Math.round(x + Math.cos(a) * r1), Math.round(y + Math.sin(a) * r1)));

/** Croquis que les bots savent faire. */
export const SKETCHES: Record<string, InkStroke[]> = {
  "soleil": [oval(YELLOW, 1, 500, 375, 130, 130), ...rays(ORANGE, 500, 375, 170, 260, 10), dot(DARK, 1, 455, 345), dot(DARK, 1, 545, 345), oval(DARK, 0, 500, 385, 60, 45, 0.05, 0.45)],
  "maison": [rect(BROWN, 1, 300, 350, 400, 300), line(RED, 1, 260, 360, 500, 150, 740, 360), rect(DARK, 0, 450, 480, 100, 170), rect(BLUE, 0, 335, 410, 80, 80), rect(BLUE, 0, 585, 410, 80, 80), line(DARK, 1, 620, 245, 620, 170, 670, 170, 670, 290)],
  "arbre": [line(BROWN, 1, 450, 680, 465, 430), line(BROWN, 1, 550, 680, 535, 430), oval(GREEN, 1, 400, 330, 120, 100), oval(GREEN, 1, 600, 330, 120, 100), oval(GREEN, 1, 500, 220, 140, 110), dot(RED, 1, 420, 330), dot(RED, 1, 560, 260), dot(RED, 1, 610, 360)],
  "chat": [oval(DARK, 1, 500, 390, 170, 150), line(DARK, 1, 355, 310, 350, 170, 450, 250), line(DARK, 1, 645, 310, 650, 170, 550, 250), oval(GREEN, 1, 435, 360, 20, 28), oval(GREEN, 1, 565, 360, 20, 28), line(PINK, 1, 485, 420, 515, 420, 500, 438, 485, 420), oval(DARK, 0, 475, 440, 26, 22, 0, 0.5), oval(DARK, 0, 525, 440, 26, 22, 0, 0.5), line(DARK, 0, 410, 420, 270, 395), line(DARK, 0, 410, 440, 270, 455), line(DARK, 0, 590, 420, 730, 395), line(DARK, 0, 590, 440, 730, 455)],
  "poisson": [oval(ORANGE, 1, 460, 375, 220, 130), line(ORANGE, 1, 670, 375, 820, 260, 800, 375, 820, 490, 670, 375), oval(DARK, 0, 340, 340, 24, 24), dot(DARK, 1, 338, 342), oval(DARK, 0, 290, 420, 50, 30, 0, 0.3), oval(RED, 0, 420, 375, 50, 90, 0.8, 1.2), oval(RED, 0, 510, 375, 50, 90, 0.8, 1.2)],
  "fleur": [oval(PINK, 1, 500, 160, 55, 65), oval(PINK, 1, 610, 240, 65, 55), oval(PINK, 1, 565, 360, 60, 60), oval(PINK, 1, 435, 360, 60, 60), oval(PINK, 1, 390, 240, 65, 55), oval(YELLOW, 1, 500, 265, 48, 48), line(GREEN, 1, 500, 420, 490, 700), oval(GREEN, 1, 570, 570, 75, 32)],
  "voiture": [line(RED, 1, 180, 520, 180, 410, 330, 390, 420, 270, 640, 270, 730, 390, 830, 410, 830, 520, 180, 520), line(BLUE, 0, 370, 385, 440, 300, 520, 300, 520, 385, 370, 385), line(BLUE, 0, 545, 385, 545, 300, 625, 300, 685, 385, 545, 385), oval(DARK, 1, 320, 530, 65, 65), oval(DARK, 1, 690, 530, 65, 65), dot(YELLOW, 2, 815, 440)],
  "bateau": [line(BROWN, 1, 220, 480, 780, 480, 680, 610, 320, 610, 220, 480), line(BROWN, 1, 490, 480, 490, 130), line(RED, 1, 510, 150, 730, 440, 510, 440, 510, 150), line(GREY, 1, 470, 200, 300, 440, 470, 440, 470, 200), line(BLUE, 1, 100, 650, 180, 625, 260, 650, 340, 625, 420, 650, 500, 625, 580, 650, 660, 625, 740, 650, 820, 625, 900, 650)],
  "pomme": [oval(RED, 1, 430, 410, 130, 160), oval(RED, 1, 570, 410, 130, 160), line(BROWN, 1, 500, 280, 510, 170), oval(GREEN, 1, 580, 190, 65, 30)],
  "banane": [oval(YELLOW, 1, 500, 200, 300, 330, 0.06, 0.45), oval(YELLOW, 1, 500, 170, 260, 230, 0.08, 0.44), line(YELLOW, 1, 215, 302, 258, 255), line(YELLOW, 1, 779, 321, 728, 281), line(BROWN, 1, 760, 295, 800, 240)],
  "étoile": [line(YELLOW, 1, 500, 110, 570, 300, 770, 305, 612, 430, 668, 625, 500, 510, 332, 625, 388, 430, 230, 305, 430, 300, 500, 110)],
  "cœur": [oval(RED, 1, 410, 290, 100, 95, 0.45, 1), oval(RED, 1, 590, 290, 100, 95, 0.5, 1.05), line(RED, 1, 312, 315, 340, 420, 500, 620, 660, 420, 688, 315)],
  "bonhomme de neige": [oval(SKY, 1, 500, 560, 150, 130), oval(SKY, 1, 500, 350, 105, 95), oval(SKY, 1, 500, 200, 72, 68), dot(DARK, 1, 475, 185), dot(DARK, 1, 525, 185), line(ORANGE, 1, 500, 205, 580, 220, 500, 222), line(DARK, 1, 420, 140, 580, 140), rect(DARK, 1, 450, 50, 100, 88), dot(DARK, 1, 500, 330), dot(DARK, 1, 500, 380), line(BROWN, 1, 395, 350, 260, 270), line(BROWN, 1, 605, 350, 740, 270)],
  "parapluie": [oval(VIOLET, 1, 500, 340, 270, 200, 0.5, 1), oval(VIOLET, 1, 320, 345, 90, 40, 0.5, 1), oval(VIOLET, 1, 500, 345, 90, 40, 0.5, 1), oval(VIOLET, 1, 680, 345, 90, 40, 0.5, 1), line(BROWN, 1, 500, 130, 500, 610), oval(BROWN, 1, 460, 610, 40, 45, 0, 0.5)],
  "lune": [oval(YELLOW, 1, 480, 375, 220, 220, 0.15, 0.85), oval(YELLOW, 1, 590, 375, 160, 180, 0.22, 0.78), dot(ORANGE, 1, 760, 200), dot(ORANGE, 1, 820, 420), dot(ORANGE, 1, 700, 330)],
  "glace": [line(BROWN, 1, 380, 370, 500, 680, 620, 370, 380, 370), line(BROWN, 0, 420, 470, 560, 380), line(BROWN, 0, 455, 560, 600, 430), oval(PINK, 1, 430, 300, 85, 80), oval(SKY, 1, 570, 300, 85, 80), oval(YELLOW, 1, 500, 190, 85, 80), dot(RED, 2, 500, 95)],
  "lunettes": [oval(DARK, 1, 340, 380, 130, 110), oval(DARK, 1, 660, 380, 130, 110), oval(DARK, 1, 500, 370, 38, 30, 0.5, 1), line(DARK, 1, 212, 360, 120, 300), line(DARK, 1, 788, 360, 880, 300)],
  "escargot": [oval(ORANGE, 1, 460, 380, 150, 150), oval(ORANGE, 1, 470, 390, 95, 95), oval(ORANGE, 1, 478, 398, 42, 42), line(GREEN, 1, 230, 560, 700, 560, 780, 520, 790, 400, 720, 380, 690, 450, 610, 500), line(GREEN, 1, 740, 385, 720, 290), line(GREEN, 1, 775, 390, 800, 295), dot(DARK, 1, 720, 285), dot(DARK, 1, 800, 290)],
  "papillon": [line(DARK, 2, 500, 250, 500, 520), oval(VIOLET, 1, 370, 290, 130, 110), oval(VIOLET, 1, 630, 290, 130, 110), oval(PINK, 1, 400, 480, 95, 85), oval(PINK, 1, 600, 480, 95, 85), line(DARK, 0, 495, 240, 440, 140), line(DARK, 0, 505, 240, 560, 140), dot(YELLOW, 1, 370, 290), dot(YELLOW, 1, 630, 290)],
  "fusée": [line(GREY, 1, 420, 560, 420, 300, 500, 120, 580, 300, 580, 560, 420, 560), oval(BLUE, 1, 500, 330, 42, 42), line(RED, 1, 420, 440, 330, 580, 420, 560), line(RED, 1, 580, 440, 670, 580, 580, 560), line(ORANGE, 1, 440, 575, 460, 680, 500, 610, 540, 680, 560, 575), dot(YELLOW, 1, 200, 180), dot(YELLOW, 1, 800, 250), dot(YELLOW, 1, 250, 420)],
  "montagne": [line(GREY, 1, 120, 620, 380, 200, 560, 480), line(GREY, 1, 460, 620, 680, 290, 880, 620), line(SKY, 1, 310, 312, 350, 350, 385, 310, 420, 350, 450, 310), line(SKY, 1, 625, 375, 660, 405, 690, 375, 735, 385), line(GREEN, 1, 80, 625, 920, 625), oval(YELLOW, 1, 800, 150, 55, 55)],
  "clé": [oval(YELLOW, 1, 290, 375, 110, 110), oval(YELLOW, 1, 290, 375, 50, 50), line(YELLOW, 1, 400, 375, 800, 375), line(YELLOW, 1, 790, 375, 790, 470), line(YELLOW, 1, 710, 375, 710, 450), line(YELLOW, 1, 640, 375, 640, 440)],
  "horloge": [oval(DARK, 1, 500, 375, 240, 240), dot(DARK, 2, 500, 375), line(DARK, 1, 500, 375, 500, 210), line(RED, 1, 500, 375, 620, 440), line(DARK, 1, 500, 150, 500, 175), line(DARK, 1, 500, 575, 500, 600), line(DARK, 1, 275, 375, 300, 375), line(DARK, 1, 700, 375, 725, 375)],
  "ballon": [oval(RED, 1, 500, 290, 150, 180), line(RED, 1, 480, 470, 520, 470, 500, 450), line(DARK, 0, 500, 472, 530, 540, 480, 610, 510, 700), oval(PINK, 0, 440, 230, 30, 50, 0.45, 0.8)],
  "champignon": [oval(RED, 1, 500, 340, 240, 200, 0.5, 1), line(RED, 1, 260, 340, 740, 340), line(BROWN, 1, 430, 345, 415, 600, 585, 600, 570, 345), oval(PINK, 1, 400, 260, 36, 32), oval(PINK, 1, 560, 220, 40, 34), oval(PINK, 1, 640, 295, 26, 22), line(GREEN, 1, 300, 610, 700, 610)],
  "cactus": [line(GREEN, 1, 450, 650, 450, 220, 480, 170, 520, 170, 550, 220, 550, 650), line(GREEN, 1, 450, 470, 330, 470, 330, 320, 375, 320, 375, 420, 450, 420), line(GREEN, 1, 550, 420, 670, 420, 670, 260, 625, 260, 625, 370, 550, 370), line(BROWN, 1, 390, 650, 610, 650, 580, 730, 420, 730, 390, 650), line(DARK, 0, 490, 260, 505, 245), line(DARK, 0, 500, 360, 515, 345), line(DARK, 0, 490, 460, 505, 445), dot(PINK, 2, 500, 155)],
  "pizza": [oval(BROWN, 2, 500, 375, 250, 250), oval(YELLOW, 1, 500, 375, 215, 215), oval(RED, 1, 420, 290, 36, 36), oval(RED, 1, 590, 310, 36, 36), oval(RED, 1, 440, 470, 36, 36), oval(RED, 1, 580, 480, 36, 36), line(DARK, 0, 500, 130, 500, 620), line(DARK, 0, 255, 375, 745, 375), dot(GREEN, 1, 510, 400), dot(GREEN, 1, 370, 390)],
  "araignée": [oval(DARK, 1, 500, 430, 100, 85), oval(DARK, 1, 500, 310, 55, 48), line(DARK, 0, 500, 260, 500, 20), ...[-1, 1].flatMap((s) => [[330, 250], [390, 330], [450, 520], [490, 620]].map(([y, z], i) => line(DARK, 0, 500 + s * 85, 370 + i * 34, 500 + s * 210, y!, 500 + s * 290, z! + 60))), dot(RED, 1, 480, 300), dot(RED, 1, 520, 300)],
  "chapeau": [oval(DARK, 1, 500, 540, 300, 60), line(DARK, 1, 340, 530, 350, 230), line(DARK, 1, 660, 530, 650, 230), oval(DARK, 1, 500, 230, 150, 35), line(RED, 2, 345, 470, 500, 495, 655, 470)],
  "gâteau": [rect(PINK, 1, 260, 420, 480, 210), line(BROWN, 1, 260, 480, 320, 520, 380, 480, 440, 520, 500, 480, 560, 520, 620, 480, 680, 520, 740, 480), line(SKY, 1, 380, 415, 380, 300), line(SKY, 1, 500, 415, 500, 300), line(SKY, 1, 620, 415, 620, 300), oval(ORANGE, 1, 380, 265, 12, 25), oval(ORANGE, 1, 500, 265, 12, 25), oval(ORANGE, 1, 620, 265, 12, 25), line(DARK, 1, 200, 640, 800, 640)],
  "arc-en-ciel": [oval(RED, 1, 500, 560, 380, 380, 0.5, 1), oval(ORANGE, 1, 500, 560, 345, 345, 0.5, 1), oval(YELLOW, 1, 500, 560, 310, 310, 0.5, 1), oval(GREEN, 1, 500, 560, 275, 275, 0.5, 1), oval(BLUE, 1, 500, 560, 240, 240, 0.5, 1), oval(VIOLET, 1, 500, 560, 205, 205, 0.5, 1), oval(GREY, 1, 170, 590, 100, 50), oval(GREY, 1, 830, 590, 100, 50)],
  "robot": [rect(GREY, 1, 380, 130, 240, 180), dot(RED, 2, 445, 205), dot(RED, 2, 555, 205), line(DARK, 1, 440, 265, 560, 265), line(DARK, 1, 500, 130, 500, 70), dot(YELLOW, 2, 500, 60), rect(GREY, 1, 350, 340, 300, 230), line(DARK, 1, 350, 380, 230, 470), line(DARK, 1, 650, 380, 770, 470), rect(DARK, 1, 390, 575, 60, 110), rect(DARK, 1, 550, 575, 60, 110), oval(GREEN, 1, 500, 440, 35, 35)],
  "vélo": [oval(DARK, 1, 290, 500, 130, 130), oval(DARK, 1, 710, 500, 130, 130), line(RED, 1, 290, 500, 410, 310, 630, 310, 500, 500, 290, 500), line(RED, 1, 500, 500, 390, 270), line(RED, 1, 710, 500, 620, 250), line(DARK, 1, 345, 265, 435, 265), line(DARK, 1, 570, 245, 640, 235, 665, 275), oval(DARK, 0, 500, 500, 28, 28)],
  "tortue": [oval(GREEN, 1, 470, 440, 220, 170, 0.5, 1), line(GREEN, 1, 250, 440, 690, 440), oval(GREEN, 1, 760, 400, 62, 50), dot(DARK, 1, 780, 388), line(BROWN, 1, 320, 445, 310, 530, 370, 530, 380, 445), line(BROWN, 1, 560, 445, 560, 530, 620, 530, 625, 445), line(BROWN, 0, 380, 330, 470, 380, 560, 330), line(BROWN, 0, 470, 380, 470, 440), line(GREEN, 1, 250, 435, 195, 460)],
  "moulin": [line(BROWN, 1, 400, 660, 440, 330, 560, 330, 600, 660, 400, 660), line(RED, 1, 425, 330, 500, 230, 575, 330), rect(DARK, 0, 465, 560, 70, 100), line(GREY, 1, 500, 310, 700, 130), line(GREY, 1, 500, 310, 300, 130), line(GREY, 1, 500, 310, 700, 490), line(GREY, 1, 500, 310, 300, 490), line(GREEN, 1, 200, 665, 800, 665)],
  "fantôme": [oval(GREY, 1, 500, 320, 170, 190, 0.5, 1), line(GREY, 1, 330, 320, 330, 620, 387, 560, 443, 620, 500, 560, 557, 620, 613, 560, 670, 620, 670, 320), oval(DARK, 1, 440, 310, 22, 34), oval(DARK, 1, 560, 310, 22, 34), oval(DARK, 1, 500, 420, 30, 40)],
  "échelle": [line(BROWN, 1, 400, 90, 360, 690), line(BROWN, 1, 600, 90, 640, 690), ...Array.from({ length: 7 }, (_, i) => line(BROWN, 1, 393 - i * 5, 170 + i * 75, 607 + i * 5, 170 + i * 75))],
  "bougie": [rect(PINK, 1, 430, 300, 140, 330), line(DARK, 0, 500, 300, 500, 250), oval(ORANGE, 1, 500, 185, 32, 62), oval(YELLOW, 1, 500, 200, 14, 30), oval(BROWN, 1, 500, 640, 170, 35), oval(BROWN, 1, 700, 630, 40, 35)],
};

/** Mots proposés aux joueurs : tous ont un nom connu et se dessinent. */
export const DRAW_WORDS: string[] = [
  ...Object.keys(SKETCHES),
  "chien", "lapin", "éléphant", "girafe", "serpent", "crocodile", "pieuvre", "hérisson", "pingouin", "dinosaure", "dragon", "licorne", "baleine", "requin", "abeille", "coccinelle", "grenouille", "hibou", "mouton", "vache",
  "avion", "hélicoptère", "train", "tracteur", "sous-marin", "montgolfière", "trottinette", "camion de pompiers", "ambulance", "pont", "phare", "château", "igloo", "tente", "cabane", "pyramide", "volcan", "île déserte", "désert", "cascade",
  "carotte", "fraise", "ananas", "citrouille", "hamburger", "frites", "crêpe", "œuf au plat", "fromage", "sucette", "sandwich", "pastèque", "cerise", "raisin", "baguette", "croissant",
  "guitare", "piano", "tambour", "trompette", "télévision", "téléphone", "ordinateur", "appareil photo", "ampoule", "ciseaux", "marteau", "brosse à dents", "fourchette", "livre", "crayon", "sac à dos", "valise", "chaussette", "botte", "couronne", "bague", "cravate", "écharpe", "réveil",
  "pirate", "sorcière", "roi", "clown", "vampire", "sirène", "ninja", "astronaute", "chevalier", "extraterrestre", "épouvantail", "momie", "magicien", "facteur", "coiffeur",
  "football", "tennis", "ski", "pêche", "plongée", "camping", "anniversaire", "mariage", "orage", "tempête", "feu d'artifice", "manège", "toboggan", "balançoire", "trampoline", "piscine", "trésor", "carte au trésor", "labyrinthe", "toile d'araignée",
  "tour Eiffel", "statue", "fontaine", "parachute", "boussole", "loupe", "aimant", "sablier", "cerf-volant", "boomerang", "dentiste", "barbe", "moustache", "squelette", "robinet", "aquarium", "nid", "planète", "extincteur", "feu de camp",
];
