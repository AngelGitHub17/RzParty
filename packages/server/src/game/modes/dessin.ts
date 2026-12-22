import {
  DRAW_WORDS,
  ERRORS,
  INK_MAX_NUMBERS,
  SKETCHES,
  cleanInk,
  drawerPoints,
  guessPoints,
  hasBannedWord,
  judgeGuess,
  maskWord,
  shuffled,
  type BoardPrivate,
  type DessinState,
  type GameSnapshot,
  type InkStroke,
  type InkUpdate,
  type Standing,
} from "@rzparty/shared";
import { RoomError } from "../../rooms/RoomManager.ts";
import { BaseGame } from "../BaseGame.ts";
import type { GameHost, GameModeModule } from "../types.ts";

export const DESSIN_TIMINGS = {
  choose: 12_000,
  botChoose: 2500,
  draw: 80_000,
  reveal: 8000,
  /** Durée visée pour le croquis d'un bot. */
  botDraw: 32_000,
};

/** Réussite des bots quand un dessin est assez avancé pour être reconnu. */
const BOT_EYE = { facile: 0.45, moyen: 0.65, difficile: 0.85 } as const;

/**
 * Mode « Gribouillis » : à tour de rôle, un joueur dessine un mot secret et les autres le devinent.
 * Le dessin voyage à part (messages de mini-jeu, sans accusé) : seul le morceau qui change est envoyé.
 */
export class DrawGame extends BaseGame {
  protected readonly mode = "dessin" as const;
  private scores = new Map<string, number>();
  private queue: string[];
  private deck: string[];
  private sketchDeck: string[];
  private choices: string[] = [];
  private word = "";
  private shown = new Set<number>();
  private strokes: InkStroke[] = [];
  private inkSize = 0;
  private guessCount = 0;
  private state: DessinState;

  constructor(host: GameHost) {
    super(host);
    const ids = shuffled(() => host.random(), host.room.players.map((p) => p.id));
    for (const id of host.room.players) this.scores.set(id.id, 0);
    this.queue = Array.from({ length: host.room.settings.dessin.tours }, () => ids).flat();
    this.deck = shuffled(() => host.random(), DRAW_WORDS);
    this.sketchDeck = shuffled(() => host.random(), Object.keys(SKETCHES));
    this.state = { turn: 0, turns: this.queue.length, drawer: "", phase: "choose", endsAt: null, mask: "", word: null, found: [], guesses: [], drawerPoints: 0, scores: {} };
  }

  start(): void {
    this.nextTurn();
  }

  protected standings(): Standing[] {
    return [...this.scores].map(([playerId, score]) => ({ playerId, lives: 0, score, eliminated: !this.host.room.findPlayer(playerId) }));
  }

  protected extraSnapshot(): Partial<GameSnapshot> {
    return { dessin: { ...structuredClone(this.state), scores: Object.fromEntries(this.scores) } };
  }

  protected onMiniGameDone(): void {}

  /** Le dessin en cours, pour un écran qui (re)arrive. */
  override replay(playerId: string | null): { round: number; state?: unknown; private?: unknown } | null {
    return super.replay(playerId) ?? { round: this.state.turn, state: { ink: true, from: 0, strokes: this.strokes } satisfies InkUpdate };
  }

  boardPrivate(playerId: string): BoardPrivate | null {
    return { items: [], secret: this.secretOf(playerId) };
  }

  private secretOf(playerId: string): BoardPrivate["secret"] {
    if (playerId !== this.state.drawer) return undefined;
    if (this.state.phase === "choose") return { round: this.state.turn, words: [...this.choices] };
    return { round: this.state.turn, word: this.word };
  }

  private tellDrawer(): void {
    this.host.sendBoardPrivate?.(this.state.drawer, { items: [], secret: this.secretOf(this.state.drawer) });
  }

  private present(): string[] {
    return [...this.scores.keys()].filter((id) => this.host.room.findPlayer(id));
  }
  private guessers(): string[] {
    return this.present().filter((id) => id !== this.state.drawer);
  }
  private isAway(id: string): boolean {
    const p = this.host.room.findPlayer(id);
    return !p || (!p.isBot && !p.connected);
  }

  playerRemoved(playerId: string): void {
    if (this.stage === "podium") return this.host.changed();
    if (this.present().length < 2) return this.end();
    if (playerId === this.state.drawer && this.state.phase !== "reveal") return this.nextTurn();
    if (this.state.phase === "draw" && this.everyoneFound()) return this.reveal();
    this.host.changed();
  }

  // ───────────── Tours ─────────────

  private nextTurn(): void {
    // On saute les absents : personne ne regarde une feuille blanche.
    let drawer = this.queue.shift();
    while (drawer && this.isAway(drawer)) {
      this.state.turns--;
      drawer = this.queue.shift();
    }
    if (!drawer || this.present().length < 2) return this.end();
    this.strokes = [];
    this.inkSize = 0;
    this.shown = new Set();
    this.word = "";
    const bot = this.host.room.findPlayer(drawer)!.isBot;
    this.choices = bot ? [this.takeSketch()] : [this.takeWord(), this.takeWord(), this.takeWord()];
    const ms = bot ? DESSIN_TIMINGS.botChoose : DESSIN_TIMINGS.choose;
    this.state = { ...this.state, turn: this.state.turn + 1, drawer, phase: "choose", endsAt: this.host.now() + ms, mask: "", word: null, found: [], guesses: [], drawerPoints: 0 };
    this.sendInk(0);
    this.tellDrawer();
    this.setStage("dessin", ms);
    this.goTo(ms, () => this.beginDraw(this.choices[Math.floor(this.host.random() * this.choices.length)]!));
  }

  private takeWord(): string {
    const w = this.deck.shift()!;
    this.deck.push(w);
    // Un mot proposé ne ressortira pas dessiné par un bot dans la même partie.
    this.sketchDeck = this.sketchDeck.filter((x) => x !== w);
    return w;
  }
  private takeSketch(): string {
    if (!this.sketchDeck.length) this.sketchDeck = shuffled(() => this.host.random(), Object.keys(SKETCHES));
    const w = this.sketchDeck.shift()!;
    this.deck = this.deck.filter((x) => x !== w);
    return w;
  }

  private beginDraw(word: string): void {
    this.word = word;
    this.state.phase = "draw";
    this.state.endsAt = this.host.now() + DESSIN_TIMINGS.draw;
    this.state.mask = maskWord(word, this.shown);
    this.tellDrawer();
    this.setStage("dessin", DESSIN_TIMINGS.draw);
    this.goTo(DESSIN_TIMINGS.draw, () => this.reveal());
    const turn = this.state.turn;
    // Deux lettres se dévoilent (une seule pour les mots courts).
    const letters = [...word].flatMap((ch, i) => (/[\p{L}0-9]/u.test(ch) ? [i] : []));
    const hints = letters.length > 4 ? [0.45, 0.72] : [0.6];
    const order = shuffled(() => this.host.random(), letters);
    hints.forEach((at, k) =>
      this.later(DESSIN_TIMINGS.draw * at, () => {
        if (this.state.turn !== turn || this.state.phase !== "draw") return;
        this.shown.add(order[k]!);
        this.state.mask = maskWord(this.word, this.shown);
        this.host.changed();
      }),
    );
    if (this.host.room.findPlayer(this.state.drawer)?.isBot) this.botDraw(turn);
    for (const id of this.guessers()) if (this.host.room.findPlayer(id)!.isBot) this.botGuess(id, turn);
  }

  private everyoneFound(): boolean {
    const found = new Set(this.state.found.map((f) => f.id));
    // Les absents ne bloquent pas la fin du tour.
    const waited = this.guessers().filter((id) => !this.isAway(id));
    return waited.every((id) => found.has(id));
  }

  private reveal(): void {
    if (this.state.phase !== "draw") return;
    this.state.phase = "reveal";
    this.state.word = this.word;
    this.state.drawerPoints = drawerPoints(this.state.found.length, this.guessers().length);
    this.scores.set(this.state.drawer, (this.scores.get(this.state.drawer) ?? 0) + this.state.drawerPoints);
    this.state.endsAt = this.host.now() + DESSIN_TIMINGS.reveal;
    this.setStage("dessin", DESSIN_TIMINGS.reveal);
    this.goTo(DESSIN_TIMINGS.reveal, () => this.nextTurn());
  }

  private end(): void {
    this.state.phase = "done";
    const ids = this.present();
    const best = Math.max(...ids.map((id) => this.scores.get(id) ?? 0));
    this.podium(ids.filter((id) => this.scores.get(id) === best));
  }

  // ───────────── Joueurs ─────────────

  override action(playerId: string, raw: unknown): void {
    const a = raw as { type?: unknown; word?: unknown; text?: unknown } | null;
    if (this.stage !== "dessin") throw new RoomError(ERRORS.notYourTurn);
    if (a?.type === "word") {
      if (playerId !== this.state.drawer || this.state.phase !== "choose") throw new RoomError(ERRORS.notYourTurn);
      if (typeof a.word !== "string" || !this.choices.includes(a.word)) throw new RoomError(ERRORS.badRequest);
      return this.beginDraw(a.word);
    }
    if (a?.type === "guess" && typeof a.text === "string") {
      // Une réponse partie juste avant la fin du tour n'est pas une erreur.
      if (this.state.phase !== "draw") return;
      if (playerId === this.state.drawer || !this.scores.has(playerId)) throw new RoomError(ERRORS.notYourTurn);
      return this.guess(playerId, a.text.replace(/\s+/g, " ").trim().slice(0, 40));
    }
    throw new RoomError(ERRORS.badRequest);
  }

  private guess(id: string, text: string): void {
    if (!text || this.state.found.some((f) => f.id === id)) return;
    const verdict = judgeGuess(text, this.word);
    if (verdict === "presque") throw new RoomError("Tu y es presque ! Vérifie l'orthographe.");
    if (verdict === "non") {
      if (hasBannedWord(text)) throw new RoomError("Pas de gros mots, s'il te plaît.");
      if (this.state.guesses.some((g) => g.id === id && g.text.toLowerCase() === text.toLowerCase())) return;
      this.state.guesses = [...this.state.guesses, { n: ++this.guessCount, id, text }].slice(-8);
      return this.host.changed();
    }
    const left = Math.max(0, (this.state.endsAt! - this.host.now()) / DESSIN_TIMINGS.draw);
    const points = guessPoints(left, this.state.found.length === 0);
    this.state.found.push({ id, points });
    this.scores.set(id, (this.scores.get(id) ?? 0) + points);
    if (this.everyoneFound()) return this.reveal();
    this.host.changed();
  }

  /** Morceau de dessin envoyé par le dessinateur (sans accusé : ignoré s'il n'est pas valable). */
  override input(playerId: string, round: number, raw: unknown): void {
    if (this.stage !== "dessin" || this.state.phase !== "draw" || playerId !== this.state.drawer || round !== this.state.turn) return;
    const update = cleanInk(raw, this.strokes.length);
    if (update) this.applyInk(update);
  }

  private applyInk(u: InkUpdate): void {
    const next = [...this.strokes.slice(0, u.from), ...u.strokes];
    const size = next.reduce((n, s) => n + s.p.length, 0);
    if (size > INK_MAX_NUMBERS) return;
    this.strokes = next;
    this.inkSize = size;
    this.sendInk(u.from);
  }

  private sendInk(from: number): void {
    this.host.publishMiniGame(this.state.turn, { ink: true, from, strokes: this.strokes.slice(from) } satisfies InkUpdate);
  }

  // ───────────── Bots ─────────────

  /** Le bot trace son croquis peu à peu, trait par trait. */
  private botDraw(turn: number): void {
    const plan = SKETCHES[this.word]!;
    // Lever le crayon compte comme 3 pas.
    const steps = plan.reduce((n, s) => n + Math.ceil(s.p.length / 4) + 3, 0);
    const pace = Math.min(450, DESSIN_TIMINGS.botDraw / steps);
    let stroke = 0;
    let sent = 0;
    const step = () => {
      if (this.state.turn !== turn || this.state.phase !== "draw") return;
      const s = plan[stroke];
      if (!s) return;
      sent = Math.min(s.p.length, sent + 4);
      this.applyInk({ ink: true, from: stroke, strokes: [{ ...s, p: s.p.slice(0, sent) }] });
      const lifted = sent >= s.p.length;
      if (lifted) {
        stroke++;
        sent = 0;
      }
      this.later(pace * (lifted ? 4 : 1), step);
    };
    this.later(700, step);
  }

  /** Le bot propose des mots au fil du temps ; il ne trouve que si le dessin est assez avancé. */
  private botGuess(id: string, turn: number): void {
    const eye = BOT_EYE[this.botDifficulty()];
    const step = () => {
      if (this.state.turn !== turn || this.state.phase !== "draw" || this.state.found.some((f) => f.id === id)) return;
      const elapsed = 1 - (this.state.endsAt! - this.host.now()) / DESSIN_TIMINGS.draw;
      const enough = this.strokes.length >= 3 || this.inkSize > 160;
      if (enough && this.host.random() < eye * (0.12 + elapsed * 0.6)) return this.guess(id, this.word);
      if (enough && this.host.random() < 0.45) {
        const wrong = DRAW_WORDS[Math.floor(this.host.random() * DRAW_WORDS.length)]!;
        if (judgeGuess(wrong, this.word) === "non") this.guess(id, wrong);
      }
      this.later(5000 + this.host.random() * 7000, step);
    };
    this.later(9000 + this.host.random() * 9000, step);
  }
}

export const dessinMode: GameModeModule = { id: "dessin", create: (host) => new DrawGame(host) };
