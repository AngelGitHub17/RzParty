import { INK_COLORS, INK_ERASER, INK_MAX_POINTS, INK_MAX_STROKES, INK_WIDTHS, PLAYER_COLORS, SHEET, type DessinState, type InkUpdate, type RoomSnapshot } from "@rzparty/shared";
import type { ViewLayout } from "@rzparty/minigames/client";
import { socket } from "../net/connection.ts";
import { clear, everyFrame, h } from "../ui/dom.ts";
import { playerAvatar } from "../ui/avatar.ts";
import { mySecret, onMyItems } from "./boardPrivate.ts";
import { ink, onInk, ownInk, paintInk } from "./ink.ts";
import { scoreTable, sendAction, with3D } from "./modeKit.ts";
import { secondsLeft } from "./salonKit.ts";
import { pop, success } from "./sfx.ts";
import type { AtelierScene } from "../three/atelierScene.ts";

const COLOR_NAMES = ["Noir", "Rouge", "Orange", "Jaune", "Vert", "Bleu clair", "Bleu", "Violet", "Marron", "Rose", "Gris"];
const WIDTH_NAMES = ["Trait fin", "Trait moyen", "Trait épais"];

/** Mode « Gribouillis » : la feuille, les outils du dessinateur et les propositions des autres. */
export class DessinView {
  private readonly el: HTMLElement;
  private readonly head = h("div", { class: "quiz__head draw__head" });
  private readonly clue = h("h2", { class: "draw__clue", attrs: { "aria-live": "polite" } });
  private readonly hint = h("p", { class: "quiz__hint" });
  private readonly stage3d = h("div", { class: "mode-stage3d draw__stage" });
  private readonly canvas = h("canvas", { class: "draw__sheet", attrs: { width: 1200, height: 900, role: "img", "aria-label": "Le dessin en cours" } });
  private readonly words = h("div", { class: "draw__words" });
  private readonly tools = h("div", { class: "draw__tools", attrs: { hidden: true } });
  private readonly input = h("input", { class: "input", attrs: { type: "text", maxlength: 40, placeholder: "Ton idée…", autocomplete: "off", autocapitalize: "off", enterkeyhint: "send", "aria-label": "Ta proposition" } }) as HTMLInputElement;
  private readonly form = h("form", { class: "draw__form", attrs: { hidden: true } }, this.input, h("button", { class: "btn btn--go", attrs: { type: "submit" }, text: "Envoyer" }));
  private readonly feed = h("ul", { class: "draw__feed", attrs: { "aria-label": "Propositions" } });
  private readonly table = h("div", {});
  private scene: AtelierScene | null = null;
  private sceneAsked = false;
  private destroyed = false;
  private room: RoomSnapshot | null = null;
  private turn = -1;
  private foundCount = 0;
  private wordsKey = "";
  private color = 0;
  private width = 1;
  /** Premier trait pas encore envoyé (null : tout est parti). */
  private dirty: number | null = null;
  private pointer: number | null = null;
  private repaint = true;
  private lastSend = 0;
  private readonly stops: (() => void)[] = [];

  constructor(root: HTMLElement, private readonly layout: ViewLayout, private readonly meId: string | null) {
    this.el = h(
      "section",
      { class: `quiz quiz--${layout} draw draw--${layout}` },
      h("div", { class: "quiz__main" }, this.head, this.clue, this.hint, this.stage3d, this.words, this.canvas, this.tools, this.form, this.feed),
      layout === "pad" ? null : h("aside", { class: "bv-side" }, this.table),
    );
    root.append(this.el);
    this.buildTools();
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.sendGuess();
    });
    this.canvas.addEventListener("pointerdown", (e) => this.penDown(e));
    this.canvas.addEventListener("pointermove", (e) => this.penMove(e));
    for (const name of ["pointerup", "pointercancel"] as const) this.canvas.addEventListener(name, (e) => this.penUp(e));
    this.stops.push(
      onInk((resend) => {
        if (resend) this.dirty = 0;
        this.repaint = true;
      }),
      onMyItems(() => this.room && this.update(this.room)),
      everyFrame(() => this.tick()),
    );
  }

  destroy(): void {
    this.destroyed = true;
    this.scene?.destroy();
    for (const stop of this.stops) stop();
    this.el.remove();
  }

  private get state(): DessinState | null {
    return this.room?.game?.dessin ?? null;
  }
  private get drawing(): boolean {
    const d = this.state;
    return Boolean(d && this.layout !== "tv" && d.phase === "draw" && d.drawer === this.meId);
  }

  update(room: RoomSnapshot): void {
    this.room = room;
    const d = this.state;
    if (!d) return;
    const mine = d.drawer === this.meId && this.layout !== "tv";
    if (d.turn !== this.turn) {
      this.turn = d.turn;
      this.foundCount = 0;
      this.input.value = "";
      this.dirty = null;
      this.pointer = null;
      this.pickColor(0);
      if (ink.turn !== d.turn) {
        ink.turn = d.turn;
        ink.strokes = [];
      }
      this.repaint = true;
    }
    if (mine) ownInk(d.turn);
    if (d.found.length > this.foundCount) {
      const last = d.found.at(-1);
      if (last?.id === this.meId) {
        success();
        this.input.value = "";
        this.input.blur();
      } else pop();
    }
    this.foundCount = d.found.length;

    const drawer = room.players.find((p) => p.id === d.drawer);
    clear(this.head);
    this.head.append(h("small", { text: `Dessin ${d.turn}/${d.turns}` }));
    if (drawer) this.head.append(playerAvatar(drawer, { size: 40 }));
    this.head.append(h("strong", { text: mine ? (d.phase === "reveal" ? "Ton dessin" : "À toi de dessiner") : `${drawer?.name ?? "?"} dessine` }));

    const secret = mine ? mySecret(d.turn) : null;
    const found = this.meId ? d.found.find((f) => f.id === this.meId) : undefined;
    this.clue.textContent =
      d.phase === "choose" ? (mine ? "Choisis ton mot" : "Quel mot va sortir ?")
      : d.phase === "draw" ? (mine ? (secret?.word ?? "…") : spaced(d.mask))
      : (d.word ?? "");
    this.clue.classList.toggle("is-mask", d.phase === "draw" && !mine);
    const letters = d.mask.split(/[ -]/).map((w) => [...w].filter((c) => c !== "'").length);
    this.hint.textContent =
      d.phase === "choose" ? (mine ? "Personne d'autre ne le voit." : `${drawer?.name ?? "Le dessinateur"} choisit son mot…`)
      : d.phase === "draw"
        ? mine ? "Ni lettres ni chiffres : que du dessin !"
          : found ? `Trouvé ! +${found.points} points. Chut, les autres cherchent encore.`
          : `${letters.join(" + ")} lettres`
      : d.found.length === 0 ? "Personne n'a trouvé…"
      : `${d.found.length} joueur${d.found.length > 1 ? "s ont" : " a"} trouvé · +${d.drawerPoints} pour ${mine ? "toi" : (drawer?.name ?? "le dessinateur")}`;

    this.renderWords(d, mine, secret?.words ?? []);
    const onSheet = d.phase === "draw" || !this.scene;
    this.canvas.hidden = !onSheet || (d.phase === "choose" && mine);
    this.stage3d.classList.toggle("is-off", d.phase === "draw" || (d.phase === "choose" && mine && this.layout === "pad"));
    this.canvas.classList.toggle("is-mine", this.drawing);
    this.tools.hidden = !this.drawing;
    this.form.hidden = !(this.layout !== "tv" && this.meId && !mine && d.phase === "draw" && !found && this.meId in d.scores);
    this.renderFeed(d, room);
    clear(this.table);
    this.table.append(scoreTable(room.players, Object.keys(d.scores), (id) => d.scores[id] ?? 0, (id) => `${d.scores[id] ?? 0} pt${(d.scores[id] ?? 0) > 1 ? "s" : ""}`, { meId: this.meId, highlight: d.drawer }));

    if (d.phase !== "draw") this.wantScene();
    this.scene?.update(d, room.players);
    if (d.phase === "reveal") this.repaint = true;
  }

  /** La 3D n'est chargée qu'entre deux dessins, quand elle est visible. */
  private wantScene(): void {
    if (this.sceneAsked) return;
    this.sceneAsked = true;
    with3D(this.stage3d, () => import("../three/atelierScene.ts"), ({ AtelierScene }, host) => {
      if (this.destroyed) return false;
      this.scene = new AtelierScene(host);
      this.repaint = true;
      if (this.room) this.update(this.room);
      return true;
    });
  }

  private renderWords(d: DessinState, mine: boolean, words: string[]): void {
    const key = d.phase === "choose" && mine ? words.join("|") : "";
    if (key === this.wordsKey) return;
    this.wordsKey = key;
    clear(this.words);
    if (!key) return;
    for (const word of words) this.words.append(h("button", { class: "btn btn--big draw__word", attrs: { type: "button" }, text: word, on: { click: () => void sendAction({ type: "word", word }) } }));
  }

  private renderFeed(d: DessinState, room: RoomSnapshot): void {
    clear(this.feed);
    const row = (id: string, cls: string, text: string) => {
      const p = room.players.find((x) => x.id === id);
      return p ? h("li", { class: cls, style: { "--player": PLAYER_COLORS[p.color]?.hex } }, playerAvatar(p, { size: 26 }), h("span", { text })) : null;
    };
    for (const f of d.found) this.feed.append(row(f.id, "is-ok", `+${f.points}`) ?? "");
    if (d.phase === "draw") for (const g of [...d.guesses].reverse().slice(0, this.layout === "pad" ? 4 : 8)) this.feed.append(row(g.id, "", g.text) ?? "");
  }

  private async sendGuess(): Promise<void> {
    const text = this.input.value.trim();
    if (!text) return;
    if (await sendAction({ type: "guess", text })) this.input.value = "";
    else this.input.select();
  }

  // ───────────── Outils du dessinateur ─────────────

  private buildTools(): void {
    if (this.layout === "tv") return;
    const colors = h("div", { class: "draw__colors", attrs: { role: "group", "aria-label": "Couleurs" } });
    INK_COLORS.forEach((hex, c) => {
      if (c === INK_ERASER) return;
      colors.append(h("button", { class: "draw__color", attrs: { type: "button", "aria-label": COLOR_NAMES[c]!, title: COLOR_NAMES[c]!, "data-color": String(c) }, style: { "--c": hex }, on: { click: () => this.pickColor(c) } }));
    });
    const act = (icon: string, label: string, fn: () => void, extra = "") => h("button", { class: `draw__act ${extra}`, attrs: { type: "button", "aria-label": label, title: label }, text: icon, on: { click: fn } });
    const row = h("div", { class: "draw__acts" });
    INK_WIDTHS.forEach((w, i) => row.append(h("button", { class: "draw__act draw__width", attrs: { type: "button", "aria-label": WIDTH_NAMES[i]!, title: WIDTH_NAMES[i]!, "data-width": String(i) }, on: { click: () => this.pickWidth(i) } }, h("i", { style: { width: `${6 + w * 0.6}px`, height: `${6 + w * 0.6}px` } }))));
    const eraser = act("🧽", "Gomme", () => this.pickColor(INK_ERASER), "draw__eraser");
    eraser.dataset.color = String(INK_ERASER);
    row.append(eraser, act("↩️", "Annuler le dernier trait", () => this.cutTo(ink.strokes.length - 1)), act("🗑️", "Tout effacer", () => this.cutTo(0)));
    this.tools.append(colors, row);
    this.pickColor(0);
    this.pickWidth(1);
  }

  private pickColor(c: number): void {
    this.color = c;
    this.tools.querySelectorAll<HTMLElement>("[data-color]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.color === String(c))));
  }
  private pickWidth(w: number): void {
    this.width = w;
    this.tools.querySelectorAll<HTMLElement>("[data-width]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.width === String(w))));
  }

  private touch(from: number): void {
    this.dirty = this.dirty === null ? from : Math.min(this.dirty, from);
    this.repaint = true;
  }

  private cutTo(n: number): void {
    if (!this.drawing || n < 0 || !ink.strokes.length) return;
    this.pointer = null;
    ink.strokes = ink.strokes.slice(0, n);
    this.touch(n);
  }

  private at(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [
      Math.round(Math.min(SHEET.w, Math.max(0, ((e.clientX - r.left) / r.width) * SHEET.w))),
      Math.round(Math.min(SHEET.h, Math.max(0, ((e.clientY - r.top) / r.height) * SHEET.h))),
    ];
  }

  private penDown(e: PointerEvent): void {
    if (!this.drawing || this.pointer !== null || e.button > 0 || ink.strokes.length >= INK_MAX_STROKES) return;
    e.preventDefault();
    this.pointer = e.pointerId;
    this.canvas.setPointerCapture(e.pointerId);
    ink.strokes.push({ c: this.color, w: this.width, p: this.at(e) });
    this.touch(ink.strokes.length - 1);
  }

  private penMove(e: PointerEvent): void {
    if (e.pointerId !== this.pointer || !this.drawing) return;
    const events = e.getCoalescedEvents?.() ?? [];
    for (const m of events.length ? events : [e]) {
      let s = ink.strokes.at(-1);
      if (!s) return;
      const [x, y] = this.at(m);
      const lx = s.p[s.p.length - 2]!;
      const ly = s.p[s.p.length - 1]!;
      if (Math.hypot(x - lx, y - ly) < 5) continue;
      // Trait très long : on le poursuit dans un nouveau trait, qui part du même point.
      if (s.p.length >= INK_MAX_POINTS * 2) {
        if (ink.strokes.length >= INK_MAX_STROKES) return;
        s = { c: s.c, w: s.w, p: [lx, ly] };
        ink.strokes.push(s);
      }
      s.p.push(x, y);
      this.touch(ink.strokes.length - 1);
    }
  }

  private penUp(e: PointerEvent): void {
    if (e.pointerId === this.pointer) this.pointer = null;
  }

  private tick(): void {
    const d = this.state;
    if (!d) return;
    const left = secondsLeft(d.endsAt);
    this.head.dataset.left = left === null || d.phase === "reveal" ? "" : `${left} s`;
    this.head.classList.toggle("is-late", d.phase === "draw" && left !== null && left <= 10);
    if (this.repaint) {
      this.repaint = false;
      paintInk(this.canvas, ink.strokes);
      this.scene?.setDrawing(this.canvas);
    }
    const now = performance.now();
    if (this.dirty !== null && this.drawing && now - this.lastSend > 90) {
      this.lastSend = now;
      const from = this.dirty;
      const strokes = ink.strokes.slice(from, from + 40);
      socket.emit("game:input", { round: d.turn, input: { ink: true, from, strokes } satisfies InkUpdate });
      this.dirty = from + strokes.length < ink.strokes.length ? from + strokes.length : null;
    }
  }
}

/** « _ a _ » : les lettres espacées, les mots bien séparés. */
function spaced(mask: string): string {
  return mask
    .split(" ")
    .map((w) => [...w].join("\u2009"))
    .join("\u2003");
}
