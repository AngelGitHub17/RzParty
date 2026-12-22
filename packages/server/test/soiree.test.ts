import { describe, expect, it, vi } from "vitest";
import { SOIREE_MODES, SOIREE_QUICK, applySettingsPatch, cleanProgram, composeSoiree, createRng, defaultSettings, finalRanking, soireeChoices, soireePoints, type GameModeId, type GameSnapshot } from "@rzparty/shared";
import type { GameSession } from "../src/game/types.ts";
import { availableModes } from "../src/modes/registry.ts";
import { RoomManager } from "../src/rooms/RoomManager.ts";

const st = (playerId: string, score: number, lives = 0) => ({ playerId, score, lives, eliminated: false });
const snap = (mode: GameModeId, winners: string[], standings: GameSnapshot["standings"]) => ({ mode, winners, standings, board: null, stage: "podium" }) as unknown as GameSnapshot;

describe("soirée : règles", () => {
  it("classe selon le mode et partage les places à égalité", () => {
    expect(finalRanking(snap("quiz", ["a"], [st("a", 5), st("b", 2), st("c", 3), st("d", 2)]), "vies")).toEqual([["a"], ["c"], ["b", "d"]]);
    expect(finalRanking(snap("mots", ["a"], [st("a", 0), st("b", 3), st("c", 1)]), "vies")).toEqual([["a"], ["c"], ["b"]]);
    // Survie : éliminé plus tard = mieux classé.
    expect(finalRanking(snap("survie", ["a"], [st("a", 0, 2), st("b", 4), st("c", 7)]), "vies")).toEqual([["a"], ["c"], ["b"]]);
    expect(soireePoints([["a"], ["b", "c"], ["d"]], false)).toEqual({ a: 10, b: 7, c: 7, d: 4 });
    expect(soireePoints([["a"], ["b"]], true)).toEqual({ a: 20, b: 14 });
  });

  it("compose un programme varié et refuse les programmes bizarres", () => {
    const choices = soireeChoices(availableModes(), [{ isBot: false }, { isBot: true }]);
    expect(choices).not.toContain("cris");
    for (let seed = 1; seed < 40; seed++) {
      const p = composeSoiree(createRng(seed), 6, choices);
      expect(cleanProgram(p)).toEqual(p);
    }
    expect(composeSoiree(createRng(1), 4, choices, ["quiz"])[0]).toBe("quiz");
    for (const bad of [null, [], ["quiz", "quiz", "mots"], ["quiz", "mots", "bateau"], ["quiz", "mots", "zzz"], ["quiz", "mots"]]) expect(cleanProgram(bad)).toBeNull();
    // Chaque version courte est un réglage accepté.
    for (const mode of SOIREE_MODES) {
      const patch = SOIREE_QUICK[mode];
      if (!patch) continue;
      const long = applySettingsPatch(defaultSettings(), patch);
      expect(applySettingsPatch(long, patch)).toEqual(long);
      expect(JSON.stringify(long)).toContain(JSON.stringify(Object.values(patch)[0]).slice(1, -1).split(",").at(-1)!);
    }
  });
});

describe("soirée : déroulement", () => {
  function setup() {
    const events = { changed: vi.fn(), closed: vi.fn(), detached: vi.fn() };
    const manager = new RoomManager({ chefGrace: 1e4, lobbySeatHold: 1e4, roomIdle: 1e6 }, events, availableModes);
    const seat = manager.createIndividualRoom("chef", "Chef");
    manager.join("ami", seat.code, "Ami");
    manager.updateSettings("chef", { mode: "voyage", quiz: { rounds: 12 }, teams: 2 });
    const shot = () => manager.snapshot(seat.code)!;
    const [chef, ami] = shot().players.map((p) => p.id) as [string, string];
    let current = snap("quiz", [], []);
    const session = { start() {}, dispose() {}, playerRemoved() {}, snapshot: () => current } as unknown as GameSession;
    const play = () => manager.startGame("chef", () => session);
    const finish = (winner: string) => {
      current = snap(shot().settings.mode, [winner], [st(chef, winner === chef ? 9 : 1), st(ami, winner === ami ? 9 : 1)]);
      manager.scoreSoiree(manager.getRoom(seat.code)!);
    };
    return { manager, shot, chef, ami, play, finish };
  }

  it("enchaîne les modes, cumule les points, double la finale et rend les réglages", () => {
    const { manager, shot, chef, ami, play, finish } = setup();
    const before = shot().settings;
    expect(() => manager.startSoiree("ami", ["quiz", "roue", "survie"], true)).toThrow(/chef/);
    manager.startSoiree("chef", ["quiz", "roue", "survie"], true);
    expect(shot().settings).toMatchObject({ mode: "quiz", quiz: { rounds: 5 }, teams: 0 });
    play();
    expect(() => manager.nextSoireeStep("chef")).toThrow();
    finish(chef);
    finish(chef); // jamais compté deux fois
    expect(shot().soiree).toMatchObject({ step: 0, scored: true, done: false, points: { [chef]: 10, [ami]: 7 } });
    expect(() => manager.checkCanReplay("chef")).toThrow();
    expect(() => manager.nextSoireeStep("ami")).toThrow();
    manager.nextSoireeStep("chef");
    play();
    expect(shot()).toMatchObject({ settings: { mode: "roue", wheel: { rounds: 5 } }, soiree: { step: 1, scored: false, gains: {} } });
    finish(ami);
    manager.nextSoireeStep("chef");
    play();
    finish(ami);
    expect(shot().soiree).toMatchObject({ done: true, points: { [chef]: 31, [ami]: 37 } });
    expect(() => manager.nextSoireeStep("chef")).toThrow();
    manager.backToLobby("chef");
    expect(shot()).toMatchObject({ phase: "salon", soiree: null });
    expect(shot().settings).toEqual(before);
  });

  it("refuse un mode impossible et retire une étape devenue impossible", () => {
    const { manager, shot, chef, play, finish } = setup();
    manager.startSoiree("chef", ["quiz", "cris", "mots"], false);
    expect(shot().settings.quiz.rounds).toBe(12);
    play();
    finish(chef);
    // L'ami est remplacé par personne : à un seul joueur, on ne peut plus continuer.
    manager.leave("ami");
    expect(() => manager.nextSoireeStep("chef")).toThrow(/2 joueurs/);
    manager.backToLobby("chef");
    manager.addBot("chef", "equilibre");
    expect(() => manager.startSoiree("chef", ["quiz", "cris", "mots"], true)).toThrow(/téléphone/);
    expect(shot().soiree).toBeNull();
  });
});
