import { shuffled } from "@rzparty/shared";
import { botSkill, defineMiniGame, rankBy } from "../contract.ts";
import { definition } from "./definition.ts";
import { TRESOR_PICK_MS, TRESOR_REVEAL_MS, TRESOR_ROUNDS, TRESOR_VALUES, shareOut, type TresorInput, type TresorState } from "./types.ts";

export default defineMiniGame<TresorState, null, TresorInput>({
  definition,

  create(ctx) {
    const ids = ctx.players.map((p) => p.id);
    const state: TresorState = { round: 0, phase: "pick", phaseEndsAt: 0, chests: [], chosen: [], picks: null, gains: {}, scores: Object.fromEntries(ids.map((id) => [id, 0])) };
    let picks: Record<string, number> = {};
    const publish = () => ctx.publish(structuredClone(state));

    const next = () => {
      if (state.round >= TRESOR_ROUNDS) {
        state.phase = "done";
        publish();
        return ctx.finish(rankBy(ids, (id) => id, (a, b) => state.scores[b]! - state.scores[a]!));
      }
      state.round++;
      picks = {};
      Object.assign(state, { phase: "pick", phaseEndsAt: ctx.now() + TRESOR_PICK_MS, chests: shuffled(ctx.random, [...TRESOR_VALUES]), chosen: [], picks: null, gains: {} });
      publish();
      const round = state.round;
      ctx.schedule(TRESOR_PICK_MS, () => round === state.round && reveal());
    };

    const reveal = () => {
      if (state.phase !== "pick") return;
      state.phase = "reveal";
      state.picks = { ...picks };
      state.gains = shareOut(state.chests, picks);
      for (const [id, n] of Object.entries(state.gains)) state.scores[id]! += n;
      state.phaseEndsAt = ctx.now() + TRESOR_REVEAL_MS;
      publish();
      ctx.schedule(TRESOR_REVEAL_MS, next);
    };

    return {
      start: next,
      input(playerId, raw) {
        const input = raw as Partial<TresorInput> | null;
        if (state.phase !== "pick" || !ids.includes(playerId) || !input || input.round !== state.round || playerId in picks) return;
        if (typeof input.pick !== "number" || !Number.isInteger(input.pick) || input.pick < 0 || input.pick >= state.chests.length) return;
        picks[playerId] = input.pick;
        state.chosen.push(playerId);
        publish();
        if (state.chosen.length === ids.length) ctx.schedule(500, reveal);
      },
    };
  },

  bot(ctx) {
    const skill = botSkill(ctx.profile);
    let played = 0;
    return {
      onState(state) {
        if (state.phase !== "pick" || played === state.round) return;
        played = state.round;
        const round = state.round;
        // Plus un coffre est plein, plus il attire de monde : les bots malins mélangent davantage leurs choix.
        const taste = 1.6 - skill.accuracy * 0.7 + (ctx.random() - 0.5) * skill.chaos;
        const weights = state.chests.map((v) => Math.max(0.1, v) ** Math.max(0.3, taste));
        let left = ctx.random() * weights.reduce((a, b) => a + b, 0);
        const pick = Math.max(0, weights.findIndex((w) => (left -= w) <= 0));
        ctx.schedule(900 + ctx.random() * 3200, () => ctx.send({ round, pick }));
      },
    };
  },
});
