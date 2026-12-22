import { yourTurn, unlockAudio } from "../game/sfx.ts";
import { h } from "./dom.ts";
import { buzzPhone, prefs, setPrefs, type Prefs } from "./prefs.ts";
import { openSheet } from "./sheet.ts";

/** Fenêtre « Confort » : sons, vibrations, texte agrandi, animations calmes, plein écran. */
export function openComfort(): void {
  const toggle = (key: "sound" | "vibration" | "bigText" | "calm", label: string, help: string, after?: () => void) => {
    const input = h("input", { attrs: { type: "checkbox", role: "switch", checked: prefs[key] } });
    input.addEventListener("change", () => {
      setPrefs({ [key]: input.checked } as Partial<Prefs>);
      after?.();
    });
    return h("label", { class: "switch" }, h("span", {}, h("strong", { text: label }), h("small", { text: help })), input);
  };
  const volume = h("input", { attrs: { type: "range", min: 0, max: 100, value: Math.round(prefs.volume * 100), "aria-label": "Volume" } });
  volume.addEventListener("input", () => setPrefs({ volume: Number(volume.value) / 100 }));
  const test = () => {
    unlockAudio();
    setTimeout(yourTurn, 80);
  };
  volume.addEventListener("change", test);
  const canFull = document.fullscreenEnabled;
  openSheet("Confort", (close) => [
    toggle("sound", "Sons du jeu", "Dés, tickets, « à toi de jouer »…", test),
    h("label", { class: "comfort__volume" }, h("span", { text: "Volume" }), volume),
    "vibrate" in navigator ? toggle("vibration", "Vibrations", "Le téléphone vibre quand c'est ton tour.", () => buzzPhone(80)) : null,
    toggle("bigText", "Texte plus grand", "Agrandit toute l'interface."),
    toggle("calm", "Moins d'animations", "Calme les menus. Les mini-jeux, eux, restent animés."),
    canFull
      ? h("button", {
          class: "btn btn--ghost",
          attrs: { type: "button" },
          text: document.fullscreenElement ? "Quitter le plein écran" : "Passer en plein écran",
          on: {
            click: () => {
              void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {});
              close();
            },
          },
        })
      : null,
    h("p", { class: "muted field-help", text: "Ces réglages ne concernent que cet appareil. Dans Cris en folie et Cache-cache, les téléphones sonnent toujours : c'est le but du jeu." }),
  ]);
}

export function comfortButton(cls = ""): HTMLElement {
  return h("button", { class: `icon-btn icon-btn--soft${cls ? ` ${cls}` : ""}`, attrs: { type: "button", "aria-label": "Confort : sons, texte, plein écran", title: "Sons, texte, plein écran" }, text: "⚙️", on: { click: openComfort } });
}
