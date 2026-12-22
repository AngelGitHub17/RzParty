import {
  KERMESSE_ALLEYS,
  KERMESSE_ALLEY_BONUS,
  KERMESSE_CELLS,
  KERMESSE_EXIT_PRICE,
  KERMESSE_LEVELS,
  KERMESSE_LOST_TURNS,
  KERMESSE_MAX_LEVEL,
  PLAYER_COLORS,
  kermesseAlleyCells,
  kermesseAlleyComplete,
  kermesseBaseRent,
  kermesseBuyoutPrice,
  kermesseRent,
  kermesseUpgradable,
  kermesseUpgradePrice,
  type KermesseState,
  type PublicPlayer,
  type RoomSnapshot,
} from "@rzparty/shared";
import type { ViewLayout } from "@rzparty/minigames/client";
import { clear, everyFrame, h } from "../ui/dom.ts";
import { playerAvatar } from "../ui/avatar.ts";
import { serverNow } from "./clock.ts";
import { kermesseGrid } from "./kermesseGrid.ts";
import { sendAction, with3D } from "./modeKit.ts";
import { coins, diceRoll, payOut, pop } from "./sfx.ts";
import type { KermesseScene } from "../three/kermesseScene.ts";

const TICKET = "🎟️";
/** Espaces insécables dans les guillemets : « Petit train » ne se coupe pas au mauvais endroit. */
const nb = (text: string): string => text.replace(/« /g, "«\u00a0").replace(/ »/g, "\u00a0»").replace(/ ([?!:])/g, "\u00a0$1");
const hexOf = (p: PublicPlayer | undefined): string => (p ? (PLAYER_COLORS[p.color]?.hex ?? "#999") : "#999");

/**
 * Mode « La Grande Kermesse ». Le plateau (3D, ou à plat sur la manette et sans WebGL), puis juste
 * dessous ce qu'il y a à faire, puis la situation de chacun. Toucher une case montre sa fiche.
 */
export class KermesseView {
  private readonly el: HTMLElement;
  private readonly banner = h("div", { class: "km__banner", attrs: { "aria-live": "polite" } });
  private readonly grid = h("div", { class: "km__grid" });
  private readonly board = h("div", { class: "km__board" }, this.grid);
  private readonly dock = h("div", { class: "km__dock" });
  private readonly side = h("div", { class: "km__side" });
  private readonly cells: HTMLButtonElement[] = [];
  private readonly centre = h("div", { class: "km__centre" });
  private room: RoomSnapshot | null = null;
  private scene: KermesseScene | null = null;
  private gone = false;
  private dockKey = "";
  private sideKey = "";
  private rollId = -1;
  private paymentId = -1;
  private info: number | null = null;
  private readonly stop: () => void;

  constructor(root: HTMLElement, private readonly layout: ViewLayout, private readonly meId: string | null) {
    KERMESSE_CELLS.forEach((c, i) => {
      const { col, row } = kermesseGrid(i);
      const btn = h("button", {
        class: `km__cell km__cell--${c.kind}`,
        style: { "grid-column": String(col + 1), "grid-row": String(row + 1), "--alley": c.alley !== undefined ? KERMESSE_ALLEYS[c.alley]!.hex : "transparent" },
        attrs: { type: "button", "aria-label": c.name, title: c.name },
        on: { click: () => this.openInfo(i) },
      });
      this.cells.push(btn);
      this.grid.append(btn);
    });
    this.grid.append(this.centre);
    this.el = h(
      "section",
      { class: `km km--${layout}` },
      h("div", { class: "km__main" }, this.banner, this.board, layout === "tv" ? null : this.dock),
      h("aside", { class: "km__aside" }, this.side),
    );
    root.append(this.el);
    this.stop = everyFrame(() => this.tick());
    // La télé et l'écran individuel ont le plateau en 3D ; la manette garde le plan, plus lisible en petit.
    if (layout !== "pad") {
      with3D(this.board, () => import("../three/kermesseScene.ts"), ({ KermesseScene }, host) => {
        if (this.gone) return false;
        this.scene = new KermesseScene(host, layout === "tv", (cell) => this.openInfo(cell));
        const s = this.room?.game?.kermesse;
        if (s && this.room) this.scene.update(s, this.room.players);
        if (layout === "solo") {
          const toggle = h("button", { class: "km__toggle", attrs: { type: "button" }, text: "🗺️ Plan" });
          toggle.addEventListener("click", () => {
            const flat = this.board.classList.toggle("is-flat");
            toggle.textContent = flat ? "🎪 3D" : "🗺️ Plan";
          });
          this.board.append(toggle);
        }
        return true;
      });
    }
  }

  destroy(): void {
    this.gone = true;
    this.scene?.destroy();
    this.stop();
    this.closeInfo();
    this.el.remove();
  }

  private player(id: string | null | undefined): PublicPlayer | undefined {
    return this.room?.players.find((p) => p.id === id);
  }

  update(room: RoomSnapshot): void {
    this.room = room;
    const s = room.game?.kermesse;
    if (!s) return;
    this.scene?.update(s, room.players);
    this.renderBanner(s);
    this.renderGrid(s);
    this.renderDock(s);
    this.renderSide(s);
    this.sounds(s);
  }

  private sounds(s: KermesseState): void {
    const roll = s.turn?.rollId ?? this.rollId;
    if (this.rollId >= 0 && roll !== this.rollId && s.turn?.dice) diceRoll();
    this.rollId = Math.max(0, roll);
    const pay = s.payment?.id ?? 0;
    if (this.paymentId >= 0 && pay !== this.paymentId && s.payment) {
      if (s.payment.to && (this.meId === null || s.payment.to === this.meId)) coins();
      else if (s.payment.from === this.meId) payOut();
    }
    this.paymentId = pay;
  }

  // ───────────── Ce qui se passe ─────────────

  private renderBanner(s: KermesseState): void {
    clear(this.banner);
    const t = s.turn;
    const who = this.player(t?.playerId);
    this.banner.append(h("span", { class: "km__round", text: s.round ? `Tour ${s.round}/${s.rounds}` : "Ouverture" }));
    if (!t || !who) {
      this.banner.append(h("span", { text: "La kermesse ouvre ses portes : achète des stands et fais payer les visiteurs !" }));
      return;
    }
    this.banner.append(
      playerAvatar(who, { size: 32 }),
      h("span", { class: "km__say" }, h("strong", { text: t.playerId === this.meId ? "Tu" : who.name }), ` ${nb(t.playerId === this.meId ? toYou(t.message) : t.message)}`),
    );
    if (t.dice && (t.phase === "dice" || t.phase === "move")) this.banner.append(h("span", { class: "km__dice" }, ...t.dice.map((d) => h("b", { text: String(d) }))));
  }

  // ───────────── Plan à plat ─────────────

  private renderGrid(s: KermesseState): void {
    const at = s.auction?.cell ?? s.turn?.offer?.cell ?? (s.turn ? s.pawns[s.turn.playerId]?.cell : undefined);
    this.cells.forEach((el, i) => {
      const c = KERMESSE_CELLS[i]!;
      const owned = s.stands[i];
      const owner = this.player(owned?.owner);
      const here = s.order.filter((id) => s.pawns[id]?.cell === i);
      const key = `${owned?.owner}|${owned?.level}|${here.join()}|${i === at}|${c.kind === "fontaine" ? s.pot : ""}|${owned ? kermesseRent(s.stands, i) : ""}`;
      if (el.dataset.key === key) return;
      el.dataset.key = key;
      el.classList.toggle("is-here", i === at);
      el.classList.toggle("is-owned", Boolean(owner));
      el.style.setProperty("--owner", owner ? hexOf(owner) : "transparent");
      clear(el);
      el.append(h("span", { class: "km__icon", text: c.icon }));
      const tag = owned ? String(kermesseRent(s.stands, i)) : c.price ? String(c.price) : c.kind === "fontaine" ? String(s.pot) : "";
      if (tag) el.append(h("small", { text: tag }));
      if (owned?.level) el.append(h("span", { class: "km__stars", text: "★".repeat(owned.level) }));
      if (here.length) el.append(h("span", { class: "km__pawns" }, ...here.map((id) => h("i", { style: { background: hexOf(this.player(id)) }, attrs: { title: this.player(id)?.name ?? "" } }))));
      el.setAttribute("aria-label", `${c.name}${owner ? `, à ${owner.name}` : c.price ? `, à vendre ${c.price}` : ""}${here.length ? `, ${here.map((id) => this.player(id)?.name).join(", ")}` : ""}`);
    });
    clear(this.centre);
    this.centre.append(h("span", { text: "🎪" }), h("strong", { text: "La Grande Kermesse" }), h("small", { text: "Touche une case pour voir sa fiche" }));
  }

  // ───────────── À faire ─────────────

  private renderDock(s: KermesseState): void {
    if (this.layout === "tv") return;
    const t = s.turn;
    const me = this.meId;
    const mine = me !== null && t?.playerId === me;
    const cash = me ? (s.cash[me] ?? 0) : 0;
    const key = JSON.stringify([mine, t?.phase, t?.playerId, t?.offer, t?.targets, t?.card, s.auction, cash, me && s.pawns[me]?.lost, me && s.pawns[me]?.plan, mine && t?.phase === "roll" ? s.stands : 0]);
    if (key === this.dockKey) return;
    // Une enchère en cours de saisie ne doit pas être effacée quand un autre joueur répond.
    const typing = this.dock.querySelector<HTMLElement>("[data-auction]");
    const mustKeep = typing && s.auction && !s.auction.result && typing.dataset.auction === String(s.auction.cell) && me && !s.auction.done.includes(me);
    this.dockKey = key;
    if (mustKeep) return;
    clear(this.dock);
    if (!me || !(me in s.cash)) return;
    const timer = () => h("p", { class: "muted km__timer", attrs: { "data-deadline": "" } });
    const card = (title: string, ...body: (Node | null)[]) => h("div", { class: "km__card km__card--mine" }, h("h2", { text: nb(title) }), ...body);

    if (s.auction) return void this.dock.append(this.auctionCard(s, me, cash));
    if (t?.card) return void this.dock.append(h("div", { class: "km__card km__surprise" }, h("span", { class: "km__surprise-icon", text: t.card.icon }), h("p", { text: t.card.text })));
    if (!mine || !t) {
      const who = this.player(t?.playerId);
      this.dock.append(h("div", { class: "km__card" }, h("p", { class: "km__purse" }, h("strong", { text: `${cash} ${TICKET}` }), h("span", { class: "muted", text: "en poche" })), h("p", { class: "muted", text: who ? `C'est au tour de ${who.name}.` : "On prépare la suite…" })));
      return;
    }
    if (t.phase === "roll") {
      const pawn = s.pawns[me]!;
      const upgradable = kermesseUpgradable(s.stands, me, cash);
      this.dock.append(
        card(
          pawn.lost !== null ? "Tu es perdu dans le Labyrinthe !" : "À toi de jouer !",
          pawn.lost !== null ? h("p", { text: `Fais un double pour trouver la sortie (essai ${pawn.lost + 1} sur ${KERMESSE_LOST_TURNS}), ou sors tout de suite.` }) : null,
          h("button", { class: "btn btn--go btn--big", attrs: { type: "button" }, text: pawn.lost !== null ? "🎲 Tenter un double" : "🎲 Lancer les dés", on: { click: () => void sendAction({ type: "roll" }) } }),
          pawn.lost !== null
            ? h(
                "div",
                { class: "km__row" },
                pawn.plan ? h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: "🗺️ Utiliser le plan", on: { click: () => void sendAction({ type: "exit", with: "plan" }) } }) : null,
                h("button", { class: "btn btn--ghost", attrs: { type: "button", disabled: cash < KERMESSE_EXIT_PRICE }, text: `Payer ${KERMESSE_EXIT_PRICE} ${TICKET}`, on: { click: () => void sendAction({ type: "exit", with: "tickets" }) } }),
              )
            : null,
          upgradable.length
            ? h(
                "div",
                { class: "km__upgrades" },
                h("p", { class: "km__hint", text: "Avant de lancer, tu peux agrandir tes allées complètes :" }),
                ...upgradable.map((c) =>
                  h(
                    "button",
                    { class: "km__upgrade", style: { "--alley": KERMESSE_ALLEYS[KERMESSE_CELLS[c]!.alley!]!.hex }, attrs: { type: "button" }, on: { click: () => (pop(), void sendAction({ type: "upgrade", cell: c })) } },
                    h("span", { text: `${KERMESSE_CELLS[c]!.icon} ${KERMESSE_CELLS[c]!.name}` }),
                    h("small", { text: `Visite ${kermesseRent(s.stands, c)} → ${kermesseRent({ ...s.stands, [c]: { owner: me, level: s.stands[c]!.level + 1 } }, c)}` }),
                    h("strong", { text: `${kermesseUpgradePrice(c)} ${TICKET}` }),
                  ),
                ),
              )
            : null,
          timer(),
        ),
      );
      return;
    }
    if (t.offer) {
      const { cell, price } = t.offer;
      const c = KERMESSE_CELLS[cell]!;
      const texts = {
        buy: { title: `Acheter « ${c.name} » ?`, yes: `Acheter pour ${price} ${TICKET}`, no: this.room?.settings.kermesse.auctions ? "Non, aux enchères" : "Non merci" },
        upgrade: { title: `Agrandir « ${c.name} » ?`, yes: `Agrandir pour ${price} ${TICKET}`, no: "Pas maintenant" },
        buyout: { title: `Racheter « ${c.name} » à ${this.player(s.stands[cell]?.owner)?.name ?? "?"} ?`, yes: `Racheter pour ${price} ${TICKET}`, no: "Non merci" },
      }[t.phase as "buy" | "upgrade" | "buyout"];
      this.dock.append(
        card(
          texts.title,
          this.advice(s, cell, me, t.phase),
          h(
            "div",
            { class: "km__row" },
            h("button", { class: "btn btn--go", attrs: { type: "button" }, text: texts.yes, on: { click: () => void sendAction({ type: "accept" }) } }),
            h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: texts.no, on: { click: () => void sendAction({ type: "decline" }) } }),
          ),
          h("p", { class: "muted km__left" }, `Il te restera ${cash - price} ${TICKET} · `, h("span", { class: "km__timer", attrs: { "data-deadline": "" } })),
          this.sheet(s, cell, t.phase === "upgrade" ? (s.stands[cell]?.level ?? 0) + 1 : undefined),
        ),
      );
      return;
    }
    if (t.phase === "duel" && t.targets) {
      this.dock.append(
        card(
          "Qui veux-tu défier ?",
          h(
            "div",
            { class: "km__row" },
            ...t.targets.flatMap((id) => {
              const p = this.player(id);
              return p ? [h("button", { class: "btn btn--ghost km__target", attrs: { type: "button" }, on: { click: () => void sendAction({ type: "duel", target: id }) } }, playerAvatar(p, { size: 30 }), h("span", { text: p.name }), h("small", { text: `${s.cash[id] ?? 0} ${TICKET}` }))] : [];
            }),
          ),
          timer(),
        ),
      );
      return;
    }
    this.dock.append(h("div", { class: "km__card" }, h("p", { class: "km__purse" }, h("strong", { text: `${cash} ${TICKET}` }), h("span", { class: "muted", text: "en poche" }))));
  }

  /** Un conseil en une phrase : ce que cet achat change. */
  private advice(s: KermesseState, cell: number, me: string, phase: string): HTMLElement | null {
    const c = KERMESSE_CELLS[cell]!;
    if (c.kind !== "stand" || phase === "upgrade") return null;
    const others = kermesseAlleyCells(c.alley!).filter((x) => x !== cell);
    const mine = others.filter((x) => s.stands[x]?.owner === me).length;
    const rival = s.stands[others[0]!]?.owner;
    if (mine === 2) return h("p", { class: "km__advice", text: "⭐ Il complète ton allée : tes prix montent, et tu pourras l'agrandir à chaque tour !" });
    if (rival && rival !== me && rival === s.stands[others[1]!]?.owner) return h("p", { class: "km__advice", text: `🛡️ Il empêche ${this.player(rival)?.name ?? "un joueur"} de compléter cette allée.` });
    if (mine === 1) return h("p", { class: "km__advice", text: "👍 Tu as déjà un autre stand de cette allée." });
    return null;
  }

  private auctionCard(s: KermesseState, me: string, cash: number): HTMLElement {
    const a = s.auction!;
    const c = KERMESSE_CELLS[a.cell]!;
    if (a.result) {
      const w = this.player(a.result.winner);
      return h("div", { class: "km__card km__card--mine" }, h("h2", { text: w ? `${w.id === me ? "Tu remportes" : `${w.name} remporte`} « ${c.name} » !` : "Personne n'en a voulu." }), w ? h("p", { text: `Pour ${a.result.price} ${TICKET}.` }) : h("p", { class: "muted", text: "Le stand reste à vendre." }));
    }
    if (a.done.includes(me)) {
      const poor = cash < a.min;
      return h("div", { class: "km__card" }, h("h2", { text: poor ? "Tu n'as pas assez pour cette enchère" : "C'est noté !" }), h("p", { class: "muted", text: `On attend les autres (${a.done.length}/${s.order.length}).` }));
    }
    const price = c.price ?? a.min;
    let amount = Math.min(cash, Math.max(a.min, Math.round((price * 0.8) / 5) * 5));
    const out = h("output", { class: "km__bid" });
    const show = () => (out.textContent = `${amount} ${TICKET}`);
    const add = (n: number) => h("button", { class: "btn btn--ghost btn--small", attrs: { type: "button", "aria-label": `${n > 0 ? "Ajouter" : "Enlever"} ${Math.abs(n)}` }, text: `${n > 0 ? "+" : "−"}${Math.abs(n)}`, on: { click: () => ((amount = Math.max(a.min, Math.min(cash, amount + n))), show()) } });
    show();
    return h(
      "div",
      { class: "km__card km__card--mine", attrs: { "data-auction": String(a.cell) } },
      h("h2", { text: `Enchère : « ${c.name} »` }),
      h("p", { class: "km__hint", text: "Une seule offre, secrète. La plus haute gagne et paie ce qu'elle a proposé." }),
      this.advice(s, a.cell, me, "buy"),
      h("div", { class: "km__bidder" }, add(-50), add(-10), out, add(10), add(50)),
      h(
        "div",
        { class: "km__row" },
        h("button", { class: "btn btn--go", attrs: { type: "button" }, text: "Proposer", on: { click: () => void sendAction({ type: "bid", amount }) } }),
        h("button", { class: "btn btn--ghost", attrs: { type: "button" }, text: "Je passe", on: { click: () => void sendAction({ type: "bid", amount: 0 }) } }),
      ),
      h("p", { class: "muted km__timer", attrs: { "data-deadline": "" } }),
      this.sheet(s, a.cell),
    );
  }

  // ───────────── Fiche d'une case ─────────────

  private sheet(s: KermesseState, cell: number, highlight?: number): HTMLElement {
    const c = KERMESSE_CELLS[cell]!;
    const owned = s.stands[cell];
    const owner = this.player(owned?.owner);
    const head = h("div", { class: "km__sheet-head", style: { "--alley": c.alley !== undefined ? KERMESSE_ALLEYS[c.alley]!.hex : "#56627F" } }, h("span", { class: "km__icon", text: c.icon }), h("div", {}, h("strong", { text: c.name }), h("small", { text: c.alley !== undefined ? KERMESSE_ALLEYS[c.alley]!.name : c.kind === "train" ? "Petit train" : "Case spéciale" })));
    if (c.kind !== "stand") return h("div", { class: "km__sheet" }, head, h("p", { text: c.help }), owner ? h("p", {}, "À ", h("strong", { text: owner.name })) : null);
    const full = owned ? kermesseAlleyComplete(s.stands, cell, owned.owner) : false;
    const shown = highlight ?? owned?.level;
    return h(
      "div",
      { class: "km__sheet" },
      head,
      h(
        "ul",
        { class: "km__rents" },
        ...KERMESSE_LEVELS.map((name, level) => {
          const base = kermesseBaseRent(cell, level);
          return h("li", { class: level === shown ? "is-on" : "" }, h("span", { text: `${"★".repeat(level)} ${name}`.trim() }), h("strong", { text: String(full ? Math.round((base * KERMESSE_ALLEY_BONUS) / 5) * 5 : base) }));
        }),
      ),
      h("p", { class: "muted", text: full ? "Allée complète : prix majorés de moitié." : `Prix d'une visite. Allée complète : ×${String(KERMESSE_ALLEY_BONUS).replace(".", ",")}.` }),
      h("div", { class: "km__alley" }, ...kermesseAlleyCells(c.alley!).map((x) => {
        const o = this.player(s.stands[x]?.owner);
        return h("span", { class: `km__alley-cell${x === cell ? " is-on" : ""}`, style: { "--owner": o ? hexOf(o) : "#d6e6f5" }, attrs: { title: `${KERMESSE_CELLS[x]!.name}${o ? ` : ${o.name}` : " : libre"}` }, text: KERMESSE_CELLS[x]!.icon });
      })),
    );
  }

  private openInfo(cell: number): void {
    const s = this.room?.game?.kermesse;
    if (!s) return;
    this.closeInfo();
    this.info = cell;
    const c = KERMESSE_CELLS[cell]!;
    const owned = s.stands[cell];
    const owner = this.player(owned?.owner);
    const buyout = kermesseBuyoutPrice(s.stands, cell);
    const close = h("button", { class: "btn btn--go", attrs: { type: "button" }, text: "Fermer", on: { click: () => this.closeInfo() } });
    const sheet = h(
      "div",
      { class: "sheet km__info", attrs: { role: "dialog", "aria-modal": "true", "aria-label": c.name }, on: { click: (e) => e.target === e.currentTarget && this.closeInfo() } },
      h(
        "div",
        { class: "panel sheet__card" },
        this.sheet(s, cell),
        owner && c.kind === "stand" ? h("p", {}, "Propriétaire : ", h("strong", { text: owner.name })) : null,
        !owned && c.price ? h("p", { text: `À vendre : ${c.price} ${TICKET}` }) : null,
        c.kind === "stand" && (!owned || owned.level < KERMESSE_MAX_LEVEL) ? h("p", { class: "muted", text: `Agrandir coûte ${kermesseUpgradePrice(cell)} ${TICKET}.${buyout ? ` Rachat : ${buyout} ${TICKET}.` : ""}` }) : null,
        close,
      ),
    );
    document.body.append(sheet);
    close.focus();
    window.addEventListener("keydown", this.onKey);
  }

  private readonly onKey = (e: KeyboardEvent) => {
    if (e.key === "Escape") this.closeInfo();
  };

  private closeInfo(): void {
    if (this.info === null) return;
    this.info = null;
    document.querySelector(".km__info")?.remove();
    window.removeEventListener("keydown", this.onKey);
  }

  // ───────────── Joueurs ─────────────

  private renderSide(s: KermesseState): void {
    const key = JSON.stringify([s.order, s.cash, s.stands, s.pawns, s.turn?.playerId, s.log]);
    if (key === this.sideKey) return;
    this.sideKey = key;
    clear(this.side);
    const ranking = [...s.order].sort((a, b) => (s.wealth[b] ?? 0) - (s.wealth[a] ?? 0));
    this.side.append(h("h3", { class: "ile__title", text: "Fortunes (tickets + stands)" }));
    const list = h("ol", { class: "km__players" });
    for (const id of ranking) {
      const p = this.player(id);
      if (!p) continue;
      const owned = Object.keys(s.stands).map(Number).filter((c) => s.stands[c]!.owner === id);
      const pawn = s.pawns[id];
      list.append(
        h(
          "li",
          { class: `km__player${s.turn?.playerId === id ? " is-turn" : ""}${id === this.meId ? " is-me" : ""}`, style: { "--player": hexOf(p) } },
          playerAvatar(p, { size: 36 }),
          h("span", { class: "km__name", text: `${p.name}${pawn?.lost !== null ? " 🪞" : ""}${pawn?.plan ? " 🗺️" : ""}` }),
          h("strong", { class: "km__wealth", text: String(s.wealth[id] ?? 0) }),
          h("span", { class: "km__cash", text: `${s.cash[id] ?? 0} ${TICKET} en poche` }),
          h(
            "span",
            { class: "km__owned" },
            ...owned.map((c) =>
              h("button", {
                class: "km__chip",
                style: { "--alley": KERMESSE_CELLS[c]!.alley !== undefined ? KERMESSE_ALLEYS[KERMESSE_CELLS[c]!.alley!]!.hex : "#56627F" },
                attrs: { type: "button", title: KERMESSE_CELLS[c]!.name, "aria-label": `Fiche de ${KERMESSE_CELLS[c]!.name}` },
                text: `${KERMESSE_CELLS[c]!.icon}${"★".repeat(s.stands[c]!.level)}`,
                on: { click: () => this.openInfo(c) },
              }),
            ),
          ),
        ),
      );
    }
    this.side.append(list);
    if (s.log.length) this.side.append(h("h3", { class: "ile__title", text: "Ça vient de se passer" }), h("ul", { class: "km__log" }, ...s.log.slice(0, this.layout === "tv" ? 4 : 5).map((l) => h("li", { text: l }))));
  }

  private tick(): void {
    const t = this.room?.game?.kermesse?.turn;
    const el = this.dock.querySelector<HTMLElement>("[data-deadline]");
    if (!el || !t?.endsAt) return;
    const left = Math.max(0, Math.ceil((t.endsAt - serverNow()) / 1000));
    const text = left <= 10 ? `Plus que ${left} s` : `${left} s`;
    if (el.textContent !== text) el.textContent = text;
    el.classList.toggle("is-late", left <= 10);
  }
}

/** « peut acheter… » → « peux acheter… » : le message du serveur, dit à la deuxième personne. */
export function toYou(message: string): string {
  const verbs: Record<string, string> = {
    est: "es", a: "as", va: "vas", fait: "fais", peut: "peux", paie: "paies", sort: "sors", laisse: "laisses", achète: "achètes", rachète: "rachètes", agrandit: "agrandis",
    visite: "visites", suit: "suis", participe: "participes", "s'amuse": "t'amuses", "s'arrête": "t'arrêtes", ouvre: "ouvres", choisit: "choisis", gagne: "gagnes", perd: "perds",
    verse: "verses", reçoit: "reçois", offre: "offres", range: "ranges", voit: "vois", "n'a": "n'as", "se": "te",
  };
  const [first = "", ...rest] = message.split(" ");
  let text = [verbs[first] ?? first, ...rest].join(" ");
  if (first === "se") text = text.replace(/^te retrouve/, "te retrouves");
  return text
    .replace(/\bet rejoue\b/, "et rejoues").replace(/\bet paie\b/, "et paies").replace(/\bet peut\b/, "et peux").replace(/\bet compte sa\b/, "et comptes ta").replace(/\bet ramasse\b/, "et ramasses")
    .replace(/\bet quitte\b/, "et quittes").replace(/\bet sort\b/, "et sors").replace(/\bet prend\b/, "et prends").replace(/\bet se perd\b/, "et te perds").replace(/\bet trouve\b/, "et trouves")
    .replace(/\bsans se perdre\b/, "sans te perdre").replace(/\bchez lui\b/, "chez toi").replace(/\bson adversaire\b/, "ton adversaire").replace(/\bson duel\b/, "ton duel").replace(/\bson plan\b/, "ton plan")
    .replace(/\bses (\d+) stands?/, (m) => m.replace("ses", "tes")).replace(/\bdans sa poche\b/, "dans ta poche").replace(/\bil se cogne\b/, "tu te cognes").replace(/\bon le raccompagne\b/, "on te raccompagne")
    .replace(/\bil peut\b/, "tu peux").replace(/ Il a dû/, " Tu as dû").replace(/\blui offre\b/, "t'offre");
}
