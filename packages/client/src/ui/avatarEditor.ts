import {
  AVATAR_COLORS,
  AVATAR_EXTRAS,
  AVATAR_EYES,
  AVATAR_HATS,
  AVATAR_MOUTHS,
  AVATAR_PATTERNS,
  AVATAR_SHAPES,
  isUnlocked,
  succesFor,
  avatarHex,
  hexHsl,
  hslHex,
  MAX_NAME_LENGTH,
  randomAvatar,
  nameProblem,
  sanitizeName,
  NAME_RULES,
  type Avatar,
  type AvatarColor,
  type ProfileStats,
} from "@rzparty/shared";
import { MINI_GAME_DEFINITIONS } from "@rzparty/minigames/catalog";
import { append, clear, h } from "./dom.ts";
import { avatarSvg } from "./avatar.ts";
import { succesBlock } from "./succes.ts";
import { toast } from "./toast.ts";
import type { AvatarPreview } from "../three/preview.ts";

export interface EditorValues {
  name: string;
  avatar: Avatar;
  /** undefined : PIN inchangé ; null : retirer le PIN ; "1234" : nouveau PIN. */
  pin: string | null | undefined;
}

export interface EditorOptions {
  mode: "create" | "edit";
  name?: string;
  avatar: Avatar;
  hasPin?: boolean;
  stats?: ProfileStats;
  /** Message affiché à l'ouverture (ex. : pseudo à changer). */
  notice?: string;
  /** Enregistre ; une erreur levée est affichée dans l'éditeur, qui reste ouvert. */
  onSave(values: EditorValues): Promise<void>;
}

type OptionKey = "shape" | "eyes" | "mouth" | "hat" | "extra" | "pattern";

const SECTIONS: { key: OptionKey; label: string; table: Record<string, string> }[] = [
  { key: "shape", label: "Silhouette", table: AVATAR_SHAPES },
  { key: "eyes", label: "Yeux", table: AVATAR_EYES },
  { key: "mouth", label: "Bouche", table: AVATAR_MOUTHS },
  { key: "hat", label: "Chapeau", table: AVATAR_HATS },
  { key: "extra", label: "Accessoire", table: AVATAR_EXTRAS },
  { key: "pattern", label: "Motif (couleur d'accent)", table: AVATAR_PATTERNS },
];

interface ColorField {
  el: HTMLElement;
  sync(value: AvatarColor): void;
}

/**
 * Choix d'une couleur : la palette, plus un spectre complet (teinte × luminosité, et un curseur de
 * saturation) pour une couleur sur mesure.
 */
function colorField(label: string, initial: AvatarColor, pick: (c: AvatarColor) => void): ColorField {
  let value = initial;
  const W = 300;
  const H = 120;
  const custom = typeof initial === "string";
  let hsl = hexHsl(avatarHex(initial));
  if (hsl.s < 10) hsl = { ...hsl, s: 85 };
  const canvas = h("canvas", { class: "spectrum__canvas", attrs: { width: W, height: H, "aria-label": `${label} : spectre de couleurs` } }) as HTMLCanvasElement;
  const marker = h("span", { class: "spectrum__marker" });
  const sat = h("input", { class: "spectrum__sat", attrs: { type: "range", min: 0, max: 100, value: hsl.s, "aria-label": "Saturation" } }) as HTMLInputElement;
  const hexOut = h("output", { class: "spectrum__hex" });
  const native = h("input", { class: "spectrum__native", attrs: { type: "color", "aria-label": "Couleur exacte", title: "Couleur exacte" } }) as HTMLInputElement;
  const panel = h(
    "div",
    { class: "spectrum", attrs: custom ? {} : { hidden: "" } },
    h("div", { class: "spectrum__box" }, canvas, marker),
    h("label", { class: "spectrum__row" }, h("span", { text: "Saturation" }), sat),
    h("div", { class: "spectrum__row" }, h("span", { text: "Couleur :" }), hexOut, native),
  );
  // Luminosité de haut (clair) en bas (foncé).
  const lightAt = (y: number) => 88 - (y / H) * 70;
  const yOfLight = (l: number) => ((88 - Math.max(18, Math.min(88, l))) / 70) * H;
  const draw = () => {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    for (let x = 0; x < W; x += 2) {
      const grad = ctx.createLinearGradient(0, 0, 0, H);
      for (let k = 0; k <= 4; k++) grad.addColorStop(k / 4, hslHex((x / W) * 360, hsl.s, lightAt((k / 4) * H)));
      ctx.fillStyle = grad;
      ctx.fillRect(x, 0, 2, H);
    }
  };
  const showMarker = () => {
    marker.style.left = `${(hsl.h / 360) * 100}%`;
    marker.style.top = `${(yOfLight(hsl.l) / H) * 100}%`;
    const hex = avatarHex(value);
    marker.style.background = hex;
    hexOut.textContent = hex;
    native.value = hex.toLowerCase();
  };
  const choose = (hex: string) => {
    value = hex;
    showMarker();
    pick(hex);
    swatchList.forEach((b) => b.classList.remove("swatch--on"));
    rainbow.classList.add("swatch--on");
  };
  const fromPointer = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    hsl = { h: Math.round(x * 359), s: hsl.s, l: Math.round(lightAt(y * H)) };
    choose(hslHex(hsl.h, hsl.s, hsl.l));
  };
  canvas.style.touchAction = "none";
  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    fromPointer(e);
  });
  canvas.addEventListener("pointermove", (e) => {
    if (canvas.hasPointerCapture(e.pointerId)) fromPointer(e);
  });
  sat.addEventListener("input", () => {
    hsl = { ...hsl, s: Number(sat.value) };
    draw();
    choose(hslHex(hsl.h, hsl.s, hsl.l));
  });
  native.addEventListener("input", () => {
    const hex = native.value.toUpperCase();
    hsl = hexHsl(hex);
    sat.value = String(hsl.s);
    draw();
    choose(hex);
  });

  const swatchList = AVATAR_COLORS.map((c, i) =>
    h("button", {
      class: "swatch",
      style: { "--swatch": c.hex },
      attrs: { type: "button", role: "radio", "aria-label": c.label, title: c.label },
      on: {
        click: () => {
          value = i;
          pick(i);
          sync(i);
        },
      },
    }),
  );
  const rainbow = h("button", {
    class: "swatch swatch--rainbow",
    attrs: { type: "button", "aria-label": "Couleur sur mesure (spectre)", title: "Sur mesure : tout le spectre" },
    on: {
      click: () => {
        const open = panel.hidden;
        panel.hidden = !open;
        if (open) {
          draw();
          showMarker();
        }
      },
    },
  });
  function sync(v: AvatarColor): void {
    value = v;
    swatchList.forEach((b, i) => {
      b.classList.toggle("swatch--on", v === i);
      b.setAttribute("aria-checked", v === i ? "true" : "false");
    });
    rainbow.classList.toggle("swatch--on", typeof v === "string");
    if (typeof v === "string") {
      hsl = hexHsl(v);
      sat.value = String(hsl.s);
      if (!panel.hidden) draw();
    }
    showMarker();
  }
  const el = h(
    "fieldset",
    { class: "field" },
    h("legend", { text: label }),
    h("div", { class: "swatches swatches--wide", attrs: { role: "radiogroup", "aria-label": label } }, ...swatchList, rainbow),
    panel,
  );
  sync(initial);
  if (custom) draw();
  return { el, sync };
}

/**
 * Éditeur de profil : pseudo, avatar (aperçu 3D qui tourne), code PIN facultatif.
 * S'ouvre par-dessus la page ; renvoie une fonction pour le fermer.
 */
export function openAvatarEditor(opts: EditorOptions): () => void {
  let avatar: Avatar = { ...opts.avatar };
  let preview: AvatarPreview | null = null;
  let closed = false;

  const nameInput = h("input", {
    class: "input",
    attrs: { id: "ed-name", maxlength: MAX_NAME_LENGTH, autocomplete: "nickname", placeholder: "Ton pseudo", value: opts.name ?? "" },
  });
  const pinInput = h("input", {
    class: "input input--pin",
    attrs: { id: "ed-pin", inputmode: "numeric", pattern: "[0-9]*", maxlength: 4, autocomplete: "off", placeholder: "••••" },
  });
  const removePin = h("input", { attrs: { type: "checkbox", id: "ed-nopin" } });
  const error = h("p", { class: "form-error", attrs: { role: "alert" } }, opts.notice ?? "");
  // Le pseudo est vérifié pendant la frappe (mêmes règles que le serveur).
  const nameHint = liveNameHint(nameInput);
  const saveBtn = h("button", { class: "btn btn--go", attrs: { type: "submit" }, text: opts.mode === "create" ? "Créer mon profil" : "Enregistrer" });

  const stage = h("div", { class: "editor__stage" });
  const flatPreview = h("div", { class: "editor__flat" });
  const options = h("div", { class: "editor__options" });

  const close = () => {
    if (closed) return;
    closed = true;
    preview?.destroy();
    window.removeEventListener("keydown", onKey);
    sheet.remove();
  };
  const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();

  const form = h(
    "form",
    {
      class: "editor",
      attrs: { "aria-label": opts.mode === "create" ? "Nouveau profil" : "Modifier mon profil" },
      on: { submit: (e) => (e.preventDefault(), void save()) },
    },
    h(
      "header",
      { class: "editor__head" },
      h("h1", { text: opts.mode === "create" ? "Nouveau profil" : "Mon profil" }),
      h("button", { class: "icon-btn", attrs: { type: "button", "aria-label": "Fermer" }, text: "×", on: { click: close } }),
    ),
    h(
      "div",
      { class: "editor__body" },
      h(
        "div",
        { class: "editor__preview" },
        h("div", { class: "editor__stagewrap" }, stage, h("p", { class: "editor__hint", text: "Aperçu 3D : fais-le tourner avec le doigt ou la souris" })),
        h("button", {
          class: "btn btn--ghost btn--small",
          attrs: { type: "button" },
          text: "Au hasard",
          on: { click: () => setAvatar(randomAvatar(Math.random)) },
        }),
      ),
      h(
        "div",
        { class: "editor__fields" },
        h("label", { attrs: { for: "ed-name" }, text: "Pseudo" }),
        nameInput,
        nameHint,
        nameRulesBlock(),
        options,
        h(
          "fieldset",
          { class: "field editor__pin" },
          h("legend", { text: "Code PIN (facultatif)" }),
          h("p", {
            class: "muted field-help",
            text:
              opts.mode === "create"
                ? "Ton profil se retrouve en tapant ton pseudo : ajoute 4 chiffres pour que personne d'autre ne puisse l'utiliser. Laisse vide si tu n'en veux pas."
                : opts.hasPin
                  ? "Ton profil est protégé. Tape un nouveau code pour le changer."
                  : "Ton profil n'est pas protégé. Tape 4 chiffres pour ajouter un code.",
          }),
          pinInput,
          opts.mode === "edit" && opts.hasPin ? h("label", { class: "check" }, removePin, " Retirer le code PIN") : null,
        ),
        opts.stats ? succesBlock(opts.stats, opts.avatar) : null,
        opts.stats ? statsBlock(opts.stats) : null,
      ),
    ),
    h("footer", { class: "editor__foot" }, error, h("div", { class: "editor__actions" }, h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: "Annuler", on: { click: close } }), saveBtn)),
  );

  const sheet = h("div", { class: "sheet sheet--editor", attrs: { role: "dialog", "aria-modal": "true" } }, form);
  document.body.append(sheet);
  window.addEventListener("keydown", onKey);

  function renderFlat(): void {
    clear(flatPreview);
    flatPreview.append(avatarSvg(avatar, { size: 150 }));
  }

  function setAvatar(next: Avatar): void {
    avatar = next;
    preview?.update(avatar);
    if (!preview) renderFlat();
    renderOptions();
  }

  // Les couleurs restent en place (on peut glisser dans le spectre) ; les vignettes sont redessinées.
  const bodyField = colorField("Couleur", avatar.body, (body) => setAvatar({ ...avatar, body }));
  const accentField = colorField("Couleur d'accent (chapeau, écharpe, motif…)", avatar.accent, (accent) => setAvatar({ ...avatar, accent }));
  const sections = h("div", { class: "editor__sections" });
  options.append(bodyField.el, accentField.el, sections);

  function renderOptions(): void {
    bodyField.sync(avatar.body);
    accentField.sync(avatar.accent);
    clear(sections);
    append(sections, [
      ...SECTIONS.map(({ key, label, table }) =>
        h(
          "fieldset",
          { class: "field" },
          h("legend", { text: label }),
          h(
            "div",
            { class: "thumbs", attrs: { role: "radiogroup", "aria-label": label } },
            ...Object.entries(table).map(([value, text]) => {
              const on = (avatar[key] ?? "aucun") === value;
              const locked = !isUnlocked(key, value, opts.stats);
              const how = locked ? succesFor(key, value) : null;
              if (how)
                return h(
                  "button",
                  {
                    class: "thumb thumb--locked",
                    attrs: { type: "button", role: "radio", "aria-checked": "false", title: `À débloquer : ${how.goal}` },
                    on: { click: () => toast(`🔒 ${text} : ${how.goal.toLowerCase()} pour l'avoir (succès « ${how.name} »).`) },
                  },
                  avatarSvg({ ...avatar, [key]: value } as Avatar, { size: 52 }),
                  h("span", { text: `🔒 ${text}` }),
                );
              return h(
                "button",
                {
                  class: `thumb${on ? " thumb--on" : ""}`,
                  attrs: { type: "button", role: "radio", "aria-checked": on ? "true" : "false", title: text },
                  on: { click: () => setAvatar({ ...avatar, [key]: value } as Avatar) },
                },
                avatarSvg({ ...avatar, [key]: value } as Avatar, { size: 52 }),
                h("span", { text }),
              );
            }),
          ),
        ),
      ),
    ]);
  }

  async function save(): Promise<void> {
    const name = sanitizeName(nameInput.value);
    const problem = nameProblem(name);
    if (problem) {
      error.textContent = problem;
      nameInput.focus();
      return;
    }
    const pinText = pinInput.value.trim();
    if (pinText && !/^\d{4}$/.test(pinText)) {
      error.textContent = "Le code PIN doit faire exactement 4 chiffres.";
      pinInput.focus();
      return;
    }
    const pin = removePin.checked ? null : pinText ? pinText : undefined;
    saveBtn.disabled = true;
    error.textContent = "";
    try {
      await opts.onSave({ name, avatar, pin });
      close();
    } catch (err) {
      error.textContent = err instanceof Error ? err.message : "Enregistrement impossible.";
    } finally {
      saveBtn.disabled = false;
    }
  }

  renderOptions();
  renderFlat();
  stage.append(flatPreview);
  // La 3D est chargée à la demande : la page reste légère pour ceux qui n'ouvrent pas l'éditeur.
  void import("../three/preview.ts").then(({ mountAvatarPreview }) => {
    if (closed) return;
    const mounted = mountAvatarPreview(stage, avatar);
    if (mounted) {
      preview = mounted;
      flatPreview.remove();
    }
  });
  if (opts.mode === "create") nameInput.focus();

  return close;
}

/** Statistiques du profil, avec les records des mini-jeux. */
export function statsBlock(stats: ProfileStats): HTMLElement {
  const records = MINI_GAME_DEFINITIONS.flatMap((def) =>
    (def.records ?? []).flatMap((r) => {
      const value = stats.records[`${def.id}.${r.key}`];
      return value === undefined ? [] : [{ label: r.label, value: `${value}${r.unit ? ` ${r.unit}` : ""}` }];
    }),
  );
  const favourite = Object.entries(stats.perGame).sort(([, a], [, b]) => b.played - a.played)[0];
  const favName = favourite ? MINI_GAME_DEFINITIONS.find((d) => d.id === favourite[0])?.name : undefined;
  return h(
    "section",
    { class: "stats" },
    h("h2", { text: "Statistiques" }),
    h(
      "dl",
      { class: "stats__grid" },
      h("div", {}, h("dt", { text: "Parties" }), h("dd", { text: String(stats.gamesPlayed) })),
      h("div", {}, h("dt", { text: "Victoires" }), h("dd", { text: String(stats.gamesWon) })),
      h("div", {}, h("dt", { text: "Manches gagnées" }), h("dd", { text: `${stats.roundsWon} / ${stats.roundsPlayed}` })),
      favName ? h("div", {}, h("dt", { text: "Mini-jeu le plus joué" }), h("dd", { text: favName })) : null,
      ...records.map((r) => h("div", {}, h("dt", { text: r.label }), h("dd", { text: r.value }))),
    ),
  );
}

/** Les règles des pseudos, repliées sous le champ. */
export function nameRulesBlock(): HTMLElement {
  return h("details", { class: "name-rules" }, h("summary", { text: "Règles des pseudos" }), h("ul", {}, ...NAME_RULES.map((r) => h("li", { text: r }))));
}

/** Petit message sous un champ pseudo, mis à jour pendant la frappe. */
export function liveNameHint(input: HTMLInputElement): HTMLElement {
  const hint = h("p", { class: "name-hint", attrs: { "aria-live": "polite" } });
  const check = () => {
    const problem = input.value.trim() ? nameProblem(input.value) : null;
    hint.textContent = problem ?? "";
    input.classList.toggle("is-invalid", Boolean(problem));
  };
  input.addEventListener("input", check);
  if (input.value) queueMicrotask(check);
  return hint;
}
