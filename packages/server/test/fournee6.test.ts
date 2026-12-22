import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  BARATIN_FACTS,
  DRAW_WORDS,
  INK_MAX_POINTS,
  INK_MAX_STROKES,
  SHEET,
  SKETCHES,
  cleanInk,
  createRng,
  drawerPoints,
  guessPoints,
  hasBannedWord,
  judgeGuess,
  maskWord,
  sameAnswer,
  type BoardPrivate,
  type GameModeId,
  type InkUpdate,
  type RoomSettings,
} from "@rzparty/shared";
import baguette from "@rzparty/minigames/src/baguette/server.ts";
import { PARTS, cutScore } from "@rzparty/minigames/src/baguette/types.ts";
import gobelets from "@rzparty/minigames/src/gobelets/server.ts";
import { cupsAt, follow } from "@rzparty/minigames/src/gobelets/types.ts";
import mouton from "@rzparty/minigames/src/mouton/server.ts";
import { MOUTON_BLOCK_MS } from "@rzparty/minigames/src/mouton/types.ts";
import tresor from "@rzparty/minigames/src/tresor/server.ts";
import { shareOut } from "@rzparty/minigames/src/tresor/types.ts";
import { MiniGameRunner } from "../src/game/MiniGameRunner.ts";
import { RoomManager } from "../src/rooms/RoomManager.ts";
import { DESSIN_TIMINGS } from "../src/game/modes/dessin.ts";
import { BARATIN_TIMINGS } from "../src/game/modes/baratin.ts";
import { getMode } from "../src/modes/registry.ts";
import type { Room } from "../src/rooms/Room.ts";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function runner(module: any, seed = 5) {
  const states: any[] = [];
  const r = new MiniGameRunner({
    module,
    players: [{ id: "a", name: "A", color: 0 }, { id: "b", name: "B", color: 1 }],
    bots: new Map(),
    random: createRng(seed),
    now: () => Date.now(),
    publish: (s) => states.push(s),
    sendTo: () => {},
  });
  r.start();
  return { r, last: () => states.at(-1) };
}

describe("fournée 6 : mini-jeux", () => {
  it("Gobelets : l'animation finit là où est la balle, et le premier gagne un point de plus", async () => {
    const swaps: [number, number][] = [[0, 2], [1, 2], [0, 1]];
    const end = cupsAt(3, swaps, 500, 1500);
    for (let c = 0; c < 3; c++) expect(end[c]).toEqual({ x: follow(c, swaps), z: 0 });
    const { r, last } = runner(gobelets);
    // Avant la fin du mélange, on ne peut pas répondre.
    r.input("a", { round: 1, pick: 0 });
    while (last().phase !== "ask") await vi.advanceTimersByTimeAsync(100);
    const right = follow(last().start, last().swaps);
    r.input("a", { round: 1, pick: right });
    r.input("b", { round: 1, pick: right });
    expect(last().scores).toEqual({ a: 3, b: 2 });
    await vi.advanceTimersByTimeAsync(500);
    expect(last()).toMatchObject({ phase: "reveal", answer: right });
  });

  it("Partage du trésor : un coffre se divise, et les choix restent secrets jusqu'à la révélation", async () => {
    expect(shareOut([12, 9, 7], { a: 0, b: 0, c: 2, d: 0 })).toEqual({ a: 4, b: 4, c: 7, d: 4 });
    const { r, last } = runner(tresor);
    r.input("a", { round: 1, pick: 1 });
    expect(last()).toMatchObject({ chosen: ["a"], picks: null });
    r.input("a", { round: 1, pick: 2 });
    r.input("b", { round: 1, pick: 1 });
    await vi.advanceTimersByTimeAsync(600);
    expect(last().picks).toEqual({ a: 1, b: 1 });
    expect(last().gains.a).toBe(Math.floor(last().chests[1] / 2));
  });

  it("Coupe juste : 20 points pile au bon endroit", async () => {
    expect(cutScore(0.25, 0.25)).toBe(20);
    expect(cutScore(0.3, 0.25)).toBe(15);
    expect(cutScore(0.9, 0.25)).toBe(0);
    const { r, last } = runner(baguette);
    const target = PARTS[last().part]!.value;
    r.input("a", { round: 1, at: target });
    r.input("b", { round: 1, at: 7 });
    expect(last().cut).toEqual(["a"]);
    expect(last().cuts).toBeNull();
    await vi.advanceTimersByTimeAsync(12_100);
    expect(last().scores).toEqual({ a: 20, b: 0 });
  });

  it("Drôle de mouton : une erreur bloque un instant, puis on peut réessayer", async () => {
    const { r, last } = runner(mouton);
    const { odd } = last();
    r.input("a", { round: 1, pick: (odd + 1) % 9 });
    r.input("a", { round: 1, pick: odd });
    expect(last().correct).toEqual([]);
    r.input("b", { round: 1, pick: odd });
    await vi.advanceTimersByTimeAsync(MOUTON_BLOCK_MS + 10);
    r.input("a", { round: 1, pick: odd });
    expect(last().scores).toEqual({ a: 2, b: 3 });
  });
});

function setup(mode: GameModeId, settings: Partial<RoomSettings>, bots: number, friend = false) {
  const events = { changed: vi.fn(), closed: vi.fn(), detached: vi.fn() };
  const manager = new RoomManager({ chefGrace: 1e4, lobbySeatHold: 1e4, roomIdle: 1e6 }, events, () => ["survie", mode] as GameModeId[]);
  const seat = manager.createIndividualRoom("chef", "Chef");
  if (friend) manager.join("ami", seat.code, "Ami");
  for (let i = 0; i < bots; i++) manager.addBot("chef", (["agressif", "glitch", "equilibre", "lent-precis"] as const)[i % 4]!);
  manager.updateSettings("chef", { mode, ...settings });
  const secrets: Record<string, BoardPrivate> = {};
  const inks: { round: number; ink: InkUpdate }[] = [];
  const room = manager.startGame("chef", (r: Room) =>
    getMode(mode)!.create({
      room: r,
      changed: () => {},
      publishMiniGame: (round, ink) => inks.push({ round, ink: ink as InkUpdate }),
      sendPrivate: () => {},
      sendBoardPrivate: (id, data) => (secrets[id] = data),
      random: createRng(11),
      now: () => Date.now(),
    }),
  );
  manager.watchRoom("tv", seat.code);
  const ids = room.players.filter((p) => !p.isBot).map((p) => p.id);
  return { manager, room, secrets, inks, chef: ids[0]!, ami: ids[1]!, snap: () => room.game!.snapshot() };
}

describe("Gribouillis", () => {
  it("mots, croquis et propositions", () => {
    expect(new Set(DRAW_WORDS).size).toBe(DRAW_WORDS.length);
    for (const w of DRAW_WORDS) expect(hasBannedWord(w), w).toBe(false);
    // Les croquis des bots respectent les mêmes limites que les joueurs, et tiennent sur la feuille.
    for (const [word, strokes] of Object.entries(SKETCHES)) {
      strokes.forEach((s, i) => expect(cleanInk({ from: i, strokes: [s] }, i)?.strokes[0]!.p, word).toEqual(s.p.map((n, k) => Math.min(k % 2 ? SHEET.h : SHEET.w, Math.max(0, n)))));
      expect(strokes.every((s) => s.p.every((n, k) => n >= 0 && n <= (k % 2 ? SHEET.h : SHEET.w))), word).toBe(true);
    }
    expect(judgeGuess("un ÉLÉPHANT", "éléphant")).toBe("ok");
    expect(judgeGuess("chats", "chat")).toBe("ok");
    expect(judgeGuess("cerf volant", "cerf-volant")).toBe("ok");
    expect(judgeGuess("oeuf au plat", "œuf au plat")).toBe("ok");
    expect(judgeGuess("feu d’artifice", "feu d'artifice")).toBe("ok");
    expect(judgeGuess("elefant", "éléphant")).toBe("non");
    expect(judgeGuess("éléfhant", "éléphant")).toBe("presque");
    expect(judgeGuess("roi", "roue")).not.toBe("ok");
    expect(judgeGuess("", "roi")).toBe("non");
    expect(maskWord("feu d'artifice", new Set([0]))).toBe("f__ _'________");
    expect(guessPoints(1, true)).toBe(12);
    expect(guessPoints(0, false)).toBe(4);
    expect(drawerPoints(3, 3)).toBe(10);
    expect(drawerPoints(0, 0)).toBe(0);
  });

  it("refuse les dessins trafiqués", () => {
    const s = { c: 0, w: 0, p: [1, 2] };
    expect(cleanInk({ from: 0, strokes: [{ ...s, p: [-50, 9999.4] }] }, 0)?.strokes[0]!.p).toEqual([0, SHEET.h]);
    for (const bad of [null, {}, { from: 1, strokes: [s] }, { from: -1, strokes: [] }, { from: 0, strokes: [{ ...s, c: 99 }] }, { from: 0, strokes: [{ ...s, p: [1] }] }, { from: 0, strokes: [{ ...s, p: [1, NaN] }] }, { from: 0, strokes: [{ ...s, p: Array(INK_MAX_POINTS * 2 + 2).fill(1) }] }, { from: 0, strokes: "x" }]) expect(cleanInk(bad, 0)).toBeNull();
    expect(cleanInk({ from: INK_MAX_STROKES, strokes: [s] }, INK_MAX_STROKES)).toBeNull();
  });

  it("un tour complet : le mot reste secret, le dessin circule, les points tombent", async () => {
    const { room, secrets, inks, chef, ami, snap } = setup("dessin", { dessin: { tours: 1 } }, 0, true);
    const game = room.game!;
    const d = () => snap().dessin!;
    const drawer = d().drawer;
    const other = drawer === chef ? ami : chef;
    const words = secrets[drawer]!.secret!.words!;
    expect(words).toHaveLength(3);
    expect(game.boardPrivate!(other)!.secret).toBeUndefined();
    expect(() => game.action(other, { type: "word", word: words[0] })).toThrow();
    game.action(drawer, { type: "word", word: words[1] });
    expect(secrets[drawer]!.secret!.word).toBe(words[1]);
    expect(JSON.stringify(snap())).not.toContain(words[1]!);
    // Seul le dessinateur dessine.
    const stroke = { c: 1, w: 1, p: [10, 10, 50, 50] };
    const before = inks.length;
    game.input(other, d().turn, { from: 0, strokes: [stroke] });
    game.input(drawer, d().turn + 1, { from: 0, strokes: [stroke] });
    expect(inks).toHaveLength(before);
    game.input(drawer, d().turn, { from: 0, strokes: [stroke, stroke] });
    game.input(drawer, d().turn, { from: 1, strokes: [] });
    expect((game.replay(null)!.state as InkUpdate).strokes).toEqual([stroke]);
    // Le dessinateur ne peut pas souffler, les autres proposent.
    expect(() => game.action(drawer, { type: "guess", text: words[1] })).toThrow();
    expect(() => game.action(other, { type: "guess", text: "merde" })).toThrow(/gros mots/);
    game.action(other, { type: "guess", text: "zzzz" });
    expect(d().guesses.at(-1)).toMatchObject({ id: other, text: "zzzz" });
    game.action(other, { type: "guess", text: words[1] });
    expect(d()).toMatchObject({ phase: "reveal", word: words[1], drawerPoints: 10, scores: { [other]: 12, [drawer]: 10 } });
    await vi.advanceTimersByTimeAsync(DESSIN_TIMINGS.reveal + 10);
    expect(d()).toMatchObject({ turn: 2, drawer: other, found: [], guesses: [] });
    expect((game.replay(null)!.state as InkUpdate).strokes).toEqual([]);
    game.dispose();
  });

  it("une partie de bots va au podium, et les bots dessinent", async () => {
    const { room, inks, snap } = setup("dessin", { dessin: { tours: 1 } }, 4);
    await vi.advanceTimersByTimeAsync(5 * (DESSIN_TIMINGS.choose + DESSIN_TIMINGS.draw + DESSIN_TIMINGS.reveal));
    expect(snap().stage).toBe("podium");
    expect(inks.length).toBeGreaterThan(100);
    expect(snap().standings.some((s) => s.score > 0)).toBe(true);
    room.game!.dispose();
  });

  it("le dessinateur part : on passe au suivant", () => {
    const { manager, chef, snap } = setup("dessin", { dessin: { tours: 2 } }, 2, true);
    const first = snap().dessin!;
    if (first.drawer !== chef) manager.kick("chef", first.drawer);
    else manager.leave("chef");
    expect(snap().dessin!.drawer).not.toBe(first.drawer);
    expect(snap().dessin!.turn).toBe(2);
  });
});

describe("Baratin", () => {
  it("les questions sont complètes et les fausses réponses vraiment fausses", () => {
    expect(BARATIN_FACTS.length).toBeGreaterThanOrEqual(40);
    for (const f of BARATIN_FACTS) {
      expect(f.text.split("…"), f.text).toHaveLength(2);
      expect(f.fakes.length, f.text).toBeGreaterThanOrEqual(7);
      const all = [f.truth, ...f.fakes];
      for (const t of all) expect(hasBannedWord(t), t).toBe(false);
      all.forEach((a, i) => all.slice(i + 1).forEach((b) => expect(sameAnswer(a, b), `${a} / ${b}`).toBe(false)));
      for (const t of f.also ?? []) for (const fake of f.fakes) expect(sameAnswer(t, fake), `${t} / ${fake}`).toBe(false);
    }
    expect(sameAnswer("Des LAPINS !", "lapin")).toBe(true);
    expect(sameAnswer("L'elfe", "les elfes")).toBe(true);
  });

  it("écrire, voter, compter les points", async () => {
    const { room, secrets, chef, ami, snap } = setup("baratin", { baratin: { rounds: 5 } }, 0, true);
    const game = room.game!;
    const b = () => snap().baratin!;
    const fact = BARATIN_FACTS.find((f) => f.text === b().text)!;
    expect(() => game.action(chef, { type: "word", word: fact.truth.toUpperCase() })).toThrow(/vraie réponse/);
    expect(() => game.action(chef, { type: "word", word: " !! " })).toThrow();
    game.action(chef, { type: "word", word: "mon gros mensonge." });
    expect(JSON.stringify(b())).not.toContain("mensonge");
    game.action(ami, { type: "word", word: "autre bobard" });
    await vi.advanceTimersByTimeAsync(800);
    expect(b().phase).toBe("vote");
    // Au moins 4 réponses, rien qui trahisse la vraie ni les auteurs.
    expect(b().options.length).toBe(4);
    expect(b().options.every((o) => Object.keys(o).join() === "text")).toBe(true);
    const texts = b().options.map((o) => o.text);
    const lie = texts.indexOf("Mon gros mensonge");
    expect(secrets[chef]!.secret!.mine).toBe(lie);
    expect(() => game.action(chef, { type: "answer", option: lie })).toThrow(/propre réponse/);
    game.action(ami, { type: "answer", option: lie });
    game.action(chef, { type: "answer", option: texts.findIndex((t) => t.toLowerCase() === fact.truth.toLowerCase()) });
    await vi.advanceTimersByTimeAsync(800);
    expect(b()).toMatchObject({ phase: "reveal", gains: { [chef]: 3 }, scores: { [chef]: 3, [ami]: 0 } });
    expect(b().options[lie]).toMatchObject({ truth: false, authors: [chef], voters: [ami] });
    await vi.advanceTimersByTimeAsync(BARATIN_TIMINGS.reveal);
    expect(b()).toMatchObject({ round: 2, phase: "write", options: [] });
    game.dispose();
  });

  it("une partie avec 7 bots et un joueur muet va au podium", async () => {
    const { room, snap } = setup("baratin", { baratin: { rounds: 5 } }, 7);
    await vi.advanceTimersByTimeAsync(5 * (BARATIN_TIMINGS.write + BARATIN_TIMINGS.vote + BARATIN_TIMINGS.reveal) + 1000);
    expect(snap().stage).toBe("podium");
    expect(snap().standings.some((s) => s.score > 0)).toBe(true);
    room.game!.dispose();
  });
});
