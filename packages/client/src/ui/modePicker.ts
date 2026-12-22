import { GAME_MODES, MODE_FAMILIES, MODE_GUIDE, MODE_ORDER, modeNeeds, type GameModeId, type ModeFamily, type RoomSnapshot } from "@rzparty/shared";
import { clear, h } from "./dom.ts";
import { MODE_ART } from "./modeArt.ts";
import { openSheet } from "./sheet.ts";

const LENGTHS = { court: "partie courte", moyen: "partie moyenne", long: "partie longue" } as const;

function tags(id: GameModeId): HTMLElement {
  const g = MODE_GUIDE[id];
  return h(
    "span",
    { class: "mode-tags" },
    g.isNew ? h("span", { class: "tag tag--new", text: "nouveau" }) : null,
    h("span", { class: "tag", text: LENGTHS[g.length] }),
    g.coop ? h("span", { class: "tag", text: "tous ensemble" }) : null,
    g.humans ? h("span", { class: "tag", text: `${g.humans} téléphones` }) : null,
  );
}

/** Mode d'emploi en trois étapes. */
export function modeSteps(id: GameModeId): HTMLElement {
  return h("ol", { class: "mode-steps" }, ...MODE_GUIDE[id].steps.map((s) => h("li", { text: s })));
}

/** Fenêtre « Comment on joue ? », dans le salon et pendant la partie. */
export function openModeHelp(id: GameModeId, comfort?: () => void, extra: (Node | null)[] = []): void {
  openSheet(GAME_MODES[id].label, (close) => [
    ...extra,
    h("p", { class: "mode-help__lead", text: MODE_GUIDE[id].tagline }),
    modeSteps(id),
    h("details", { class: "cfg" }, h("summary", { text: "Tout savoir" }), h("p", { class: "muted", text: GAME_MODES[id].description })),
    comfort ? h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: "⚙️ Sons, texte, plein écran", on: { click: () => (close(), comfort()) } }) : null,
  ]);
}

/** Galerie de tous les modes, par famille. */
export function openGallery(snapshot: RoomSnapshot, pick: (id: GameModeId) => void, opts: { only?: GameModeId[]; current?: GameModeId } = {}): void {
  const current = opts.current ?? snapshot.settings.mode;
  let family: ModeFamily | "tous" = "tous";
  const list = h("div", { class: "gallery" });
  const filters = h("div", { class: "gallery__filters", attrs: { role: "group", "aria-label": "Familles de modes" } });
  const available = MODE_ORDER.filter((id) => snapshot.availableModes.includes(id) && (!opts.only || opts.only.includes(id)));
  openSheet(
    "Choisis un mode",
    (close) => {
      const choose = (id: GameModeId) => (close(), pick(id));
      const render = () => {
        clear(filters);
        const options: [ModeFamily | "tous", string][] = [["tous", `Tous (${available.length})`], ...(Object.keys(MODE_FAMILIES) as ModeFamily[]).map((f) => [f, `${MODE_FAMILIES[f].icon} ${MODE_FAMILIES[f].label}`] as [ModeFamily, string])];
        for (const [id, label] of options) {
          filters.append(h("button", { class: `chip-btn${family === id ? " is-on" : ""}`, attrs: { type: "button", "aria-pressed": family === id ? "true" : "false" }, text: label, on: { click: () => ((family = id), render()) } }));
        }
        clear(list);
        for (const id of available.filter((m) => family === "tous" || MODE_GUIDE[m].family === family)) {
          const need = modeNeeds(id, snapshot.players);
          const on = current === id;
          list.append(
            h(
              "button",
              { class: `mode-card${on ? " is-on" : ""}`, attrs: { type: "button", "aria-pressed": on ? "true" : "false" }, on: { click: () => choose(id) } },
              h("img", { attrs: { src: MODE_ART[id], alt: "", loading: "lazy", decoding: "async" } }),
              h("strong", { text: GAME_MODES[id].label }),
              h("span", { class: "mode-card__line", text: MODE_GUIDE[id].tagline }),
              tags(id),
              need ? h("span", { class: "mode-card__need", text: need }) : null,
            ),
          );
        }
      };
      render();
      const surprise = h("button", {
        class: "btn btn--ghost",
        attrs: { type: "button" },
        text: "🎲 Choisis pour nous",
        on: {
          click: () => {
            const ok = available.filter((id) => id !== current && !modeNeeds(id, snapshot.players) && (family === "tous" || MODE_GUIDE[id].family === family));
            if (ok.length) choose(ok[Math.floor(Math.random() * ok.length)]!);
          },
        },
      });
      return [h("div", { class: "gallery__top" }, filters, surprise), list];
    },
    { wide: true },
  );
}

/** Le mode choisi, en grand, avec « Changer de mode » pour le chef. */
export function modeCard(snapshot: RoomSnapshot, pick?: (id: GameModeId) => void): HTMLElement {
  const id = snapshot.settings.mode;
  return h(
    "section",
    { class: "panel mode-now", attrs: { "aria-label": "Mode de jeu" } },
    h("img", { class: "mode-now__art", attrs: { src: MODE_ART[id], alt: "", decoding: "async" } }),
    h(
      "div",
      { class: "mode-now__text" },
      h("h2", { text: GAME_MODES[id].label }),
      h("p", { text: MODE_GUIDE[id].tagline }),
      tags(id),
      h(
        "div",
        { class: "mode-now__actions" },
        pick ? h("button", { class: "btn btn--sun", attrs: { type: "button" }, text: "Changer de mode", on: { click: () => openGallery(snapshot, pick) } }) : null,
        h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: "Comment on joue ?", on: { click: () => openModeHelp(id) } }),
      ),
    ),
  );
}
