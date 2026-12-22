import { GAME_MODES, PLAYER_COLORS, type RoomSnapshot, type SoireeState } from "@rzparty/shared";
import { mount3D } from "@rzparty/minigames/kit";
import { h } from "../ui/dom.ts";
import { playerAvatar } from "../ui/avatar.ts";

const pts = (n: number) => `${n} pt${n > 1 ? "s" : ""}`;

/** Gagnants de la soirée parmi les joueurs présents. */
export function soireeWinners(room: RoomSnapshot, s: SoireeState): string[] {
  const best = Math.max(...room.players.map((p) => s.points[p.id] ?? 0));
  return room.players.filter((p) => (s.points[p.id] ?? 0) === best).map((p) => p.id);
}

/**
 * Classement général de la soirée : les joueurs en 3D sur des colonnes qui montent, le tableau des points
 * (avec ceux de l'étape) et le programme. `destroy` libère la 3D.
 */
export function soireeBoard(room: RoomSnapshot, s: SoireeState, meId: string | null): { el: HTMLElement; destroy(): void } {
  const total = (id: string) => s.points[id] ?? 0;
  const sorted = [...room.players].sort((a, b) => total(b.id) - total(a.id));
  const box = h("div", { class: "mode-stage3d soiree__stage" });
  let scene: { setScores(s: Record<string, number>): void; destroy(): void } | null = null;
  let gone = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  mount3D(
    box,
    () => import("@rzparty/minigames/src/three/podium3d.ts"),
    ({ PodiumScene }, host) => {
      if (gone) return false;
      scene = new PodiumScene(host, room.players.map((p) => ({ id: p.id, avatar: p.avatar, isBot: p.isBot, color: p.color })), false, 0x5b3aa8);
      // On part du classement d'avant, puis les colonnes montent.
      scene.setScores(Object.fromEntries(room.players.map((p) => [p.id, total(p.id) - (s.gains[p.id] ?? 0)])));
      timer = setTimeout(() => scene?.setScores(Object.fromEntries(room.players.map((p) => [p.id, total(p.id)]))), 1500);
      return true;
    },
  );
  const el = h(
    "section",
    { class: "panel soiree", attrs: { "aria-label": "Classement de la soirée" } },
    h("h2", { text: s.done ? "Classement final de la soirée" : "Classement de la soirée" }),
    box,
    h(
      "ol",
      { class: "bv-order" },
      ...sorted.map((p) =>
        h(
          "li",
          { class: `bv-row${p.id === meId ? " is-me" : ""}`, style: { "--player": PLAYER_COLORS[p.color]?.hex } },
          h("span", { class: "bv-row__rank", text: ((r) => (r === 1 ? "1er" : `${r}e`))(sorted.findIndex((x) => total(x.id) === total(p.id)) + 1) }),
          playerAvatar(p, { size: 36 }),
          h("span", { class: "bv-row__name", text: p.name }),
          h("span", { class: "bv-row__coins" }, s.gains[p.id] ? h("small", { class: "soiree__gain", text: `+${s.gains[p.id]}` }) : null, h("strong", { text: pts(total(p.id)) })),
        ),
      ),
    ),
    h("ol", { class: "soiree__steps" }, ...s.modes.map((id, i) => h("li", { class: i < s.step || (i === s.step && s.scored) ? "is-done" : i === s.step + 1 ? "is-next" : "", text: GAME_MODES[id].label }))),
  );
  return {
    el,
    destroy() {
      gone = true;
      clearTimeout(timer);
      scene?.destroy();
    },
  };
}
