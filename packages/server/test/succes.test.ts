import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AVATAR_EXTRAS, AVATAR_HATS, DEFAULT_AVATAR, REWARD_PIECES, SUCCES, allowedAvatar, createRng, emptyStats, randomAvatar, succesDone } from "@rzparty/shared";
import alunissage from "@rzparty/minigames/src/alunissage/server.ts";
import escargots from "@rzparty/minigames/src/escargots/server.ts";
import { ProfileStore } from "../src/profiles/ProfileStore.ts";
import { MiniGameRunner } from "../src/game/MiniGameRunner.ts";

let dir: string;
beforeEach(() => (dir = mkdtempSync(join(tmpdir(), "rz-succes-"))));
afterEach(() => (vi.useRealTimers(), rmSync(dir, { recursive: true, force: true })));
const open = () => new ProfileStore(dir, { log: () => {}, saveDelayMs: 0 });

describe("succès", () => {
  it("chaque récompense existe, et n'est donnée que par un succès", () => {
    const pieces = SUCCES.flatMap((s) => (s.reward ? [s.reward.value] : []));
    expect(new Set(pieces)).toEqual(new Set(REWARD_PIECES));
    expect(pieces.length).toBe(REWARD_PIECES.size);
    for (const s of SUCCES) {
      if (s.reward) expect(Object.keys(s.reward.slot === "hat" ? AVATAR_HATS : AVATAR_EXTRAS)).toContain(s.reward.value);
      expect(succesDone(s, emptyStats()), s.id).toBe(false);
    }
    expect(new Set(SUCCES.map((s) => s.id)).size).toBe(SUCCES.length);
    // Jamais tirées au hasard : ni bots, ni bouton « Au hasard ».
    const rng = createRng(3);
    for (let k = 0; k < 500; k++) {
      const a = randomAvatar(rng);
      expect(allowedAvatar(a)).toEqual(a);
    }
  });

  it("une pièce verrouillée est retirée, puis acceptée une fois gagnée", () => {
    const store = open();
    const { token, profile } = store.create("Zoé", { ...DEFAULT_AVATAR, hat: "helice", extra: "ailes" });
    expect(profile.avatar).toMatchObject({ hat: "aucun", extra: "aucun" });
    expect(store.update(token, { avatar: { ...DEFAULT_AVATAR, hat: "helice" } }).avatar.hat).toBe("aucun");
    expect(store.recordGame(profile.id, false, { mode: "quiz" })).toEqual(["premiere"]);
    expect(store.update(token, { avatar: { ...DEFAULT_AVATAR, hat: "helice", extra: "cape" } }).avatar).toMatchObject({ hat: "helice", extra: "cape" });
    store.resetStats(profile.id);
    expect(store.get(profile.id)!.avatar).toMatchObject({ hat: "aucun", extra: "cape" });
    store.flush();
  });

  it("annonce chaque succès une seule fois : séries, manches, modes et soirées", () => {
    const store = open();
    const { profile } = store.create("Léo", DEFAULT_AVATAR);
    for (let k = 0; k < 10; k++) store.recordRound(profile.id, { miniGameId: `jeu${k}`, won: true, records: {}, definitions: [] });
    expect(store.recordGame(profile.id, true, { mode: "quiz" })).toEqual(["premiere", "victoire", "curieux"]);
    expect(store.recordGame(profile.id, true, { mode: "quiz" })).toEqual([]);
    expect(store.recordGame(profile.id, true, { mode: "mots", party: "gagne" })).toEqual(["serie", "fetard", "roi"]);
    expect(store.recordGame(profile.id, false, { mode: "roue" })).toEqual([]);
    expect(store.get(profile.id)!.stats).toMatchObject({ streak: 0, bestStreak: 3, parties: 1, partiesWon: 1, modes: { quiz: 2, mots: 1, roue: 1 } });
    store.flush();
    // Rechargé depuis le disque : rien n'est annoncé une deuxième fois.
    const again = open();
    expect(again.recordGame(profile.id, true, { mode: "roue" })).toEqual([]);
    again.flush();
  });

  it("reprend un profil d'avant les succès", () => {
    const store = open();
    const { profile } = store.create("Ana", DEFAULT_AVATAR);
    store.flush();
    // Un ancien fichier n'a pas les nouveaux champs : on le simule, puis on vérifie que tout se complète.
    const file = join(dir, "profiles.json");
    const data = JSON.parse(readFileSync(file, "utf8"));
    for (const k of ["modes", "streak", "bestStreak", "parties", "partiesWon"]) delete data.profiles[0].stats[k];
    delete data.profiles[0].succes;
    writeFileSync(file, JSON.stringify(data));
    const again = open();
    expect(again.get(profile.id)!.stats).toEqual(emptyStats());
    expect(again.recordGame(profile.id, true, { mode: "quiz" })).toContain("premiere");
    again.flush();
  });
});

/** Moyenne d'un bot seul contre son double, selon la difficulté. */
async function average(module: any, difficulty: "facile" | "difficile", read: (state: any, id: string) => number): Promise<number> {
  let sum = 0;
  const runs = 40;
  for (let seed = 1; seed <= runs; seed++) {
    let state: any;
    const profile = { personality: "equilibre", difficulty } as never;
    const runner = new MiniGameRunner({ module, players: [{ id: "a", name: "A", color: 0 }, { id: "b", name: "B", color: 1 }], bots: new Map([["a", profile], ["b", profile]]), random: createRng(seed), now: () => Date.now(), publish: (s) => (state = s), sendTo: () => {} });
    runner.start();
    await vi.advanceTimersByTimeAsync((module.definition.durationSec + 5) * 1000);
    sum += read(state, "a") + read(state, "b");
  }
  return sum / runs / 2;
}

describe("bots corrigés", () => {
  it("à l'Alunissage, « difficile » se pose mieux que « facile »", async () => {
    vi.useFakeTimers();
    const score = (s: any, id: string) => s.scores?.[id] ?? s.best?.[id] ?? s.results?.[id]?.points ?? 0;
    const easy = await average(alunissage, "facile", score);
    const hard = await average(alunissage, "difficile", score);
    expect(hard).toBeGreaterThan(easy);
  }, 60_000);
  it("à la Course d'escargots, « difficile » arrive avant « facile »", async () => {
    vi.useFakeTimers();
    const time = (s: any, id: string) => s.finished?.[id] ?? s.times?.[id] ?? 26_000;
    const easy = await average(escargots, "facile", time);
    const hard = await average(escargots, "difficile", time);
    expect(hard).toBeLessThan(easy);
  }, 60_000);
});
