import { existsSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { GAME_MODES, MODE_GUIDE, MODE_ORDER, REACTIONS, modeNeeds, type GameModeId } from "@rzparty/shared";
import { availableModes } from "../src/modes/registry.ts";
import { RoomManager } from "../src/rooms/RoomManager.ts";
import type { GameSession } from "../src/game/types.ts";

describe("guide des modes", () => {
  it("chaque mode a sa fiche, son image et sa place dans la galerie", () => {
    const all = Object.keys(GAME_MODES).sort();
    expect([...MODE_ORDER].sort()).toEqual(all);
    expect(availableModes().sort()).toEqual(all);
    for (const id of MODE_ORDER) {
      expect(MODE_GUIDE[id].steps).toHaveLength(3);
      const art = id === "survie" ? "tremplin" : id;
      expect(existsSync(new URL(`../../client/public/site/${art}.webp`, import.meta.url)), `image de ${id}`).toBe(true);
    }
    expect(new Set(REACTIONS).size).toBe(REACTIONS.length);
  });

  it("dit ce qui manque aux joueurs présents", () => {
    const human = { isBot: false };
    const bot = { isBot: true };
    expect(modeNeeds("cris", [human, bot, bot])).toMatch(/2 joueurs/);
    expect(modeNeeds("cris", [human, human])).toBeNull();
    expect(modeNeeds("defis", [human, human])).toMatch(/bot/);
    expect(modeNeeds("solo", [human, bot])).toBeNull();
    expect(modeNeeds("kermesse", [human, bot])).toBeNull();
  });
});

describe("revanche", () => {
  it("seulement au podium, et seulement pour le chef", () => {
    const events = { changed: vi.fn(), closed: vi.fn(), detached: vi.fn() };
    const manager = new RoomManager({ chefGrace: 1e4, lobbySeatHold: 1e4, roomIdle: 1e5 }, events, () => ["survie"] as GameModeId[]);
    const seat = manager.createIndividualRoom("chef", "Chef");
    manager.join("ami", seat.code, "Ami");
    let stage = "play";
    const session = { start() {}, dispose() {}, snapshot: () => ({ stage }) } as unknown as GameSession;
    expect(() => manager.checkCanReplay("chef")).toThrow();
    manager.startGame("chef", () => session);
    expect(() => manager.checkCanReplay("chef")).toThrow();
    stage = "podium";
    expect(() => manager.checkCanReplay("ami")).toThrow(/chef/);
    expect(() => manager.checkCanReplay("chef")).not.toThrow();
    manager.backToLobby("chef");
    expect(manager.startGame("chef", () => session).phase).toBe("partie");
    expect(manager.seatOf("ami")).toMatchObject({ code: seat.code });
    expect(manager.seatOf("inconnu")).toBeNull();
  });
});
