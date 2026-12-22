import "./style.css";
import type { MiniGameView, MiniGameViewContext } from "../client.ts";
import { clear, everyFrame, h, mount3D, scoreLanes, timeBar, verdicts } from "../kit.ts";
import type { GobeletsScene } from "./scene3d.ts";
import { GOBELETS_ASK_MS, GOBELETS_ROUNDS, cupsAt, follow, type GobeletsState } from "./types.ts";

/** « Gobelets mélangés » : suivre la balle des yeux, puis toucher le bon numéro. */
export function gobeletsView(root: HTMLElement, ctx: MiniGameViewContext): MiniGameView {
  const interactive = ctx.layout !== "tv" && ctx.me !== null;
  let state: GobeletsState | null = null;
  let picked = -1;
  let pickedRound = 0;
  let key = "";
  const bar = timeBar(ctx.serverNow);
  const title = h("p", { class: "gob__title", attrs: { "aria-live": "polite" } });
  const flat = h("div", { class: "gob__flat" });
  const box = h("div", { class: "mg3d-box gob__box" }, flat);
  const buttons = h("div", { class: "gob__buttons" });
  const who = h("ul", { class: "verdicts" });
  const lanes = h("ol", {});
  let scene: GobeletsScene | null = null;
  let gone = false;
  mount3D(box, () => import("./scene3d.ts"), ({ GobeletsScene }, host) => {
    if (gone) return false;
    scene = new GobeletsScene(host, ctx.serverNow);
    if (state) scene.update(state);
    return true;
  });
  root.append(h("div", { class: `mg gob gob--${ctx.layout}` }, bar.el, title, box, buttons, who, ctx.layout === "pad" ? null : lanes));

  const pick = (i: number) => {
    if (!state || state.phase !== "ask" || picked >= 0) return;
    picked = i;
    ctx.send({ round: state.round, pick: i });
    render();
  };
  const onKey = (e: KeyboardEvent) => {
    const n = Number(e.key);
    if (state && n >= 1 && n <= state.cups) pick(n - 1);
  };
  if (interactive) window.addEventListener("keydown", onKey);

  // Plan à plat (sans 3D).
  const stop = everyFrame(() => {
    if (!state || scene) return;
    const s = state;
    const pos = cupsAt(s.cups, s.swaps, s.swapMs, s.phase === "show" ? 0 : ctx.serverNow() - s.shuffleAt);
    const open = s.phase === "show" || s.phase === "reveal";
    while (flat.childElementCount < s.cups) flat.append(h("div", { class: "gob__cup" }, h("i", {}), h("b", {})));
    while (flat.childElementCount > s.cups) flat.lastElementChild!.remove();
    Array.from(flat.children).forEach((node, c) => {
      const cup = node as HTMLElement;
      cup.style.left = `${((pos[c]!.x + 0.5) / s.cups) * 100}%`;
      cup.style.transform = `translate(-50%, ${pos[c]!.z * 34}px)`;
      cup.style.zIndex = String(Math.round(pos[c]!.z * 10) + 10);
      cup.classList.toggle("is-open", open);
      cup.classList.toggle("has-ball", open && c === s.start);
    });
  });

  function render(): void {
    if (!state) return;
    const s = state;
    if (pickedRound !== s.round) {
      picked = -1;
      pickedRound = s.round;
    }
    if (s.phase === "ask") bar.set(s.phaseEndsAt - GOBELETS_ASK_MS, s.phaseEndsAt);
    scene?.update(s);
    const mine = ctx.me ? (s.correct.includes(ctx.me) ? "ok" : s.wrong.includes(ctx.me) ? "ko" : null) : null;
    title.textContent =
      s.phase === "done" ? "Terminé !"
      : s.phase === "show" ? `Manche ${s.round}/${GOBELETS_ROUNDS.length} · Regarde bien où est la balle`
      : s.phase === "shuffle" ? "Suis-la des yeux !"
      : s.phase === "reveal" ? `Elle était sous le n°${(s.answer ?? follow(s.start, s.swaps)) + 1} !`
      : mine === "ok" ? "Bien suivi !" : mine === "ko" ? "Perdue de vue…" : "Où est la balle ?";
    const next = JSON.stringify([s.round, s.phase, picked, mine, s.answer]);
    if (next !== key) {
      key = next;
      clear(buttons);
      buttons.style.setProperty("--n", String(s.cups));
      for (let i = 0; i < s.cups; i++) {
        const cls = `gob__pick${picked === i ? " is-picked" : ""}${s.answer === i ? " is-answer" : ""}`;
        buttons.append(
          interactive
            ? h("button", { class: cls, attrs: { type: "button", disabled: s.phase !== "ask" || picked >= 0, "aria-label": `Gobelet ${i + 1}` }, text: String(i + 1), on: { pointerdown: (e) => (e.preventDefault(), pick(i)), click: () => pick(i) } })
            : h("div", { class: cls, text: String(i + 1) }),
        );
      }
    }
    verdicts(who, ctx, s.correct, s.wrong, (rank) => (rank === 0 ? "+3" : "+2"));
    if (ctx.layout !== "pad") scoreLanes(lanes, ctx.players, { score: (id) => s.scores[id] ?? 0, max: GOBELETS_ROUNDS.length * 3, me: ctx.me, avatar: ctx.avatar });
  }

  return {
    update(next) {
      state = next as GobeletsState;
      render();
    },
    destroy() {
      gone = true;
      scene?.destroy();
      stop();
      bar.destroy();
      window.removeEventListener("keydown", onKey);
    },
  };
}
