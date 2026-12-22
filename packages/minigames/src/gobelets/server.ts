import { gaussian } from "@rzparty/shared";
import { botSkill, defineMiniGame, rankBy, tipCheater } from "../contract.ts";
import { definition } from "./definition.ts";
import { GOBELETS_ASK_MS, GOBELETS_POINTS, GOBELETS_REVEAL_MS, GOBELETS_ROUNDS, GOBELETS_SHOW_MS, follow, type GobeletsInput, type GobeletsState } from "./types.ts";

export default defineMiniGame<GobeletsState, null, GobeletsInput>({
  definition,

  create(ctx) {
    const ids = ctx.players.map((p) => p.id);
    const state: GobeletsState = { round: 0, phase: "show", phaseEndsAt: 0, cups: 3, start: 0, swaps: [], swapMs: 600, shuffleAt: 0, answer: null, correct: [], wrong: [], scores: Object.fromEntries(ids.map((id) => [id, 0])) };
    let answer = 0;
    const publish = () => ctx.publish(structuredClone(state));

    const next = () => {
      const r = GOBELETS_ROUNDS[state.round];
      if (!r) {
        state.phase = "done";
        publish();
        return ctx.finish(rankBy(ids, (id) => id, (a, b) => state.scores[b]! - state.scores[a]!));
      }
      state.round++;
      const swaps: [number, number][] = [];
      while (swaps.length < r.swaps) {
        const a = Math.floor(ctx.random() * r.cups);
        const b = (a + 1 + Math.floor(ctx.random() * (r.cups - 1))) % r.cups;
        const last = swaps.at(-1);
        // Jamais deux fois le même échange de suite : il s'annulerait.
        if (last && last.includes(a) && last.includes(b)) continue;
        swaps.push([a, b]);
      }
      const start = Math.floor(ctx.random() * r.cups);
      answer = follow(start, swaps);
      const shuffleAt = ctx.now() + GOBELETS_SHOW_MS;
      Object.assign(state, { phase: "show", phaseEndsAt: shuffleAt, cups: r.cups, start, swaps, swapMs: r.swapMs, shuffleAt, answer: null, correct: [], wrong: [] });
      publish();
      const round = state.round;
      ctx.schedule(GOBELETS_SHOW_MS, () => {
        state.phase = "shuffle";
        state.phaseEndsAt = shuffleAt + r.swaps * r.swapMs;
        publish();
      });
      ctx.schedule(GOBELETS_SHOW_MS + r.swaps * r.swapMs + 150, () => {
        state.phase = "ask";
        state.phaseEndsAt = ctx.now() + GOBELETS_ASK_MS;
        publish();
        tipCheater(ctx, `La balle est sous le gobelet n°${answer + 1}`);
        ctx.schedule(GOBELETS_ASK_MS, () => round === state.round && reveal());
      });
    };

    const reveal = () => {
      if (state.phase !== "ask") return;
      state.phase = "reveal";
      state.answer = answer;
      state.phaseEndsAt = ctx.now() + GOBELETS_REVEAL_MS;
      publish();
      ctx.schedule(GOBELETS_REVEAL_MS, next);
    };

    return {
      start: next,
      input(playerId, raw) {
        const input = raw as Partial<GobeletsInput> | null;
        if (state.phase !== "ask" || !ids.includes(playerId) || !input || input.round !== state.round) return;
        if (state.correct.includes(playerId) || state.wrong.includes(playerId)) return;
        if (typeof input.pick !== "number" || !Number.isInteger(input.pick) || input.pick < 0 || input.pick >= state.cups) return;
        if (input.pick === answer) {
          state.scores[playerId]! += GOBELETS_POINTS.good + (state.correct.length ? 0 : GOBELETS_POINTS.first);
          state.correct.push(playerId);
        } else state.wrong.push(playerId);
        publish();
        if (state.correct.length + state.wrong.length === ids.length) ctx.schedule(400, reveal);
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
        const round = state.round;
        const right = follow(state.start, state.swaps);
        // Plus il y a de gobelets et de vitesse, plus on perd la balle de vue.
        const ok = ctx.random() < skill.accuracy - (state.round - 1) * 0.12;
        const pick = ok ? right : (right + 1 + Math.floor(ctx.random() * (state.cups - 1))) % state.cups;
        ctx.schedule(Math.min(5000, Math.max(450, gaussian(ctx.random, 1300 / skill.speed, 350 + skill.chaos * 600))), () => ctx.send({ round, pick }));
      },
    };
  },
});
