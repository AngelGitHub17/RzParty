import { gaussian, shuffled } from "@rzparty/shared";
import { botSkill, defineMiniGame, rankBy } from "../contract.ts";
import { definition } from "./definition.ts";
import { BAGUETTE_CUT_MS, BAGUETTE_REVEAL_MS, BAGUETTE_ROUNDS, PARTS, cutScore, type BaguetteInput, type BaguetteState } from "./types.ts";

export default defineMiniGame<BaguetteState, null, BaguetteInput>({
  definition,

  create(ctx) {
    const ids = ctx.players.map((p) => p.id);
    const state: BaguetteState = { round: 0, phase: "cut", phaseEndsAt: 0, part: 0, length: 1, shift: 0, knife: 0.5, cut: [], cuts: null, gains: {}, scores: Object.fromEntries(ids.map((id) => [id, 0])) };
    const deck = shuffled(ctx.random, PARTS.map((_, i) => i));
    /** Précision de chaque coupe (en %), pour le record. */
    const precision: Record<string, number[]> = Object.fromEntries(ids.map((id) => [id, []]));
    let cuts: Record<string, number> = {};
    const publish = () => ctx.publish(structuredClone(state));

    const next = () => {
      if (state.round >= BAGUETTE_ROUNDS) {
        state.phase = "done";
        publish();
        const done = ids.filter((id) => precision[id]!.length === BAGUETTE_ROUNDS);
        return ctx.finish(
          rankBy(ids, (id) => id, (a, b) => state.scores[b]! - state.scores[a]!),
          Object.fromEntries(done.map((id) => [id, { precision: Math.round((precision[id]!.reduce((a, b) => a + b, 0) / BAGUETTE_ROUNDS) * 10) / 10 }])),
        );
      }
      state.round++;
      cuts = {};
      Object.assign(state, {
        phase: "cut",
        phaseEndsAt: ctx.now() + BAGUETTE_CUT_MS,
        part: deck[state.round - 1]!,
        length: 0.7 + ctx.random() * 0.3,
        shift: ctx.random() * 2 - 1,
        knife: 0.15 + ctx.random() * 0.7,
        cut: [],
        cuts: null,
        gains: {},
      });
      publish();
      const round = state.round;
      ctx.schedule(BAGUETTE_CUT_MS, () => round === state.round && reveal());
    };

    const reveal = () => {
      if (state.phase !== "cut") return;
      const target = PARTS[state.part]!.value;
      state.phase = "reveal";
      state.cuts = { ...cuts };
      state.gains = {};
      for (const [id, at] of Object.entries(cuts)) {
        state.gains[id] = cutScore(at, target);
        state.scores[id]! += state.gains[id]!;
        precision[id]!.push(100 - Math.abs(at - target) * 100);
      }
      state.phaseEndsAt = ctx.now() + BAGUETTE_REVEAL_MS;
      publish();
      ctx.schedule(BAGUETTE_REVEAL_MS, next);
    };

    return {
      start: next,
      input(playerId, raw) {
        const input = raw as Partial<BaguetteInput> | null;
        if (state.phase !== "cut" || !ids.includes(playerId) || !input || input.round !== state.round || playerId in cuts) return;
        if (typeof input.at !== "number" || !(input.at >= 0 && input.at <= 1)) return;
        cuts[playerId] = input.at;
        state.cut.push(playerId);
        publish();
        if (state.cut.length === ids.length) ctx.schedule(500, reveal);
      },
    };
  },

  bot(ctx) {
    const skill = botSkill(ctx.profile);
    let played = 0;
    return {
      onState(state) {
        if (state.phase !== "cut" || played === state.round) return;
        played = state.round;
        const round = state.round;
        // Un œil moyen se trompe de 3 à 6 points de pourcentage.
        const spread = 0.015 + (1 - skill.accuracy) * 0.2 + skill.chaos * 0.04;
        const at = Math.min(1, Math.max(0, gaussian(ctx.random, PARTS[state.part]!.value, spread)));
        ctx.schedule(1800 + ctx.random() * (4500 / skill.speed), () => ctx.send({ round, at }));
      },
    };
  },
});
