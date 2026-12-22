import "../timing.css";
import "./style.css";
import { PLAYER_COLORS } from "@rzparty/shared";
import type { MiniGameView, MiniGameViewContext } from "../client.ts";
import { h, mount3D, scoreLanes, timeBar } from "../kit.ts";
import type { BaguetteScene } from "./scene3d.ts";
import { BAGUETTE_CUT_MS, BAGUETTE_REVEAL_MS, BAGUETTE_ROUNDS, PARTS, type BaguetteState } from "./types.ts";

/** « Coupe juste » : glisser le couteau à l'œil, puis couper. */
export function baguetteView(root: HTMLElement, ctx: MiniGameViewContext): MiniGameView {
  const interactive = ctx.layout !== "tv" && ctx.me !== null;
  let state: BaguetteState | null = null;
  let at = 0.5;
  let sent = false;
  let round = 0;
  const bar = timeBar(ctx.serverNow);
  const title = h("p", { class: "bag__title", attrs: { "aria-live": "polite" } });
  const bread = h("div", { class: "bag__bread" });
  const knife = h("div", { class: "bag__knife", text: "🔪" });
  const flat = h("div", { class: "bag__flat" }, bread, knife);
  const box = h("div", { class: `mg3d-box bag__box${interactive ? " is-drag" : ""}` }, flat);
  const marks = h("div", { class: "bag__marks" });
  const button = h("button", { class: "tm__btn bag__cut", attrs: { type: "button" }, text: "COUPER", on: { click: () => cut() } });
  const nudge = (label: string, text: string, d: number) => h("button", { class: "bag__nudge", attrs: { type: "button", "aria-label": label }, text, on: { click: () => move(at + d) } });
  const controls = interactive ? h("div", { class: "bag__controls" }, nudge("Un peu à gauche", "◀", -0.005), button, nudge("Un peu à droite", "▶", 0.005)) : null;
  const lanes = h("ol", {});
  let scene: BaguetteScene | null = null;
  let gone = false;
  mount3D(box, () => import("./scene3d.ts"), ({ BaguetteScene }, host) => {
    if (gone) return false;
    scene = new BaguetteScene(host);
    render();
    return true;
  });
  root.append(h("div", { class: `mg bag bag--${ctx.layout}` }, bar.el, title, h("div", { class: "bag__stage" }, box, marks), controls, ctx.layout === "pad" ? null : lanes));

  /** Bords gauche et droit de la baguette, en fraction de la largeur de l'affichage. */
  function edges(): [number, number] {
    if (!state) return [0, 1];
    if (scene) return scene.edges();
    const width = state.length * 0.9;
    const left = (1 - width) / 2 + (state.shift * (0.94 - width)) / 2;
    return [left, left + width];
  }

  function move(to: number): void {
    if (!state || state.phase !== "cut" || sent || !interactive) return;
    at = Math.min(1, Math.max(0, to));
    render();
  }
  function cut(): void {
    if (!state || state.phase !== "cut" || sent) return;
    sent = true;
    ctx.send({ round: state.round, at });
    render();
  }

  // On glisse n'importe où sur l'image : le couteau suit le mouvement du doigt.
  let drag: { x: number; at: number } | null = null;
  if (interactive) {
    box.addEventListener("pointerdown", (e) => {
      box.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, at };
    });
    box.addEventListener("pointermove", (e) => {
      if (!drag) return;
      const [l, r] = edges();
      move(drag.at + (e.clientX - drag.x) / (box.clientWidth * (r - l)));
    });
    const end = () => (drag = null);
    box.addEventListener("pointerup", end);
    box.addEventListener("pointercancel", end);
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === "ArrowLeft") move(at - 0.005);
    else if (e.key === "ArrowRight") move(at + 0.005);
    else if (e.key === "Enter" || e.key === " ") {
      if ((e.target as HTMLElement | null)?.closest?.("button")) return;
      cut();
    } else return;
    e.preventDefault();
  };
  if (interactive) window.addEventListener("keydown", onKey);

  function render(): void {
    if (!state) return;
    const s = state;
    if (round !== s.round) {
      round = s.round;
      at = s.knife;
      sent = false;
      drag = null;
    }
    const part = PARTS[s.part]!;
    const open = s.phase !== "cut";
    bar.set(s.phaseEndsAt - (open ? BAGUETTE_REVEAL_MS : BAGUETTE_CUT_MS), s.phaseEndsAt);
    scene?.update(s, interactive ? at : null, sent);
    const [l, r] = edges();
    flat.style.setProperty("--l", `${l * 100}%`);
    flat.style.setProperty("--w", `${(r - l) * 100}%`);
    flat.style.setProperty("--at", String(open ? part.value : at));
    knife.hidden = !open && !interactive;
    const mine = ctx.me && s.cuts ? s.cuts[ctx.me] : undefined;
    title.textContent =
      s.phase === "done" ? "Terminé !"
      : open
        ? mine === undefined ? `Il fallait couper ici : ${part.label}`
          : `Tu as coupé à ${pct(mine)} · il fallait ${pct(part.value)} · +${s.gains[ctx.me!] ?? 0}`
      : sent ? `Coupé ! On attend les autres (${s.cut.length}/${ctx.players.length})`
      : `${s.round}/${BAGUETTE_ROUNDS} · Coupe ${part.label} de la baguette`;
    if (controls) controls.querySelectorAll("button").forEach((b) => (b.disabled = s.phase !== "cut" || sent));
    marks.replaceChildren(
      ...(s.cuts
        ? Object.entries(s.cuts)
            .sort(([, a], [, b]) => a - b)
            .map(([id, x], k) => h("span", { class: "bag__mark", style: { left: `${(l + x * (r - l)) * 100}%`, "--row": String(k % 3), "--player": PLAYER_COLORS[ctx.players.find((p) => p.id === id)?.color ?? 0]?.hex } }, ctx.avatar(id, 26)))
        : []),
    );
    if (ctx.layout !== "pad") scoreLanes(lanes, ctx.players, { score: (id) => s.scores[id] ?? 0, max: BAGUETTE_ROUNDS * 20, me: ctx.me, avatar: ctx.avatar });
  }

  return {
    update(next) {
      state = next as BaguetteState;
      render();
    },
    destroy() {
      gone = true;
      scene?.destroy();
      bar.destroy();
      window.removeEventListener("keydown", onKey);
    },
  };
}

const pct = (x: number) => `${(Math.round(x * 1000) / 10).toLocaleString("fr-FR")} %`;
