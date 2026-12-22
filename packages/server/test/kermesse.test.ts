import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  KERMESSE_ALLEYS,
  KERMESSE_CARDS,
  KERMESSE_CELLS,
  KERMESSE_RESCUE,
  KERMESSE_START_CASH,
  applySettingsPatch,
  createRng,
  defaultSettings,
  kermesseAlleyCells,
  kermesseBuyoutPrice,
  kermesseRent,
  kermesseUpgradable,
  kermesseValue,
  type GameModeId,
  type KermesseAuction,
  type KermessePawn,
  type KermesseStands,
  type KermesseTurn,
} from "@rzparty/shared";
import { RoomManager } from "../src/rooms/RoomManager.ts";
import { KermesseGame } from "../src/game/modes/kermesse.ts";
import type { Room } from "../src/rooms/Room.ts";

const timings = { chefGrace: 10_000, lobbySeatHold: 90_000, roomIdle: 300_000 };

interface Inside {
  pawns: Map<string, KermessePawn>;
  cash: Map<string, number>;
  stands: KermesseStands;
  turn: KermesseTurn | null;
  auction: KermesseAuction | null;
  pot: number;
  order: string[];
  land(id: string): void;
  beginTurn(id: string): void;
  pay(from: string, to: string | null, amount: number): string;
  getLost(id: string): void;
  action(id: string, a: unknown): void;
  dispose(): void;
  start(): void;
}

function setup(seed: number, bots = 3, rounds = 8) {
  const events = { changed: vi.fn(), closed: vi.fn(), detached: vi.fn() };
  const manager = new RoomManager(timings, events, () => ["survie", "kermesse"] as GameModeId[]);
  const seat = manager.createIndividualRoom("chef", "Chef");
  const kinds = ["agressif", "glitch", "equilibre", "lent-precis"] as const;
  for (let i = 0; i < bots; i++) manager.addBot("chef", kinds[i % 4]!);
  manager.updateSettings("chef", { mode: "kermesse", kermesse: { rounds } });
  const room = manager.startGame("chef", (r: Room) =>
    new KermesseGame({ room: r, changed: () => events.changed(r.code), publishMiniGame: () => {}, sendPrivate: () => {}, random: createRng(seed), now: () => Date.now() }),
  );
  // Un écran regarde : le salon n'est pas fermé quand le chef se déconnecte.
  manager.watchRoom("tv", seat.code);
  const chef = room.players.find((p) => !p.isBot)!.id;
  const bot = room.players.find((p) => p.isBot)!.id;
  return { manager, room, chef, bot, game: room.game as unknown as Inside };
}

describe("mode La Grande Kermesse", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("le plateau : 28 cases, 6 allées de 3 stands, prix qui montent, coins à leur place", () => {
    expect(KERMESSE_CELLS).toHaveLength(28);
    expect([0, 7, 14, 21].map((i) => KERMESSE_CELLS[i]!.kind)).toEqual(["entree", "labyrinthe", "fontaine", "clown"]);
    KERMESSE_ALLEYS.forEach((_, a) => expect(kermesseAlleyCells(a)).toHaveLength(3));
    const prices = KERMESSE_CELLS.filter((c) => c.kind === "stand").map((c) => c.price!);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);
    // Les cartes qui envoient quelque part visent la bonne case.
    for (const c of KERMESSE_CARDS) if (c.effect.type === "goto") expect(c.text).toContain(KERMESSE_CELLS[c.effect.cell]!.name);
  });

  it("les prix : allée complète, agrandissements, petits trains, rachat", () => {
    const stands: KermesseStands = { 1: { owner: "a", level: 0 }, 2: { owner: "a", level: 0 } };
    const alone = kermesseRent(stands, 1);
    expect(kermesseUpgradable(stands, "a", 1000)).toEqual([]);
    stands[3] = { owner: "a", level: 0 };
    expect(kermesseRent(stands, 1)).toBeGreaterThan(alone);
    expect(kermesseUpgradable(stands, "a", 1000)).toEqual([1, 2, 3]);
    let before = 0;
    for (let level = 0; level <= 3; level++) {
      stands[1] = { owner: "a", level };
      expect(kermesseRent(stands, 1)).toBeGreaterThan(before);
      before = kermesseRent(stands, 1);
      expect(kermesseBuyoutPrice(stands, 1)).toBe(level === 3 ? null : kermesseValue(stands, 1) * 2);
    }
    stands[5] = { owner: "a", level: 0 };
    expect(kermesseRent(stands, 5)).toBe(40);
    stands[19] = { owner: "a", level: 0 };
    expect(kermesseRent(stands, 5)).toBe(100);
  });

  it("réglages : seules les valeurs proposées passent", () => {
    const s = applySettingsPatch(defaultSettings(), { kermesse: { rounds: 9999, auctions: "oui" } });
    expect(s.kermesse).toEqual({ rounds: 12, auctions: true });
    expect(applySettingsPatch(s, { kermesse: { rounds: 16, auctions: false } }).kermesse).toEqual({ rounds: 16, auctions: false });
  });

  for (const seed of [1, 5, 9, 23]) {
    it(`une partie de bots va au bout, sans tickets négatifs ni stand sans propriétaire (graine ${seed})`, async () => {
      const { manager, room } = setup(seed);
      manager.disconnect("chef");
      const phases = new Set<string>();
      let miniGames = 0;
      let lastRound = 0;
      for (let t = 0; t < 30000 && room.game!.snapshot().stage !== "podium"; t++) {
        await vi.advanceTimersByTimeAsync(200);
        const snap = room.game!.snapshot();
        const k = snap.kermesse!;
        if (k.turn) phases.add(k.turn.phase);
        if (snap.miniGame && snap.round !== lastRound) (miniGames++, (lastRound = snap.round));
        for (const id of k.order) {
          expect(k.cash[id]).toBeGreaterThanOrEqual(0);
          expect(k.wealth[id]).toBeGreaterThanOrEqual(k.cash[id]!);
        }
        for (const s of Object.values(k.stands)) {
          expect(k.order).toContain(s.owner);
          expect(s.level).toBeLessThanOrEqual(3);
        }
      }
      const snap = room.game!.snapshot();
      expect(snap.stage).toBe("podium");
      const best = Math.max(...snap.standings.map((s) => s.score));
      expect(snap.winners).toEqual(snap.standings.filter((s) => s.score === best).map((s) => s.playerId));
      expect(snap.kermesse!.round).toBe(8);
      expect(miniGames).toBeGreaterThanOrEqual(3);
      for (const p of ["roll", "move", "buy", "effect"]) expect(phases).toContain(p);
      room.game!.dispose();
    });
  }

  it("refuser un achat ouvre une enchère secrète ; la meilleure offre l'emporte", async () => {
    const { game, chef, bot } = setup(3, 1);
    game.beginTurn(chef);
    game.pawns.get(chef)!.cell = 1;
    game.land(chef);
    expect(game.turn!.phase).toBe("buy");
    game.action(chef, { type: "decline" });
    expect(game.turn!.phase).toBe("auction");
    expect(() => game.action(chef, { type: "bid", amount: 5 })).toThrow(/commence/);
    expect(() => game.action(chef, { type: "bid", amount: 99999 })).toThrow(/assez/);
    game.action(chef, { type: "bid", amount: 500 });
    expect(() => game.action(chef, { type: "bid", amount: 600 })).toThrow(/terminée/);
    // Les montants ne fuient pas : seulement qui a répondu.
    expect(JSON.stringify(game.auction)).not.toContain("500");
    await vi.advanceTimersByTimeAsync(4000);
    expect(game.stands[1]).toEqual({ owner: chef, level: 0 });
    expect(game.cash.get(chef)).toBe(KERMESSE_START_CASH - 500);
    expect(game.cash.get(bot)).toBe(KERMESSE_START_CASH);
    game.dispose();
  });

  it("dettes : on revend les stands les moins chers, puis coup de pouce si on est ruiné", () => {
    const { game, chef, bot } = setup(4, 1);
    game.cash.set(chef, 10);
    game.stands[1] = { owner: chef, level: 0 };
    game.stands[27] = { owner: chef, level: 0 };
    expect(game.pay(chef, bot, 30)).toMatch(/revendre/);
    expect(game.stands[1]).toBeUndefined();
    expect(game.stands[27]).toBeDefined();
    expect(game.cash.get(chef)).toBe(10);
    expect(game.pay(chef, bot, 5000)).toMatch(/Ruiné/);
    expect(game.stands[27]).toBeUndefined();
    expect(game.cash.get(chef)).toBe(KERMESSE_RESCUE);
    // Le créancier ne reçoit que ce qui a vraiment été payé.
    expect(game.cash.get(bot)).toBe(KERMESSE_START_CASH + 30 + 10 + 175);
    game.dispose();
  });

  it("Labyrinthe : sortie en payant ou avec le plan, et la fontaine récupère les tickets", () => {
    const { game, chef, bot } = setup(6, 1);
    game.getLost(chef);
    game.beginTurn(chef);
    expect(() => game.action(chef, { type: "exit", with: "plan" })).toThrow();
    game.action(chef, { type: "exit", with: "tickets" });
    expect(game.pawns.get(chef)!.lost).toBeNull();
    expect(game.pot).toBe(50);
    expect(game.turn!.phase).toBe("roll");
    expect(() => game.action(bot, { type: "roll" })).toThrow();
    game.pawns.get(chef)!.cell = 14;
    game.land(chef);
    expect(game.pot).toBe(0);
    expect(game.cash.get(chef)).toBe(KERMESSE_START_CASH);
    game.dispose();
  });

  it("agrandir demande l'allée complète ; racheter un stand paie son propriétaire", async () => {
    const { game, chef, bot } = setup(8, 1);
    game.stands[1] = { owner: chef, level: 0 };
    game.beginTurn(chef);
    expect(() => game.action(chef, { type: "upgrade", cell: 1 })).toThrow();
    game.stands[2] = { owner: chef, level: 0 };
    game.stands[3] = { owner: bot, level: 0 };
    game.pawns.get(chef)!.cell = 3;
    game.land(chef);
    await vi.advanceTimersByTimeAsync(3500);
    expect(game.turn!.phase).toBe("buyout");
    game.action(chef, { type: "accept" });
    expect(game.stands[3]!.owner).toBe(chef);
    expect(game.cash.get(bot)).toBeGreaterThan(KERMESSE_START_CASH + 160);
    game.beginTurn(chef);
    game.action(chef, { type: "upgrade", cell: 1 });
    expect(game.stands[1]!.level).toBe(1);
    game.dispose();
  });

  it("un joueur qui part libère ses stands et la partie continue", async () => {
    const { manager, room, game, bot } = setup(12, 3);
    game.stands[6] = { owner: bot, level: 2 };
    game.beginTurn(bot);
    (room.game as unknown as { playerRemoved(id: string): void }).playerRemoved(bot);
    expect(game.stands[6]).toBeUndefined();
    expect(game.order).not.toContain(bot);
    manager.disconnect("chef");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(game.turn).not.toBeNull();
    game.dispose();
  });
});
