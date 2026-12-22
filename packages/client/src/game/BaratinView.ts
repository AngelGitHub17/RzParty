import { BARATIN_MAX_LENGTH, type BaratinState, type RoomSnapshot } from "@rzparty/shared";
import type { ViewLayout } from "@rzparty/minigames/client";
import { clear, everyFrame, h } from "../ui/dom.ts";
import { playerAvatar } from "../ui/avatar.ts";
import { mySecret, onMyItems } from "./boardPrivate.ts";
import { scoreTable, sendAction, with3D } from "./modeKit.ts";
import { secondsLeft } from "./salonKit.ts";
import { success, winRound } from "./sfx.ts";
import type { BaratinScene } from "../three/baratinScene.ts";

/** Mode « Baratin » : la phrase à trou, ma fausse réponse, puis le vote et la vérité. */
export class BaratinView {
  private readonly el: HTMLElement;
  private readonly head = h("div", { class: "quiz__head" });
  private readonly stage3d = h("div", { class: "mode-stage3d" });
  private readonly question = h("h2", { class: "bluff__text" });
  private readonly hint = h("p", { class: "quiz__hint", attrs: { "aria-live": "polite" } });
  private readonly input = h("textarea", { class: "input bluff__input", attrs: { rows: 2, maxlength: BARATIN_MAX_LENGTH, placeholder: "Ta fausse réponse…", enterkeyhint: "send", "aria-label": "Ta fausse réponse" } }) as HTMLTextAreaElement;
  private readonly form = h("form", { class: "bluff__form", attrs: { hidden: true } }, this.input, h("button", { class: "btn btn--go btn--big", attrs: { type: "submit" }, text: "Baratiner" }));
  private readonly options = h("div", { class: "bluff__options" });
  private readonly table = h("div", {});
  private scene: BaratinScene | null = null;
  private destroyed = false;
  private room: RoomSnapshot | null = null;
  private round = 0;
  private phase = "";
  private chosen = -1;
  private sent = "";
  private optionsKey = "";
  private readonly stops: (() => void)[] = [];

  constructor(root: HTMLElement, private readonly layout: ViewLayout, private readonly meId: string | null) {
    this.el = h(
      "section",
      { class: `quiz quiz--${layout} bluff` },
      h("div", { class: "quiz__main" }, this.head, this.stage3d, this.question, this.hint, this.form, this.options),
      layout === "pad" ? null : h("aside", { class: "bv-side" }, this.table),
    );
    root.append(this.el);
    this.form.addEventListener("submit", (e) => {
      e.preventDefault();
      void this.sendLie();
    });
    this.input.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || e.isComposing) return;
      e.preventDefault();
      void this.sendLie();
    });
    with3D(this.stage3d, () => import("../three/baratinScene.ts"), ({ BaratinScene }, host) => {
      if (this.destroyed) return false;
      this.scene = new BaratinScene(host);
      if (this.room) this.update(this.room);
      return true;
    });
    this.stops.push(
      onMyItems(() => this.room && this.update(this.room)),
      everyFrame(() => {
        const b = this.state;
        const left = b ? secondsLeft(b.endsAt) : null;
        this.head.dataset.left = left === null || b!.phase === "reveal" ? "" : `${left} s`;
        this.head.classList.toggle("is-late", left !== null && left <= 10 && b!.phase !== "reveal");
      }),
    );
  }

  destroy(): void {
    this.destroyed = true;
    this.scene?.destroy();
    for (const stop of this.stops) stop();
    this.el.remove();
  }

  private get state(): BaratinState | null {
    return this.room?.game?.baratin ?? null;
  }

  private async sendLie(): Promise<void> {
    const word = this.input.value.trim();
    if (!word) return;
    if (await sendAction({ type: "word", word })) {
      this.sent = word;
      this.input.blur();
      if (this.room) this.update(this.room);
    } else this.input.select();
  }

  update(room: RoomSnapshot): void {
    this.room = room;
    const b = this.state;
    if (!b) return;
    this.scene?.update(b, room.players);
    if (b.round !== this.round) {
      this.round = b.round;
      this.input.value = "";
      this.sent = "";
    }
    if (b.phase !== this.phase) {
      this.phase = b.phase;
      this.chosen = -1;
      this.el.dataset.phase = b.phase;
      if (b.phase === "reveal") (this.meId && b.gains[this.meId] ? success : winRound)();
    }
    clear(this.head);
    this.head.append(h("small", { text: `Question ${b.round}/${b.rounds}` }));
    const truth = b.options.find((o) => o.truth)?.text;
    const [before, after = ""] = b.text.split("…");
    clear(this.question);
    this.question.append(before!.trimEnd() + (/['’]\s*$/.test(before!) ? "" : " "), h("mark", { text: truth ? truth.charAt(0).toLowerCase() + truth.slice(1) : "\u2003?\u2003" }), after);

    const plays = this.layout !== "tv" && this.meId !== null && this.meId in b.scores;
    const answered = Boolean(this.meId && b.answered.includes(this.meId));
    const count = `${b.answered.length}/${Object.keys(b.scores).filter((id) => room.players.some((p) => p.id === id)).length}`;
    this.form.hidden = !(plays && b.phase === "write" && !answered);
    const gain = this.meId ? (b.gains[this.meId] ?? 0) : 0;
    this.hint.textContent =
      b.phase === "write"
        ? answered ? `${this.sent ? `« ${this.sent} » : c'est noté. ` : ""}On attend les autres (${count})`
          : plays ? "Cette phrase est vraie. Invente une fausse fin que les autres croiront !" : `Chacun invente une fausse réponse (${count})`
      : b.phase === "vote"
        ? answered ? `Vote envoyé ! On attend les autres (${count})` : plays ? "Une seule réponse est vraie. Laquelle ?" : `Où est la vérité ? (${count} votes)`
      : plays ? (gain ? `+${gain} point${gain > 1 ? "s" : ""} pour toi !` : "Rien pour toi cette fois…") : "La vérité est tombée !";
    this.renderOptions(b, room, plays && b.phase === "vote" && !answered);
    clear(this.table);
    this.table.append(scoreTable(room.players, Object.keys(b.scores), (id) => b.scores[id] ?? 0, (id) => `${b.scores[id] ?? 0} pt${(b.scores[id] ?? 0) > 1 ? "s" : ""}`, { meId: this.meId }));
  }

  private renderOptions(b: BaratinState, room: RoomSnapshot, canVote: boolean): void {
    const mine = mySecret(b.round)?.mine ?? -1;
    const key = JSON.stringify([b.round, b.phase, b.options, canVote, mine, this.chosen]);
    if (key === this.optionsKey) return;
    this.optionsKey = key;
    clear(this.options);
    const name = (id: string) => (id === this.meId ? "toi" : (room.players.find((p) => p.id === id)?.name ?? "?"));
    b.options.forEach((o, i) => {
      const own = b.phase === "vote" && this.layout !== "tv" && i === mine;
      const authors = o.authors ?? [];
      const note = own ? "Ta réponse" : b.phase !== "reveal" ? null : o.truth ? "La vérité !" : authors.length ? `Baratin de ${authors.map(name).join(" et ")}` : "Baratin de RzParty";
      const inside = [
        h("strong", { text: o.text }),
        note ? h("small", { text: note }) : null,
        o.voters?.length ? h("span", { class: "quiz__guessers" }, ...o.voters.flatMap((id) => room.players.filter((p) => p.id === id).map((p) => playerAvatar(p, { size: 28 })))) : null,
      ];
      const cls = `bluff__option${this.chosen === i ? " is-chosen" : ""}${o.truth ? " is-truth" : ""}${own ? " is-own" : ""}${b.phase === "reveal" && !o.truth ? " is-lie" : ""}`;
      this.options.append(
        canVote && !own
          ? h("button", { class: cls, attrs: { type: "button" }, on: { click: () => void this.vote(i) } }, ...inside)
          : h("div", { class: cls }, ...inside),
      );
    });
  }

  private async vote(i: number): Promise<void> {
    this.chosen = i;
    if (!(await sendAction({ type: "answer", option: i }))) this.chosen = -1;
    if (this.room) this.update(this.room);
  }
}
