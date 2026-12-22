import {
  ERRORS,
  KERMESSE_CARDS,
  KERMESSE_CELLS,
  KERMESSE_CORNERS,
  KERMESSE_DUEL_STAKE,
  KERMESSE_EXIT_PRICE,
  KERMESSE_GAME_EVERY,
  KERMESSE_LEVELS,
  KERMESSE_LOST_TURNS,
  KERMESSE_MAX_LEVEL,
  KERMESSE_PRIZES,
  KERMESSE_RESCUE,
  KERMESSE_SALARY,
  KERMESSE_SIZE,
  KERMESSE_START_CASH,
  kermesseAlleyCells,
  kermesseAlleyComplete,
  kermesseBuyoutPrice,
  kermesseRent,
  kermesseUpgradable,
  kermesseUpgradePrice,
  kermesseValue,
  kermesseWealth,
  shuffled,
  type GameSnapshot,
  type KermesseAuction,
  type KermesseCard,
  type KermessePawn,
  type KermesseStands,
  type KermesseState,
  type KermesseTurn,
  type RoundResult,
  type Standing,
} from "@rzparty/shared";
import { RoomError } from "../../rooms/RoomManager.ts";
import { BaseGame } from "../BaseGame.ts";
import type { GameHost, GameModeModule } from "../types.ts";

export const KERMESSE_TIMINGS = {
  intro: 3500,
  /** Lancer les dés (humain) : le temps d'agrandir ses stands. */
  rollTimeout: 30_000,
  choiceTimeout: 25_000,
  auctionTimeout: 18_000,
  botThink: 1000,
  dice: 1400,
  step: 230,
  show: 1900,
  card: 2900,
};

const tickets = (n: number) => `${n} ticket${n > 1 ? "s" : ""}`;

/**
 * Mode « La Grande Kermesse » : on fait le tour de la fête, on achète les stands où l'on s'arrête,
 * et les visiteurs paient. Une allée complète rapporte plus et s'agrandit avant chaque lancer.
 * Le nombre de tours est fixé d'avance et un joueur ruiné repart avec un coup de pouce : la partie
 * ne traîne pas et personne n'est éliminé. Le plus riche (tickets et stands) gagne.
 */
export class KermesseGame extends BaseGame {
  protected readonly mode = "kermesse" as const;
  private readonly rounds: number;
  private readonly auctions: boolean;
  private order: string[];
  private turnIndex = -1;
  private tour = 0;
  private pawns = new Map<string, KermessePawn>();
  private cash = new Map<string, number>();
  private stands: KermesseStands = {};
  private pot = 0;
  private turn: KermesseTurn | null = null;
  private auction: KermesseAuction | null = null;
  private bids = new Map<string, number>();
  private payment: KermesseState["payment"] = null;
  private log: string[] = [];
  private rollId = 0;
  /** Doubles d'affilée du joueur en cours. */
  private doubles = 0;
  private replay_ = false;
  private duelTarget: string | null = null;
  private deck: number[] = [];

  constructor(host: GameHost) {
    super(host);
    this.rounds = host.room.settings.kermesse.rounds;
    this.auctions = host.room.settings.kermesse.auctions;
    this.order = shuffled(() => host.random(), host.room.players.map((p) => p.id));
    for (const id of this.order) {
      this.pawns.set(id, { cell: 0, lost: null, plan: false });
      this.cash.set(id, KERMESSE_START_CASH);
    }
  }

  start(): void {
    this.setStage("kermesse", KERMESSE_TIMINGS.intro);
    this.goTo(KERMESSE_TIMINGS.intro, () => this.nextRound());
  }

  protected standings(): Standing[] {
    return this.order.map((playerId) => ({ playerId, lives: 0, score: this.wealth(playerId), eliminated: !this.host.room.findPlayer(playerId) }));
  }

  protected extraSnapshot(): Partial<GameSnapshot> {
    return {
      kermesse: {
        round: this.tour,
        rounds: this.rounds,
        order: [...this.order],
        pawns: Object.fromEntries([...this.pawns].map(([id, p]) => [id, { ...p }])),
        cash: Object.fromEntries(this.cash),
        wealth: Object.fromEntries(this.order.map((id) => [id, this.wealth(id)])),
        stands: structuredClone(this.stands),
        pot: this.pot,
        turn: this.turn ? { ...this.turn } : null,
        auction: this.auction ? { ...this.auction, done: [...this.auction.done] } : null,
        payment: this.payment,
        log: [...this.log],
      },
    };
  }

  playerRemoved(playerId: string): void {
    const wasTurn = this.turn?.playerId === playerId;
    const index = this.order.indexOf(playerId);
    this.order = this.order.filter((id) => id !== playerId);
    if (index >= 0 && index <= this.turnIndex) this.turnIndex--;
    this.pawns.delete(playerId);
    this.cash.delete(playerId);
    for (const c of this.owned(playerId)) delete this.stands[c];
    this.bids.delete(playerId);
    if (this.stage !== "kermesse") return this.host.changed();
    if (!this.order.length) return this.podium([]);
    if (wasTurn) {
      this.auction = null;
      return this.nextTurn();
    }
    if (this.turn?.phase === "duel" && this.turn.targets) {
      this.turn.targets = this.turn.targets.filter((id) => id !== playerId);
      if (!this.turn.targets.length) return this.endTurn();
    }
    this.host.changed();
    if (this.auction && !this.auction.result) this.checkAuction();
  }

  // ───────────── Outils ─────────────

  private name(id: string): string {
    return this.host.room.findPlayer(id)?.name ?? "?";
  }
  private money(id: string): number {
    return this.cash.get(id) ?? 0;
  }
  private wealth(id: string): number {
    return kermesseWealth(this.money(id), this.stands, id);
  }
  private owned(id: string): number[] {
    return Object.keys(this.stands).map(Number).filter((c) => this.stands[c]!.owner === id);
  }
  private die(): number {
    return 1 + Math.floor(this.host.random() * 6);
  }
  private note(text: string): void {
    this.log = [text, ...this.log].slice(0, 8);
  }
  private refresh(): void {
    this.setStage("kermesse", null);
  }

  /** Tickets qu'un bot garde toujours de côté, selon sa personnalité. */
  private reserve(id: string): number {
    switch (this.host.room.findPlayer(id)?.botPersonality) {
      case "agressif":
        return 40;
      case "lent-precis":
        return 220;
      case "glitch":
        return Math.floor(this.host.random() * 300);
      default:
        return 120;
    }
  }

  private gain(id: string, amount: number, from: string | null = null): void {
    if (amount <= 0 || !this.cash.has(id)) return;
    this.cash.set(id, this.money(id) + amount);
    this.payment = { id: (this.payment?.id ?? 0) + 1, from, to: id, amount };
  }

  /**
   * Paiement (à un joueur, ou à la fontaine si `to` est null). S'il manque des tickets, les stands
   * les moins chers sont revendus à moitié prix ; s'il n'y a plus rien à vendre, le joueur donne tout
   * ce qu'il a et repart avec un coup de pouce. Renvoie la phrase à ajouter au message.
   */
  private pay(from: string, to: string | null, amount: number): string {
    const sold: string[] = [];
    while (this.money(from) < amount) {
      const cheapest = this.owned(from).sort((a, b) => kermesseValue(this.stands, a) - kermesseValue(this.stands, b))[0];
      if (cheapest === undefined) break;
      this.cash.set(from, this.money(from) + Math.floor(kermesseValue(this.stands, cheapest) / 2));
      delete this.stands[cheapest];
      sold.push(KERMESSE_CELLS[cheapest]!.name);
    }
    const paid = Math.min(amount, this.money(from));
    this.cash.set(from, this.money(from) - paid);
    if (to) this.gain(to, paid, from);
    else {
      this.pot += paid;
      this.payment = { id: (this.payment?.id ?? 0) + 1, from, to: null, amount: paid };
    }
    if (paid < amount) {
      this.cash.set(from, KERMESSE_RESCUE);
      this.note(`${this.name(from)} est ruiné et repart avec ${KERMESSE_RESCUE} tickets.`);
      return ` Ruiné ! La kermesse lui offre ${KERMESSE_RESCUE} tickets pour repartir.`;
    }
    if (sold.length) {
      this.note(`${this.name(from)} revend : ${sold.join(", ")}.`);
      return ` Il a dû revendre : ${sold.join(", ")}.`;
    }
    return "";
  }

  // ───────────── Tours ─────────────

  private nextRound(): void {
    if (this.disposed) return;
    if (!this.order.length) return this.podium([]);
    if (this.tour >= this.rounds) return this.finish();
    // Un mini-jeu de temps en temps, pour tout le monde.
    if (this.tour > 0 && this.tour % KERMESSE_GAME_EVERY === 0 && this.purposeDone !== this.tour) {
      this.purposeDone = this.tour;
      this.turn = null;
      if (this.startMiniGame([...this.order], "kermesse")) return;
    }
    this.tour++;
    this.turnIndex = -1;
    this.nextTurn();
  }
  /** Tour après lequel le mini-jeu a déjà été joué. */
  private purposeDone = 0;

  private finish(): void {
    const best = Math.max(...this.order.map((id) => this.wealth(id)));
    this.turn = null;
    this.podium(this.order.filter((id) => this.wealth(id) === best));
  }

  private nextTurn(): void {
    if (this.disposed) return;
    this.turnIndex++;
    this.doubles = 0;
    const id = this.order[this.turnIndex];
    if (!id) return this.nextRound();
    this.beginTurn(id);
  }

  private beginTurn(id: string, again = false): void {
    const pawn = this.pawns.get(id)!;
    this.replay_ = false;
    this.auction = null;
    const bot = this.isBotOrAway(id);
    const wait = bot ? KERMESSE_TIMINGS.botThink : KERMESSE_TIMINGS.rollTimeout;
    this.turn = {
      playerId: id,
      phase: "roll",
      dice: null,
      rollId: this.rollId,
      message: pawn.lost !== null ? "est perdu dans le Labyrinthe des miroirs" : again ? "a fait un double et rejoue !" : "va lancer les dés",
      offer: null,
      targets: null,
      card: null,
      endsAt: this.host.now() + wait,
    };
    if (bot) this.botUpgrades(id);
    this.refresh();
    this.goTo(wait, () => {
      // Un bot (ou un absent) sort du Labyrinthe avec son plan, ou en payant s'il est à l'aise.
      if (pawn.lost !== null && this.isBotOrAway(id)) {
        if (pawn.plan) return this.exit(id, "plan");
        if (this.money(id) > KERMESSE_EXIT_PRICE + 300) return this.exit(id, "tickets");
      }
      this.roll(id);
    });
  }

  /** Un bot agrandit ses allées complètes, le stand le plus rentable d'abord. */
  private botUpgrades(id: string): void {
    const keep = this.reserve(id) + 100;
    for (let k = 0; k < 3; k++) {
      const best = kermesseUpgradable(this.stands, id, this.money(id) - keep).sort((a, b) => kermesseUpgradePrice(b) - kermesseUpgradePrice(a))[0];
      if (best === undefined) return;
      this.upgrade(id, best);
    }
  }

  private upgrade(id: string, cell: number): void {
    const s = this.stands[cell]!;
    this.cash.set(id, this.money(id) - kermesseUpgradePrice(cell));
    s.level++;
    this.note(`${this.name(id)} agrandit « ${KERMESSE_CELLS[cell]!.name} » : ${KERMESSE_LEVELS[s.level]!.toLowerCase()}.`);
  }

  private roll(id: string): void {
    const turn = this.turn;
    if (!turn || turn.playerId !== id || turn.phase !== "roll") return;
    const pawn = this.pawns.get(id)!;
    const dice: [number, number] = [this.die(), this.die()];
    const double = dice[0] === dice[1];
    const total = dice[0] + dice[1];
    turn.dice = dice;
    turn.rollId = ++this.rollId;
    turn.endsAt = null;
    turn.phase = "dice";
    let then: () => void = () => this.walk(id, total);
    if (pawn.lost !== null) {
      if (double) {
        pawn.lost = null;
        turn.message = `fait un double (${dice[0]} et ${dice[1]}) et trouve la sortie du Labyrinthe !`;
      } else if (pawn.lost + 1 >= KERMESSE_LOST_TURNS) {
        pawn.lost = null;
        turn.message = `fait ${total}. ${KERMESSE_LOST_TURNS} essais : on le raccompagne dehors contre ${tickets(KERMESSE_EXIT_PRICE)}.${this.pay(id, null, KERMESSE_EXIT_PRICE)}`;
      } else {
        pawn.lost++;
        turn.message = `fait ${total}, pas de double… il se cogne encore dans un miroir.`;
        then = () => this.endTurn();
      }
    } else {
      this.doubles = double ? this.doubles + 1 : 0;
      this.replay_ = double;
      turn.message = `fait ${total}${double ? ", un double !" : ""}`;
      if (this.doubles >= 3) {
        turn.message = "fait un troisième double d'affilée… la tête qui tourne, direction le Labyrinthe !";
        then = () => (this.getLost(id), this.refresh(), this.goTo(KERMESSE_TIMINGS.show, () => this.endTurn()));
      }
    }
    this.refresh();
    this.goTo(KERMESSE_TIMINGS.dice + (pawn.lost !== null ? 500 : 0), then);
  }

  private exit(id: string, how: "tickets" | "plan"): void {
    const pawn = this.pawns.get(id)!;
    const turn = this.turn!;
    if (how === "plan") {
      pawn.plan = false;
      turn.message = "sort son plan et quitte le Labyrinthe : aux dés !";
    } else {
      this.pay(id, null, KERMESSE_EXIT_PRICE);
      turn.message = `paie ${tickets(KERMESSE_EXIT_PRICE)} et sort du Labyrinthe : aux dés !`;
    }
    pawn.lost = null;
    const wait = this.isBotOrAway(id) ? KERMESSE_TIMINGS.botThink : KERMESSE_TIMINGS.rollTimeout;
    turn.endsAt = this.host.now() + wait;
    this.refresh();
    this.goTo(wait, () => this.roll(id));
  }

  private getLost(id: string): void {
    const pawn = this.pawns.get(id)!;
    pawn.cell = KERMESSE_CORNERS.labyrinthe;
    pawn.lost = 0;
    this.replay_ = false;
    this.note(`${this.name(id)} se perd dans le Labyrinthe.`);
  }

  // ───────────── Déplacements ─────────────

  private walk(id: string, steps: number): void {
    const pawn = this.pawns.get(id);
    if (!pawn || !this.turn) return;
    this.turn.phase = "move";
    if (steps === 0) return this.land(id);
    const dir = steps > 0 ? 1 : -1;
    pawn.cell = (pawn.cell + dir + KERMESSE_SIZE) % KERMESSE_SIZE;
    // La recette du tour, en passant l'Entrée (dans le bon sens).
    if (dir > 0 && pawn.cell === KERMESSE_CORNERS.entree) {
      this.gain(id, KERMESSE_SALARY);
      this.note(`${this.name(id)} passe l'Entrée : +${KERMESSE_SALARY}.`);
    }
    this.refresh();
    this.goTo(KERMESSE_TIMINGS.step, () => this.walk(id, steps - dir));
  }

  private land(id: string): void {
    const pawn = this.pawns.get(id)!;
    const cell = KERMESSE_CELLS[pawn.cell]!;
    const done = () => this.endTurn();
    switch (cell.kind) {
      case "stand":
      case "train":
        return this.landOnStand(id, pawn.cell);
      case "surprise":
        return this.drawCard(id);
      case "duel":
        return this.askDuel(id);
      case "entree":
        return this.effect("s'arrête à l'Entrée et compte sa recette.", done);
      case "labyrinthe":
        return this.effect("visite le Labyrinthe des miroirs, sans se perdre.", done);
      case "fontaine": {
        const won = this.pot;
        this.pot = 0;
        if (!won) return this.effect("fait un vœu à la fontaine… elle est vide pour l'instant.", done);
        this.gain(id, won);
        this.note(`${this.name(id)} vide la fontaine : +${won}.`);
        return this.effect(`fait un vœu et ramasse toute la fontaine : +${tickets(won)} !`, done);
      }
      case "clown":
        return this.effect("suit le clown farceur… et se perd dans le Labyrinthe des miroirs !", () => {
          this.getLost(id);
          this.refresh();
          this.goTo(1200, done);
        });
      case "taxe": {
        const due = Math.min(150, Math.max(10, Math.round(this.money(id) / 50) * 5));
        const extra = this.pay(id, null, due);
        return this.effect(`participe au grand nettoyage : ${tickets(due)} pour la fontaine.${extra}`, done);
      }
    }
  }

  private landOnStand(id: string, cell: number): void {
    const info = KERMESSE_CELLS[cell]!;
    const s = this.stands[cell];
    if (!s) {
      if (this.money(id) < info.price!) {
        return this.effect(`n'a pas assez de tickets pour « ${info.name} » (${info.price}).`, () => this.startAuction(cell));
      }
      return this.offer(id, "buy", cell, info.price!, `peut acheter « ${info.name} » pour ${tickets(info.price!)}`);
    }
    if (s.owner === id) {
      const price = kermesseUpgradePrice(cell);
      if (info.kind === "stand" && s.level < KERMESSE_MAX_LEVEL && this.money(id) >= price) {
        return this.offer(id, "upgrade", cell, price, `est chez lui et peut agrandir « ${info.name} » pour ${tickets(price)}`);
      }
      return this.effect(`fait une pause chez lui, à « ${info.name} ».`, () => this.endTurn());
    }
    const rent = kermesseRent(this.stands, cell);
    const owner = s.owner;
    const extra = this.pay(id, owner, rent);
    this.note(`${this.name(id)} paie ${rent} à ${this.name(owner)} (${info.name}).`);
    this.effect(`s'amuse à « ${info.name} » et paie ${tickets(rent)} à ${this.name(owner)}.${extra}`, () => {
      const price = kermesseBuyoutPrice(this.stands, cell);
      if (price === null || this.stands[cell]?.owner !== owner || this.money(id) < price) return this.endTurn();
      this.offer(id, "buyout", cell, price, `peut racheter « ${info.name} » à ${this.name(owner)} pour ${tickets(price)}`);
    });
  }

  private effect(text: string, then: () => void): void {
    if (!this.turn) return then();
    this.turn.phase = "effect";
    this.turn.message = text;
    this.turn.offer = null;
    this.turn.endsAt = null;
    this.refresh();
    // Un message long reste affiché plus longtemps.
    this.goTo(KERMESSE_TIMINGS.show + Math.max(0, text.length - 60) * 22, then);
  }

  // ───────────── Achats ─────────────

  private offer(id: string, phase: "buy" | "upgrade" | "buyout", cell: number, price: number, message: string): void {
    const turn = this.turn!;
    const bot = this.isBotOrAway(id);
    const wait = bot ? KERMESSE_TIMINGS.botThink : KERMESSE_TIMINGS.choiceTimeout;
    turn.phase = phase;
    turn.offer = { cell, price };
    turn.message = message;
    turn.endsAt = this.host.now() + wait;
    this.refresh();
    this.goTo(wait, () => this.answer(id, this.isBotOrAway(id) && this.botWants(id, phase, cell, price)));
  }

  /** Ce qu'une case apporterait à ce joueur : combien de l'allée il aurait déjà. */
  private alleyShare(id: string, cell: number): { mine: number; rival: boolean } {
    const c = KERMESSE_CELLS[cell]!;
    if (c.kind !== "stand") return { mine: 0, rival: false };
    const others = kermesseAlleyCells(c.alley!).filter((x) => x !== cell).map((x) => this.stands[x]?.owner);
    return { mine: others.filter((o) => o === id).length, rival: others[0] !== undefined && others[0] === others[1] && others[0] !== id };
  }

  private botWants(id: string, phase: "buy" | "upgrade" | "buyout", cell: number, price: number): boolean {
    const left = this.money(id) - price;
    const { mine, rival } = this.alleyShare(id, cell);
    if (phase === "buyout") return left >= this.reserve(id) + (mine === 2 ? 0 : 400) && mine >= 1;
    const keep = mine >= 1 || rival ? this.reserve(id) / 2 : this.reserve(id);
    // Vers la fin, agrandir ne rapporte presque plus de visites, mais la valeur du stand compte autant que les tickets.
    return left >= keep;
  }

  private answer(id: string, yes: boolean): void {
    const turn = this.turn;
    const offer = turn?.offer;
    if (!turn || turn.playerId !== id || !offer) return;
    const phase = turn.phase;
    const { cell, price } = offer;
    const info = KERMESSE_CELLS[cell]!;
    turn.offer = null;
    if (!yes) {
      if (phase === "buy") return this.startAuction(cell);
      return this.endTurn();
    }
    if (phase === "upgrade") {
      this.upgrade(id, cell);
      return this.effect(`agrandit « ${info.name} » : ${KERMESSE_LEVELS[this.stands[cell]!.level]!.toLowerCase()} !`, () => this.endTurn());
    }
    if (phase === "buyout") {
      const s = this.stands[cell]!;
      const owner = s.owner;
      this.pay(id, owner, price);
      s.owner = id;
      this.note(`${this.name(id)} rachète « ${info.name} » à ${this.name(owner)} pour ${price}.`);
      return this.effect(`rachète « ${info.name} » à ${this.name(owner)} !${this.alleyNews(id, cell)}`, () => this.endTurn());
    }
    this.cash.set(id, this.money(id) - price);
    this.take(id, cell, price);
    this.effect(`achète « ${info.name} » !${this.alleyNews(id, cell)}`, () => this.endTurn());
  }

  private take(id: string, cell: number, price: number): void {
    this.stands[cell] = { owner: id, level: 0 };
    this.note(`${this.name(id)} achète « ${KERMESSE_CELLS[cell]!.name} » pour ${price}.`);
  }

  private alleyNews(id: string, cell: number): string {
    return kermesseAlleyComplete(this.stands, cell, id) ? " Allée complète : les prix grimpent, et il peut l'agrandir avant chaque lancer !" : "";
  }

  // ───────────── Enchères ─────────────

  /** Enchère secrète : chacun fait une seule offre, la plus haute l'emporte et paie son offre. */
  private startAuction(cell: number): void {
    const min = Math.max(5, Math.round((KERMESSE_CELLS[cell]!.price ?? 0) / 10) * 5);
    const able = this.order.filter((id) => this.money(id) >= min);
    if (!this.auctions || this.order.length < 2 || !able.length || !this.turn) return this.endTurn();
    this.bids = new Map(this.order.filter((id) => !able.includes(id)).map((id) => [id, 0]));
    this.auction = { cell, min, done: [...this.bids.keys()], result: null };
    this.turn.phase = "auction";
    this.turn.offer = null;
    this.turn.message = `laisse « ${KERMESSE_CELLS[cell]!.name} » : enchère secrète pour tout le monde !`;
    const anyHuman = able.some((id) => !this.isBotOrAway(id));
    const wait = anyHuman ? KERMESSE_TIMINGS.auctionTimeout : 3500;
    this.turn.endsAt = this.host.now() + wait;
    this.refresh();
    const current = this.auction;
    for (const id of able) {
      if (!this.isBotOrAway(id)) continue;
      this.later(900 + this.host.random() * 1800, () => {
        if (this.auction === current && !current.result) this.bid(id, this.botBid(id, cell, min));
      });
    }
    this.goTo(wait, () => this.closeAuction());
  }

  private botBid(id: string, cell: number, min: number): number {
    const price = KERMESSE_CELLS[cell]!.price ?? 0;
    const { mine, rival } = this.alleyShare(id, cell);
    const envy = 0.5 + this.host.random() * 0.5 + mine * 0.25 + (rival ? 0.2 : 0);
    const max = this.money(id) - this.reserve(id) / 2;
    const amount = Math.floor(Math.min(price * envy, max) / 5) * 5;
    return amount >= min ? amount : 0;
  }

  private bid(id: string, amount: number): void {
    const a = this.auction;
    if (!a || a.result || this.bids.has(id) || !this.cash.has(id)) return;
    this.bids.set(id, amount);
    a.done.push(id);
    this.host.changed();
    this.checkAuction();
  }

  private checkAuction(): void {
    if (this.order.every((id) => this.bids.has(id))) this.goTo(500, () => this.closeAuction());
  }

  private closeAuction(): void {
    const a = this.auction;
    if (!a || a.result || !this.turn) return;
    const best = Math.max(0, ...this.bids.values());
    // Égalité : le sort décide entre les meilleures offres (aucun avantage au plus rapide).
    const top = this.order.filter((id) => best >= a.min && this.bids.get(id) === best && this.money(id) >= best);
    const winner = top.length ? top[Math.floor(this.host.random() * top.length)]! : null;
    a.result = { winner, price: winner ? best : 0 };
    this.turn.endsAt = null;
    if (winner) {
      this.cash.set(winner, this.money(winner) - best);
      this.take(winner, a.cell, best);
    }
    this.refresh();
    this.goTo(KERMESSE_TIMINGS.show + 900, () => {
      this.auction = null;
      this.endTurn();
    });
  }

  // ───────────── Surprises ─────────────

  private drawCard(id: string): void {
    // On épuise le paquet avant de le mélanger : pas deux fois la même carte de suite.
    if (!this.deck.length) this.deck = shuffled(() => this.host.random(), KERMESSE_CARDS.map((_, i) => i));
    const card = KERMESSE_CARDS[this.deck.pop()!]!;
    const turn = this.turn!;
    turn.phase = "card";
    turn.card = { icon: card.icon, text: card.text };
    turn.message = "ouvre une surprise…";
    turn.endsAt = null;
    this.refresh();
    this.goTo(KERMESSE_TIMINGS.card, () => {
      turn.card = null;
      this.applyCard(id, card);
    });
  }

  private applyCard(id: string, card: KermesseCard): void {
    const e = card.effect;
    const done = () => this.endTurn();
    const others = this.order.filter((o) => o !== id);
    switch (e.type) {
      case "cash":
        if (e.amount >= 0) {
          this.gain(id, e.amount);
          return this.effect(`gagne ${tickets(e.amount)}.`, done);
        }
        return this.effect(`verse ${tickets(-e.amount)} à la fontaine.${this.pay(id, null, -e.amount)}`, done);
      case "each": {
        if (e.amount >= 0) {
          // Un cadeau n'oblige personne à vendre un stand : on donne ce qu'on a.
          let sum = 0;
          for (const o of others) {
            const gift = Math.min(e.amount, this.money(o));
            this.cash.set(o, this.money(o) - gift);
            sum += gift;
          }
          this.gain(id, sum);
          return this.effect(`reçoit ${tickets(sum)} en cadeau.`, done);
        }
        let extra = "";
        for (const o of others) extra ||= this.pay(id, o, -e.amount);
        return this.effect(`offre ${tickets(-e.amount)} à chacun.${extra}`, done);
      }
      case "perStand": {
        const n = this.owned(id).length;
        if (!n) return this.effect("n'a aucun stand : rien à payer !", done);
        const due = n * -e.amount;
        return this.effect(`paie ${tickets(due)} pour ses ${n} stand${n > 1 ? "s" : ""}.${this.pay(id, null, due)}`, done);
      }
      case "goto":
        return this.walk(id, (e.cell - this.pawns.get(id)!.cell + KERMESSE_SIZE) % KERMESSE_SIZE);
      case "step":
        return this.walk(id, e.steps);
      case "perdu":
        this.getLost(id);
        return this.effect("se retrouve dans le Labyrinthe des miroirs.", done);
      case "plan":
        this.pawns.get(id)!.plan = true;
        return this.effect("range le plan du Labyrinthe dans sa poche.", done);
      case "deco": {
        const best = this.owned(id)
          .filter((c) => KERMESSE_CELLS[c]!.kind === "stand" && this.stands[c]!.level < KERMESSE_MAX_LEVEL)
          .sort((a, b) => kermesseUpgradePrice(b) - kermesseUpgradePrice(a))[0];
        if (best === undefined) {
          this.gain(id, 60);
          return this.effect("n'a pas de stand à décorer : +60 tickets à la place.", done);
        }
        this.stands[best]!.level++;
        return this.effect(`voit « ${KERMESSE_CELLS[best]!.name} » gagner un niveau !`, done);
      }
    }
  }

  // ───────────── Duels et mini-jeux ─────────────

  private askDuel(id: string): void {
    const turn = this.turn!;
    const targets = this.order.filter((o) => o !== id);
    if (!targets.length) return this.endTurn();
    turn.phase = "duel";
    turn.targets = targets;
    turn.message = `choisit son adversaire : le gagnant prend ${tickets(KERMESSE_DUEL_STAKE)} au perdant`;
    const wait = this.isBotOrAway(id) ? KERMESSE_TIMINGS.botThink : KERMESSE_TIMINGS.choiceTimeout;
    turn.endsAt = this.host.now() + wait;
    this.refresh();
    this.goTo(wait, () => {
      const left = turn.targets ?? [];
      // Un bot (ou un joueur qui n'a pas choisi) défie le plus riche.
      const richest = [...left].sort((a, b) => this.money(b) - this.money(a))[0];
      if (richest) this.startDuel(id, richest);
      else this.endTurn();
    });
  }

  private startDuel(id: string, target: string): void {
    const turn = this.turn!;
    turn.targets = null;
    turn.endsAt = null;
    this.duelTarget = target;
    if (!this.startMiniGame([id, target], "kermesseduel")) this.endTurn();
  }

  protected onMiniGameDone(ranking: string[][]): void {
    if (this.purpose === "kermesseduel") return this.afterDuel(ranking);
    const changes: RoundResult["changes"] = [];
    let place = 0;
    for (const group of ranking) {
      const prize = KERMESSE_PRIZES[place] ?? 10;
      for (const id of group) {
        if (!this.cash.has(id)) continue;
        this.gain(id, prize);
        changes.push({ playerId: id, points: prize });
      }
      place += group.length;
    }
    this.showResults(ranking, changes, () => {
      this.leaveMiniGame();
      this.nextRound();
    });
  }

  private afterDuel(ranking: string[][]): void {
    const id = this.turn?.playerId;
    const target = this.duelTarget;
    this.duelTarget = null;
    const first = ranking[0] ?? [];
    const pair = id && target && this.cash.has(id) && this.cash.has(target) ? [id, target] : [];
    const winner = pair.length && first.length === 1 ? pair.find((p) => first.includes(p)) : undefined;
    const loser = winner ? pair.find((p) => p !== winner) : undefined;
    const stake = loser ? Math.min(KERMESSE_DUEL_STAKE, this.money(loser)) : 0;
    const changes: RoundResult["changes"] = winner && loser ? [{ playerId: winner, points: stake }, { playerId: loser, points: -stake }] : [];
    this.showResults(ranking, changes, () => {
      this.leaveMiniGame();
      if (!this.turn || !this.order.length) return this.nextTurn();
      // Le lanceur est parti pendant le duel : au suivant.
      if (!id || !this.cash.has(id)) return this.nextTurn();
      if (!winner || !loser) return this.effect("fait match nul au duel : personne ne paie.", () => this.endTurn());
      if (this.cash.has(loser)) this.pay(loser, winner, Math.min(stake, this.money(loser)));
      this.note(`Duel : ${this.name(winner)} prend ${stake} à ${this.name(loser)}.`);
      this.effect(winner === id ? `gagne son duel et prend ${tickets(stake)} à ${this.name(loser)} !` : `perd son duel : ${tickets(stake)} pour ${this.name(winner)}.`, () => this.endTurn());
    });
  }

  private leaveMiniGame(): void {
    this.module = null;
    this.participants = [];
  }

  private endTurn(): void {
    if (this.disposed) return;
    const turn = this.turn;
    if (!turn) return this.nextTurn();
    turn.phase = "done";
    turn.offer = null;
    turn.targets = null;
    turn.card = null;
    turn.endsAt = null;
    this.auction = null;
    const again = this.replay_ && this.pawns.get(turn.playerId)?.lost === null;
    this.refresh();
    this.goTo(450, () => (again ? this.beginTurn(turn.playerId, true) : this.nextTurn()));
  }

  // ───────────── Actions des joueurs ─────────────

  action(playerId: string, raw: unknown): void {
    const a = raw as { type?: unknown; cell?: unknown; amount?: unknown; target?: unknown; with?: unknown } | null;
    const turn = this.turn;
    if (this.stage !== "kermesse" || !turn) throw new RoomError(ERRORS.notYourTurn);
    // Tout le monde peut enchérir, une seule fois.
    if (a?.type === "bid") {
      const auction = this.auction;
      if (!auction || auction.result || auction.done.includes(playerId) || !this.cash.has(playerId)) throw new RoomError("Cette enchère est terminée pour toi.");
      const amount = a.amount;
      if (typeof amount !== "number" || !Number.isInteger(amount) || amount < 0) throw new RoomError(ERRORS.badRequest);
      if (amount > this.money(playerId)) throw new RoomError("Tu n'as pas assez de tickets.");
      if (amount > 0 && amount < auction.min) throw new RoomError(`L'enchère commence à ${tickets(auction.min)}.`);
      return this.bid(playerId, amount);
    }
    if (turn.playerId !== playerId) throw new RoomError(ERRORS.notYourTurn);
    switch (a?.type) {
      case "roll":
        if (turn.phase !== "roll") throw new RoomError(ERRORS.notYourTurn);
        return this.roll(playerId);
      case "exit": {
        const pawn = this.pawns.get(playerId)!;
        if (turn.phase !== "roll" || pawn.lost === null) throw new RoomError(ERRORS.badRequest);
        if (a.with === "plan" && pawn.plan) return this.exit(playerId, "plan");
        if (a.with !== "tickets") throw new RoomError(ERRORS.badRequest);
        if (this.money(playerId) < KERMESSE_EXIT_PRICE) throw new RoomError("Tu n'as pas assez de tickets.");
        return this.exit(playerId, "tickets");
      }
      case "upgrade":
        if (turn.phase !== "roll" || typeof a.cell !== "number" || !kermesseUpgradable(this.stands, playerId, this.money(playerId)).includes(a.cell)) throw new RoomError(ERRORS.badRequest);
        this.upgrade(playerId, a.cell);
        return this.refresh();
      case "accept":
      case "decline":
        if (!turn.offer) throw new RoomError(ERRORS.badRequest);
        return this.answer(playerId, a.type === "accept");
      case "duel":
        if (turn.phase !== "duel" || typeof a.target !== "string" || !turn.targets?.includes(a.target)) throw new RoomError(ERRORS.badRequest);
        return this.startDuel(playerId, a.target);
      default:
        throw new RoomError(ERRORS.badRequest);
    }
  }
}

export const kermesseMode: GameModeModule = { id: "kermesse", create: (host) => new KermesseGame(host) };
