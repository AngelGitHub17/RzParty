import { GAME_MODES, MODE_GUIDE, SOIREE_POINTS, SOIREE_SIZES, composeSoiree, soireeChoices, type GameModeId, type RoomSnapshot } from "@rzparty/shared";
import { clear, h } from "./dom.ts";
import { MODE_ART } from "./modeArt.ts";
import { openGallery } from "./modePicker.ts";
import { openSheet } from "./sheet.ts";

/** Programme en préparation : gardé si on ferme la fenêtre. */
let program: GameModeId[] = [];
let size = 4;
let quick = true;

const LENGTHS = { court: "courte", moyen: "moyenne", long: "longue" } as const;

/** Encart du salon : propose de lancer une soirée. */
export function soireeCard(snapshot: RoomSnapshot, start: (modes: GameModeId[], quick: boolean) => void): HTMLElement {
  return h(
    "section",
    { class: "panel soiree-card", attrs: { "aria-label": "Soirée RzParty" } },
    h("div", {}, h("h2", { text: "🌙 Soirée RzParty" }), h("p", { text: "Plusieurs modes à la suite, et un grand gagnant à la fin." })),
    h("button", { class: "btn btn--sun", attrs: { type: "button" }, text: "Préparer une soirée", on: { click: () => openSoiree(snapshot, start) } }),
  );
}

function openSoiree(snapshot: RoomSnapshot, start: (modes: GameModeId[], quick: boolean) => void): void {
  const choices = soireeChoices(snapshot.availableModes, snapshot.players);
  const mix = () => (program = composeSoiree(Math.random, size, choices));
  program = composeSoiree(Math.random, size, choices, program.filter((id) => choices.includes(id)));
  const sizes = h("div", { class: "segmented" });
  const pace = h("div", { class: "segmented" });
  const list = h("ol", { class: "soiree-list" });
  const help = h("p", { class: "muted" });
  openSheet("Soirée RzParty", (close) => {
    const option = (label: string, on: boolean, pick: () => void) =>
      h("button", { class: `segmented__opt${on ? " is-on" : ""}`, attrs: { type: "button", "aria-pressed": String(on) }, text: label, on: { click: () => (pick(), render()) } });
    const swap = (i: number, by: GameModeId) => {
      const there = program.indexOf(by);
      // Déjà au programme : les deux étapes échangent leur place.
      if (there >= 0) program[there] = program[i]!;
      program[i] = by;
      render();
    };
    const render = () => {
      clear(sizes);
      for (const n of SOIREE_SIZES) if (n <= choices.length) sizes.append(option(`${n} modes`, size === n, () => ((size = n), (program = composeSoiree(Math.random, n, choices, program)))));
      clear(pace);
      pace.append(option("Parties courtes", quick, () => (quick = true)), option("Mes réglages", !quick, () => (quick = false)));
      help.textContent = quick ? "Chaque mode est joué dans sa version la plus courte." : "Chaque mode garde les réglages du salon.";
      clear(list);
      program.forEach((id, i) =>
        list.append(
          h(
            "li",
            {},
            h("img", { attrs: { src: MODE_ART[id], alt: "", decoding: "async" } }),
            h("span", { class: "soiree-list__text" }, h("strong", { text: GAME_MODES[id].label }), h("small", { text: i === program.length - 1 ? "Finale : points doublés !" : `Partie ${LENGTHS[MODE_GUIDE[id].length]}` })),
            h("button", { class: "btn btn--ghost btn--small", attrs: { type: "button", "aria-label": `Changer l'étape ${i + 1} : ${GAME_MODES[id].label}` }, text: "Changer", on: { click: () => openGallery(snapshot, (by) => swap(i, by), { only: choices, current: id }) } }),
          ),
        ),
      );
    };
    render();
    return [
      h("fieldset", { class: "field" }, h("legend", { text: "Nombre d'étapes" }), sizes),
      h("fieldset", { class: "field" }, h("legend", { text: "Durée" }), pace, help),
      h("div", { class: "soiree-list__head" }, h("h3", { text: "Au programme" }), h("button", { class: "btn btn--ghost btn--small", attrs: { type: "button" }, text: "🎲 Mélanger", on: { click: () => (mix(), render()) } })),
      list,
      h("p", { class: "muted", text: `À chaque étape : ${SOIREE_POINTS.slice(0, 4).join(", ")}… points selon ta place.` }),
      h("button", { class: "btn btn--go btn--big", attrs: { type: "button" }, text: "Lancer la soirée", on: { click: () => (close(), start([...program], quick)) } }),
    ];
  });
}
