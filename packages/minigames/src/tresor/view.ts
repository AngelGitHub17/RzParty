import "./style.css";
import type { MiniGameView, MiniGameViewContext } from "../client.ts";
import { clear, h, mount3D, scoreLanes, timeBar } from "../kit.ts";
import { castPlayers } from "../three/players.ts";
import type { TresorScene } from "./scene3d.ts";
import { TRESOR_PICK_MS, TRESOR_REVEAL_MS, TRESOR_ROUNDS, TRESOR_VALUES, type TresorState } from "./types.ts";

/** « Partage du trésor » : choisir un coffre en secret, en espérant être seul dessus. */
export function tresorView(root: HTMLElement, ctx: MiniGameViewContext): MiniGameView {
  const interactive = ctx.layout !== "tv" && ctx.me !== null;
  let state: TresorState | null = null;
  let picked = -1;
  let pickedRound = 0;
  const bar = timeBar(ctx.serverNow);
  const title = h("p", { class: "tre__title", attrs: { "aria-live": "polite" } });
  const box = h("div", { class: "mg3d-box tre__box" });
  const chests = h("div", { class: "tre__chests" });
  const lanes = h("ol", {});
  let scene: TresorScene | null = null;
  let gone = false;
  mount3D(box, () => import("./scene3d.ts"), ({ TresorScene }, host) => {
    if (gone) return false;
    scene = new TresorScene(host, castPlayers(ctx));
    if (state) scene.update(state);
    return true;
  });
  root.append(h("div", { class: `mg tre tre--${ctx.layout}` }, bar.el, title, box, chests, ctx.layout === "pad" ? null : lanes));

  const pick = (i: number) => {
    if (!state || state.phase !== "pick" || picked >= 0) return;
    picked = i;
    ctx.send({ round: state.round, pick: i });
    render();
  };

  function render(): void {
    if (!state) return;
    const s = state;
    if (pickedRound !== s.round) {
      picked = -1;
      pickedRound = s.round;
    }
    bar.set(s.phaseEndsAt - (s.phase === "pick" ? TRESOR_PICK_MS : TRESOR_REVEAL_MS), s.phaseEndsAt);
    scene?.update(s);
    const gain = ctx.me ? s.gains[ctx.me] : undefined;
    const mine = ctx.me && s.picks ? s.picks[ctx.me] : undefined;
    const sharers = mine !== undefined && s.picks ? Object.values(s.picks).filter((p) => p === mine).length : 0;
    title.textContent =
      s.phase === "done" ? "Terminé !"
      : s.phase === "reveal"
        ? ctx.me === null ? "Ouverture des coffres !"
          : gain === undefined ? "Tu n'as rien choisi…"
          : sharers > 1 ? `Vous êtes ${sharers} dessus : ${gain} pièce${gain > 1 ? "s" : ""} chacun`
          : `Rien que pour toi : +${gain} !`
      : picked >= 0 ? `C'est noté ! On attend les autres (${s.chosen.length}/${ctx.players.length})`
      : `Manche ${s.round}/${TRESOR_ROUNDS} · ${interactive ? "Quel coffre choisis-tu ?" : `Choix en secret (${s.chosen.length}/${ctx.players.length})`}`;
    clear(chests);
    s.chests.forEach((value, i) => {
      const takers = s.picks ? Object.entries(s.picks).filter(([, p]) => p === i).map(([id]) => id) : [];
      const inside = [h("span", { class: "tre__icon", text: s.phase === "reveal" && takers.length ? "💰" : "🪙" }), h("strong", { text: String(value) }), h("span", { class: "tre__takers" }, ...takers.map((id) => ctx.avatar(id, 26)))];
      const cls = `tre__chest${picked === i ? " is-picked" : ""}${s.picks && !takers.length ? " is-dim" : ""}`;
      chests.append(
        interactive
          ? h("button", { class: cls, attrs: { type: "button", disabled: s.phase !== "pick" || picked >= 0, "aria-label": `Coffre de ${value} pièces` }, on: { click: () => pick(i) } }, ...inside)
          : h("div", { class: cls }, ...inside),
      );
    });
    if (ctx.layout !== "pad") scoreLanes(lanes, ctx.players, { score: (id) => s.scores[id] ?? 0, max: TRESOR_ROUNDS * TRESOR_VALUES[0] * 0.7, me: ctx.me, avatar: ctx.avatar });
  }

  return {
    update(next) {
      state = next as TresorState;
      render();
    },
    destroy() {
      gone = true;
      scene?.destroy();
      bar.destroy();
    },
  };
}
