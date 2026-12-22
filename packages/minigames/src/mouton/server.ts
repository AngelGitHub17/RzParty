import { gaussian, shuffled } from "@rzparty/shared";
import { botSkill, defineMiniGame, rankBy, tipCheater } from "../contract.ts";
import { definition } from "./definition.ts";
import { MOUTON_ASK_MS, MOUTON_BLOCK_MS, MOUTON_POINTS, MOUTON_REVEAL_MS, MOUTON_ROUNDS, ODDITIES, type MoutonInput, type MoutonState } from "./types.ts";

export default defineMiniGame<MoutonState, null, MoutonInput>({
  definition,

  create(ctx) {
    const ids = ctx.players.map((p) => p.id);
    const state: MoutonState = { round: 0, phase: "ask", phaseEndsAt: 0, cols: 3, rows: 3, oddity: "chapeau", odd: 0, correct: [], blocked: {}, scores: Object.fromEntries(ids.map((id) => [id, 0])) };
    const deck = shuffled(ctx.random, [...ODDITIES]);
    const publish = () => ctx.publish(structuredClone(state));

    const next = () => {
      const r = MOUTON_ROUNDS[state.round];
      if (!r) {
        state.phase = "done";
        publish();
        return ctx.finish(rankBy(ids, (id) => id, (a, b) => state.scores[b]! - state.scores[a]!));
      }
      state.round++;
      Object.assign(state, { ...r, phase: "ask", phaseEndsAt: ctx.now() + MOUTON_ASK_MS, oddity: deck[(state.round - 1) % deck.length]!, odd: Math.floor(ctx.random() * r.cols * r.rows), correct: [], blocked: {} });
      publish();
      tipCheater(ctx, `Rangée ${Math.floor(state.odd / r.cols) + 1}, colonne ${(state.odd % r.cols) + 1}`);
      const round = state.round;
      ctx.schedule(MOUTON_ASK_MS, () => round === state.round && reveal());
    };

    const reveal = () => {
      if (state.phase !== "ask") return;
      state.phase = "reveal";
      state.phaseEndsAt = ctx.now() + MOUTON_REVEAL_MS;
      publish();
      ctx.schedule(MOUTON_REVEAL_MS, next);
    };

    return {
      start: next,
      input(playerId, raw) {
        const input = raw as Partial<MoutonInput> | null;
        if (state.phase !== "ask" || !ids.includes(playerId) || !input || input.round !== state.round || state.correct.includes(playerId)) return;
        if (ctx.now() < (state.blocked[playerId] ?? 0)) return;
        if (typeof input.pick !== "number" || !Number.isInteger(input.pick) || input.pick < 0 || input.pick >= state.cols * state.rows) return;
        if (input.pick === state.odd) {
          state.scores[playerId]! += MOUTON_POINTS[Math.min(state.correct.length, 2)]!;
          state.correct.push(playerId);
        } else state.blocked[playerId] = ctx.now() + MOUTON_BLOCK_MS;
        publish();
        if (state.correct.length === ids.length) ctx.schedule(400, reveal);
      },
    };
  },

  bot(ctx) {
    const skill = botSkill(ctx.profile);
    let played = 0;
    return {
      onState(state) {
        if (state.phase !== "ask" || played === state.round) return;
        played = state.round;
        const { round, odd } = state;
        const cells = state.cols * state.rows;
        // Le temps de balayer le troupeau du regard.
        const wait = Math.max(900, gaussian(ctx.random, (1100 + cells * 150) / skill.speed, 500 + cells * 35 + skill.chaos * 1200));
        if (ctx.random() > skill.accuracy) {
          ctx.schedule(wait * 0.7, () => ctx.send({ round, pick: (odd + 1 + Math.floor(ctx.random() * (cells - 1))) % cells }));
          ctx.schedule(wait * 0.7 + MOUTON_BLOCK_MS + 700, () => ctx.send({ round, pick: odd }));
        } else ctx.schedule(wait, () => ctx.send({ round, pick: odd }));
      },
    };
  },
});
