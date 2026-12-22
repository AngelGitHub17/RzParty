import type { BoardPrivate, ItemId } from "@rzparty/shared";
import { socket } from "../net/connection.ts";

/**
 * Objets du joueur de cet appareil (secrets : le serveur ne les envoie qu'à lui).
 * Gardés ici car ils peuvent arriver avant l'affichage du plateau (reconnexion).
 */
let items: ItemId[] = [];
/** Mode « L'intrus » : c'est moi qui triche à cette manche. */
let intruder = false;
/** Gribouillis et Baratin : ce que je suis seul à savoir. */
let secret: BoardPrivate["secret"];
const listeners = new Set<(items: ItemId[]) => void>();

socket.on("board:private", (data) => {
  items = Array.isArray(data?.items) ? data.items : [];
  intruder = data?.intrus === true;
  secret = data?.secret;
  for (const fn of listeners) fn(items);
});
socket.on("room:state", (room) => {
  // Nouvelle partie ou retour au salon : on oublie les objets de la partie précédente.
  if (!room.game?.board && items.length) items = [];
  if (room.game?.mode !== "intrus") intruder = false;
  if (room.game?.mode !== "dessin" && room.game?.mode !== "baratin") secret = undefined;
});

export function amIntruder(): boolean {
  return intruder;
}

/** Mon secret pour ce tour (null si on n'en a pas, ou s'il date d'un autre tour). */
export function mySecret(round: number): NonNullable<BoardPrivate["secret"]> | null {
  return secret?.round === round ? secret : null;
}

export function myItems(): ItemId[] {
  return items;
}

export function onMyItems(fn: (items: ItemId[]) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
