import "./style.css";
import type { MiniGameView, MiniGameViewContext } from "../client.ts";
import { h, restartAnimation, scoreLanes, svg, timeBar, verdicts } from "../kit.ts";
import { MOUTON_ASK_MS, MOUTON_BLOCK_MS, MOUTON_REVEAL_MS, MOUTON_ROUNDS, type MoutonState, type Oddity } from "./types.ts";

const REVEALS: Record<Oddity, string> = {
  chapeau: "C'était celui au chapeau !",
  dodo: "C'était celui qui dort !",
  cornes: "C'était celui avec des cornes !",
  retourne: "C'était celui tourné de l'autre côté !",
  fleur: "C'était celui à la fleur !",
  surpris: "C'était celui bouche bée !",
  moustache: "C'était celui à la moustache !",
  clin: "C'était celui qui fait un clin d'œil !",
};

const WOOL = [[22, 34, 13], [36, 24, 14], [54, 22, 14], [68, 32, 13], [68, 48, 13], [54, 56, 14], [36, 56, 14], [22, 48, 13]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("");

/** Un mouton de profil, avec ou sans sa particularité. */
function sheep(odd: Oddity | null): string {
  const eye = (x: number) => `<circle cx="${x}" cy="38" r="3.6" fill="#fff"/><circle cx="${x + 0.8}" cy="38.4" r="1.9" fill="#1e2230"/>`;
  const shut = (x: number) => `<path d="M${x - 3.5} 38q3.5 3.4 7 0" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>`;
  const eyes = odd === "dodo" ? shut(73) + shut(85) : odd === "clin" ? shut(73) + eye(85) : eye(73) + eye(85);
  const mouth = odd === "surpris" ? `<ellipse cx="79" cy="50" rx="3.4" ry="4.4" fill="#f58aa8"/>` : `<path d="M75 48.500q4 4 8 0" fill="none" stroke="#f0a8b8" stroke-width="2" stroke-linecap="round"/>`;
  const extra =
    odd === "chapeau" ? `<path d="M65 25h28l-3 4H68zM71 25V12h16v13z" fill="#f0483e"/><path d="M71 20h16v5H71z" fill="#fff"/>`
    : odd === "cornes" ? `<path d="M68 27q-8-9 1-15 1 7 6 12zM90 27q8-9-1-15-1 7-6 12z" fill="#f2b705" stroke="#a87808" stroke-width="1"/>`
    : odd === "fleur" ? `<g fill="#f45fae"><circle cx="70" cy="17" r="4"/><circle cx="76" cy="21" r="4"/><circle cx="74" cy="28" r="4"/><circle cx="66" cy="28" r="4"/><circle cx="64" cy="21" r="4"/></g><circle cx="70" cy="23" r="3.6" fill="#ffc83d"/>`
    : odd === "moustache" ? `<path d="M79 45q-4-3-10 2 6 3 10 0 4 3 10 0-6-5-10-2z" fill="#e8a34a"/>`
    : "";
  const flip = odd === "retourne" ? ` transform="translate(104 0) scale(-1 1)"` : "";
  return `<svg viewBox="0 0 104 84" aria-hidden="true"><g${flip}><g fill="#3a3f52"><rect x="26" y="60" width="7" height="19" rx="3"/><rect x="38" y="62" width="7" height="19" rx="3"/><rect x="52" y="62" width="7" height="19" rx="3"/><rect x="62" y="60" width="7" height="19" rx="3"/></g><g fill="#fff" stroke="#c9d3df" stroke-width="2.5">${WOOL}</g><ellipse cx="45" cy="40" rx="27" ry="19" fill="#fff"/><path d="M66 32q-10-2-12 5 6 5 12 1zM92 32q10-2 11 5-6 5-11 1z" fill="#3a3f52"/><ellipse cx="79" cy="41" rx="14" ry="16.500" fill="#3a3f52"/><path d="M68 28q3-9 11-8 8-1 11 8-11-5-22 0z" fill="#fff" stroke="#c9d3df" stroke-width="1.500"/>${eyes}${mouth}${extra}</g></svg>`;
}

/** « Drôle de mouton » : trouver l'unique mouton différent dans le troupeau. */
export function moutonView(root: HTMLElement, ctx: MiniGameViewContext): MiniGameView {
  const interactive = ctx.layout !== "tv" && ctx.me !== null;
  let state: MoutonState | null = null;
  let round = 0;
  let unblock: ReturnType<typeof setTimeout> | undefined;
  const bar = timeBar(ctx.serverNow);
  const title = h("p", { class: "mtn__title", attrs: { "aria-live": "polite" } });
  const field = h("div", { class: "mtn__field" });
  const who = h("ul", { class: "verdicts" });
  const lanes = h("ol", {});
  root.append(h("div", { class: `mg mtn mtn--${ctx.layout}` }, bar.el, title, field, who, ctx.layout === "pad" ? null : lanes));

  const blocked = () => Boolean(state && ctx.me && ctx.serverNow() < (state.blocked[ctx.me] ?? 0));
  const pick = (i: number, el: Element) => {
    if (!state || state.phase !== "ask" || blocked() || (ctx.me && state.correct.includes(ctx.me))) return;
    ctx.send({ round: state.round, pick: i });
    if (i !== state.odd) restartAnimation(el, "is-no");
  };

  function render(): void {
    if (!state) return;
    const s = state;
    bar.set(s.phaseEndsAt - (s.phase === "ask" ? MOUTON_ASK_MS : MOUTON_REVEAL_MS), s.phaseEndsAt);
    if (round !== s.round) {
      round = s.round;
      field.style.setProperty("--cols", String(s.cols));
      field.style.setProperty("--rows", String(s.rows));
      const plain = sheep(null);
      const odd = sheep(s.oddity);
      field.replaceChildren(
        ...Array.from({ length: s.cols * s.rows }, (_, i) => {
          const picture = svg(i === s.odd ? odd : plain);
          if (!interactive) return h("div", { class: "mtn__cell" }, picture);
          const cell = h("button", { class: "mtn__cell", attrs: { type: "button", "aria-label": `Mouton ${i + 1}` }, on: { pointerdown: (e) => (e.preventDefault(), pick(i, cell)), keydown: (e) => (e.key === "Enter" || e.key === " ") && pick(i, cell) } }, picture);
          return cell;
        }),
      );
    }
    const found = ctx.me ? s.correct.includes(ctx.me) : false;
    const stuck = blocked();
    field.classList.toggle("is-reveal", s.phase !== "ask" || found);
    field.classList.toggle("is-stuck", stuck);
    field.children[s.odd]?.classList.toggle("is-odd", s.phase !== "ask" || found);
    title.textContent =
      s.phase === "done" ? "Terminé !"
      : s.phase === "reveal" ? REVEALS[s.oddity]
      : found ? "Trouvé !"
      : stuck ? "Non, pas celui-là…"
      : `Troupeau ${s.round}/${MOUTON_ROUNDS.length} · Lequel est différent ?`;
    clearTimeout(unblock);
    if (stuck) unblock = setTimeout(render, Math.min(MOUTON_BLOCK_MS, Math.max(30, s.blocked[ctx.me!]! - ctx.serverNow())) + 20);
    verdicts(who, ctx, s.correct, [], (rank) => (rank === 0 ? "+3" : rank === 1 ? "+2" : "+1"));
    if (ctx.layout !== "pad") scoreLanes(lanes, ctx.players, { score: (id) => s.scores[id] ?? 0, max: MOUTON_ROUNDS.length * 3, me: ctx.me, avatar: ctx.avatar });
  }

  return {
    update(next) {
      state = next as MoutonState;
      render();
    },
    destroy() {
      clearTimeout(unblock);
      bar.destroy();
    },
  };
}
