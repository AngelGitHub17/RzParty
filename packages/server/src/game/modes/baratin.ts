import {
  BARATIN_FACTS,
  BARATIN_MAX_LENGTH,
  BARATIN_MIN_OPTIONS,
  BARATIN_POINTS,
  ERRORS,
  hasBannedWord,
  sameAnswer,
  shuffled,
  type BaratinFact,
  type BaratinState,
  type BoardPrivate,
  type GameSnapshot,
  type Standing,
} from "@rzparty/shared";
import { RoomError } from "../../rooms/RoomManager.ts";
import { BaseGame } from "../BaseGame.ts";
import type { GameHost, GameModeModule } from "../types.ts";

export const BARATIN_TIMINGS = { write: 60_000, vote: 35_000, reveal: 13_000 };

/** Chances qu'un bot trouve la vraie réponse. */
const BOT_NOSE = { facile: 0.2, moyen: 0.38, difficile: 0.6 } as const;

interface Option {
  text: string;
  truth: boolean;
  authors: string[];
}

/** Mode « Baratin » : chacun invente une fausse réponse, puis on vote pour la vraie. */
export class BluffGame extends BaseGame {
  protected readonly mode = "baratin" as const;
  private scores = new Map<string, number>();
  private deck: BaratinFact[];
  private fact!: BaratinFact;
  private lies = new Map<string, string>();
  private votes = new Map<string, number>();
  private options: Option[] = [];
  private state: BaratinState;

  constructor(host: GameHost) {
    super(host);
    for (const p of host.room.players) this.scores.set(p.id, 0);
    this.deck = shuffled(() => host.random(), BARATIN_FACTS);
    this.state = { round: 0, rounds: host.room.settings.baratin.rounds, text: "", phase: "write", endsAt: null, answered: [], options: [], gains: {}, scores: {} };
  }

  start(): void {
    this.ask();
  }

  protected standings(): Standing[] {
    return [...this.scores].map(([playerId, score]) => ({ playerId, lives: 0, score, eliminated: !this.host.room.findPlayer(playerId) }));
  }

  protected extraSnapshot(): Partial<GameSnapshot> {
    return { baratin: { ...structuredClone(this.state), scores: Object.fromEntries(this.scores) } };
  }

  protected onMiniGameDone(): void {}

  boardPrivate(playerId: string): BoardPrivate | null {
    const mine = this.state.phase === "vote" ? this.options.findIndex((o) => o.authors.includes(playerId)) : -1;
    return { items: [], secret: { round: this.state.round, mine: mine < 0 ? undefined : mine } };
  }

  playerRemoved(): void {
    if (this.stage === "podium") return this.host.changed();
    if (this.present().length < 2) return this.end();
    this.checkAll();
    this.host.changed();
  }

  private present(): string[] {
    return [...this.scores.keys()].filter((id) => this.host.room.findPlayer(id));
  }

  private ask(): void {
    if (this.state.round >= this.state.rounds || this.present().length < 2) return this.end();
    this.fact = this.deck.shift()!;
    this.deck.push(this.fact);
    this.lies.clear();
    this.votes.clear();
    this.options = [];
    this.state = { ...this.state, round: this.state.round + 1, text: this.fact.text, phase: "write", endsAt: this.host.now() + BARATIN_TIMINGS.write, answered: [], options: [], gains: {} };
    this.setStage("baratin", BARATIN_TIMINGS.write);
    this.goTo(BARATIN_TIMINGS.write, () => this.openVote());
    const round = this.state.round;
    const ready = shuffled(() => this.host.random(), this.fact.fakes);
    this.present()
      .filter((id) => this.host.room.findPlayer(id)!.isBot)
      .forEach((id, k) =>
        this.later(4000 + this.host.random() * 11_000, () => {
          if (this.state.round !== round || this.state.phase !== "write") return;
          const lie = ready[k];
          if (lie) this.lies.set(id, lie);
          this.state.answered.push(id);
          this.checkAll();
          this.host.changed();
        }),
      );
  }

  override action(playerId: string, raw: unknown): void {
    const a = raw as { type?: unknown; word?: unknown; option?: unknown } | null;
    if (this.stage !== "baratin" || !this.scores.has(playerId)) throw new RoomError(ERRORS.notYourTurn);
    if (a?.type === "word" && typeof a.word === "string") {
      if (this.state.phase !== "write" || this.state.answered.includes(playerId)) return;
      const lie = a.word.replace(/\s+/g, " ").trim().replace(/[.…]+$/, "").slice(0, BARATIN_MAX_LENGTH);
      if (!/[\p{L}0-9]/u.test(lie)) throw new RoomError("Écris une réponse.");
      if (hasBannedWord(lie)) throw new RoomError("Pas de gros mots, s'il te plaît.");
      if ([this.fact.truth, ...(this.fact.also ?? [])].some((t) => sameAnswer(t, lie))) throw new RoomError("Trop fort : c'est la vraie réponse ! Invente autre chose.");
      this.lies.set(playerId, lie);
      this.state.answered.push(playerId);
    } else if (a?.type === "answer" && typeof a.option === "number") {
      if (this.state.phase !== "vote" || this.state.answered.includes(playerId)) return;
      const option = this.options[a.option];
      if (!option) throw new RoomError(ERRORS.badRequest);
      if (option.authors.includes(playerId)) throw new RoomError("C'est ta propre réponse !");
      this.votes.set(playerId, a.option);
      this.state.answered.push(playerId);
    } else throw new RoomError(ERRORS.badRequest);
    this.checkAll();
    this.host.changed();
  }

  /** Tout le monde a répondu (sans attendre les absents) : on enchaîne vite. */
  private checkAll(): void {
    if (this.state.phase !== "write" && this.state.phase !== "vote") return;
    const waiting = this.present().filter((id) => {
      const p = this.host.room.findPlayer(id)!;
      return (p.isBot || p.connected) && !this.state.answered.includes(id);
    });
    if (waiting.length) return;
    this.goTo(700, () => (this.state.phase === "write" ? this.openVote() : this.reveal()));
  }

  private openVote(): void {
    const options: Option[] = [{ text: this.fact.truth, truth: true, authors: [] }];
    // Deux joueurs qui ont eu la même idée partagent la même réponse.
    for (const [id, lie] of this.lies) {
      const same = options.find((o) => !o.truth && sameAnswer(o.text, lie));
      if (same) same.authors.push(id);
      else options.push({ text: lie, truth: false, authors: [id] });
    }
    for (const fake of shuffled(() => this.host.random(), this.fact.fakes)) {
      if (options.length >= BARATIN_MIN_OPTIONS) break;
      if (!options.some((o) => sameAnswer(o.text, fake))) options.push({ text: fake, truth: false, authors: [] });
    }
    this.options = shuffled(() => this.host.random(), options);
    this.state.phase = "vote";
    this.state.answered = [];
    // Une majuscule au début ou un point final trahirait l'auteur : tout le monde est présenté pareil.
    this.state.options = this.options.map((o) => ({ text: tidy(o.text) }));
    this.state.endsAt = this.host.now() + BARATIN_TIMINGS.vote;
    for (const id of this.present()) this.host.sendBoardPrivate?.(id, this.boardPrivate(id)!);
    this.setStage("baratin", BARATIN_TIMINGS.vote);
    this.goTo(BARATIN_TIMINGS.vote, () => this.reveal());
    const round = this.state.round;
    for (const id of this.present()) {
      if (!this.host.room.findPlayer(id)!.isBot) continue;
      this.later(3500 + this.host.random() * 9000, () => {
        if (this.state.round !== round || this.state.phase !== "vote") return;
        const others = this.options.flatMap((o, i) => (o.authors.includes(id) ? [] : [i]));
        const truth = this.options.findIndex((o) => o.truth);
        const pick = this.host.random() < BOT_NOSE[this.botDifficulty()] ? truth : others[Math.floor(this.host.random() * others.length)]!;
        this.votes.set(id, pick);
        this.state.answered.push(id);
        this.checkAll();
        this.host.changed();
      });
    }
  }

  private reveal(): void {
    const gains: Record<string, number> = {};
    const add = (id: string, n: number) => (gains[id] = (gains[id] ?? 0) + n);
    for (const [id, pick] of this.votes) {
      const option = this.options[pick]!;
      if (option.truth) add(id, BARATIN_POINTS.truth);
      else for (const author of option.authors) add(author, BARATIN_POINTS.fooled);
    }
    for (const [id, n] of Object.entries(gains)) if (this.scores.has(id)) this.scores.set(id, this.scores.get(id)! + n);
    this.state.gains = gains;
    this.state.options = this.options.map((o, i) => ({ text: tidy(o.text), truth: o.truth, authors: [...o.authors], voters: [...this.votes].filter(([, v]) => v === i).map(([id]) => id) }));
    this.state.phase = "reveal";
    this.state.endsAt = this.host.now() + BARATIN_TIMINGS.reveal;
    this.setStage("baratin", BARATIN_TIMINGS.reveal);
    this.goTo(BARATIN_TIMINGS.reveal, () => this.ask());
  }

  private end(): void {
    this.state.phase = "done";
    const ids = this.present();
    const best = Math.max(...ids.map((id) => this.scores.get(id) ?? 0));
    this.podium(ids.filter((id) => this.scores.get(id) === best));
  }
}

function tidy(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

export const baratinMode: GameModeModule = { id: "baratin", create: (host) => new BluffGame(host) };
