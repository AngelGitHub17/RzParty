/**
 * Le dessin en cours (mode « Gribouillis »). Il voyage à part de l'état du salon, morceau par morceau,
 * et peut arriver avant l'affichage de la feuille : on le garde ici.
 */
import { INK_COLORS, INK_WIDTHS, SHEET, type InkStroke, type InkUpdate } from "@rzparty/shared";
import { socket } from "../net/connection.ts";

export const ink = { turn: -1, strokes: [] as InkStroke[] };
/** Tour que CET appareil dessine : ses traits font foi, on n'écoute pas l'écho du serveur. */
let owned = -1;
let reconnected = false;
const listeners = new Set<(resend: boolean) => void>();

socket.on("connect", () => (reconnected = true));
socket.on("mg:state", ({ round, state }) => {
  const u = state as Partial<InkUpdate> | null;
  if (u?.ink !== true || !Array.isArray(u.strokes) || typeof u.from !== "number") return;
  if (round === owned && ink.turn === round) {
    // Après une coupure, des traits ont pu se perdre : le dessinateur renvoie sa feuille.
    if (reconnected) for (const fn of listeners) fn(true);
    reconnected = false;
    return;
  }
  reconnected = false;
  if (round !== ink.turn) ink.strokes = [];
  ink.turn = round;
  ink.strokes = [...ink.strokes.slice(0, u.from), ...u.strokes];
  for (const fn of listeners) fn(false);
});

/** `fn(true)` : il faut renvoyer toute la feuille au serveur. */
export function onInk(fn: (resend: boolean) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function ownInk(turn: number): void {
  owned = turn;
}

/** Dessine toute la feuille dans un canvas (rapport 4:3), en arrondissant les angles. */
export function paintInk(canvas: HTMLCanvasElement, strokes: InkStroke[]): void {
  const g = canvas.getContext("2d");
  if (!g) return;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = "#ffffff";
  g.fillRect(0, 0, canvas.width, canvas.height);
  const k = canvas.width / SHEET.w;
  g.setTransform(k, 0, 0, k, 0, 0);
  g.lineCap = "round";
  g.lineJoin = "round";
  for (const { c, w, p } of strokes) {
    g.strokeStyle = INK_COLORS[c] ?? INK_COLORS[0];
    g.lineWidth = INK_WIDTHS[w] ?? INK_WIDTHS[0];
    g.beginPath();
    g.moveTo(p[0]!, p[1]!);
    if (p.length === 2) g.lineTo(p[0]! + 0.1, p[1]!);
    for (let i = 2; i < p.length - 2; i += 2) {
      const [px, py, x, y, nx, ny] = [p[i - 2]!, p[i - 1]!, p[i]!, p[i + 1]!, p[i + 2]!, p[i + 3]!];
      // Entre deux longs segments, c'est un vrai coin : on ne l'arrondit pas.
      if (Math.min(Math.hypot(x - px, y - py), Math.hypot(nx - x, ny - y)) > 60) g.lineTo(x, y);
      else g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
    }
    if (p.length > 2) g.lineTo(p[p.length - 2]!, p[p.length - 1]!);
    g.stroke();
  }
}
