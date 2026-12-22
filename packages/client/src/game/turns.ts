import type { GameSnapshot } from "@rzparty/shared";

/**
 * Est-ce que le jeu attend une action de ce joueur, hors mini-jeu ? Renvoie une clé qui change à chaque
 * nouvelle attente (pour ne prévenir qu'une fois), ou null.
 */
export function waitingFor(game: GameSnapshot, me: string): string | null {
  switch (game.stage) {
    case "board": {
      const t = game.board?.turn;
      return t?.playerId === me && ["roll", "choose", "shop", "duel"].includes(t.phase) ? `board:${game.board!.boardRound}` : null;
    }
    case "ile": {
      const t = game.ile?.turn;
      return t?.playerId === me && ["roll", "gate", "choose"].includes(t.phase) ? `ile:${game.ile!.round}` : null;
    }
    case "globe":
      return game.globe?.turn?.playerId === me ? `globe:${game.globe.round}` : null;
    case "wheel":
      return game.wheel?.turn?.playerId === me ? `wheel:${game.wheel.round}` : null;
    case "kermesse": {
      const k = game.kermesse;
      if (k?.auction && !k.auction.result && !k.auction.done.includes(me)) return `enchere:${k.auction.cell}:${k.round}`;
      return k?.turn?.playerId === me && ["roll", "buy", "upgrade", "buyout", "duel"].includes(k.turn.phase) ? `kermesse:${k.round}` : null;
    }
    case "dessin": {
      const d = game.dessin;
      return d?.drawer === me && (d.phase === "choose" || d.phase === "draw") ? `dessin:${d.turn}` : null;
    }
    default:
      return null;
  }
}
