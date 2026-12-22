/**
 * La Grande Kermesse en 3D : un tour de 28 cases autour d'un chapiteau, d'une grande roue et d'un
 * manège qui tournent. Les stands achetés sortent de terre aux couleurs de leur allée, avec le
 * drapeau de leur propriétaire, et grandissent à chaque niveau. Les tickets s'envolent à chaque paiement.
 */
import {
  KERMESSE_ALLEYS,
  KERMESSE_CELLS,
  KERMESSE_SIZE,
  PLAYER_COLORS,
  kermesseRent,
  type KermesseState,
  type PublicPlayer,
} from "@rzparty/shared";
import { Character3D, Die3D, FloatTexts, Particles, Stage3D, THREE, cloud, label, toon, tree } from "./kit3d.ts";
import { kermesseGrid } from "../game/kermesseGrid.ts";

const STEP = 2.15;
const TILE = 2.0;
const UP = new THREE.Vector3(0, 1, 0);

function cellPos(i: number): THREE.Vector3 {
  const { col, row } = kermesseGrid(i);
  return new THREE.Vector3((col - 3.5) * STEP, 0.2, (row - 3.5) * STEP);
}
const CELLS = KERMESSE_CELLS.map((_, i) => cellPos(i));
/** Direction vers l'extérieur du plateau (là où se dressent les stands). */
function outward(i: number): THREE.Vector3 {
  const { col, row } = kermesseGrid(i);
  const v = new THREE.Vector3(col === 0 ? -1 : col === 7 ? 1 : 0, 0, row === 0 ? -1 : row === 7 ? 1 : 0);
  return v.normalize();
}

const FONT = "'Fredoka Variable', 'Fredoka', 'Segoe UI Emoji', 'Noto Color Emoji', sans-serif";

/** Le dessus d'une case : bande de l'allée, icône, nom et prix. */
function tileTexture(i: number, tag: string, ownerHex: string | null): THREE.CanvasTexture {
  const c = KERMESSE_CELLS[i]!;
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = c.kind === "stand" || c.kind === "train" ? "#fffaf0" : c.kind === "surprise" ? "#fff0b8" : c.kind === "entree" ? "#c9f2d4" : c.kind === "fontaine" ? "#cdeeff" : c.kind === "clown" ? "#ffd9d6" : c.kind === "labyrinthe" ? "#e6defa" : "#ffe3c4";
  ctx.fillRect(0, 0, size, size);
  if (c.alley !== undefined) {
    ctx.fillStyle = KERMESSE_ALLEYS[c.alley]!.hex;
    ctx.fillRect(0, 0, size, 44);
  }
  if (ownerHex) {
    ctx.strokeStyle = ownerHex;
    ctx.lineWidth = 18;
    ctx.strokeRect(9, 9, size - 18, size - 18);
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `84px ${FONT}`;
  ctx.fillText(c.icon, size / 2, 94);
  ctx.fillStyle = "#1e2a4a";
  const words = c.name.split(" ");
  const lines: string[] = [];
  ctx.font = `650 29px ${FONT}`;
  for (const w of words) {
    const last = lines.at(-1);
    if (last !== undefined && ctx.measureText(`${last} ${w}`).width < size - 44) lines[lines.length - 1] = `${last} ${w}`;
    else lines.push(w);
  }
  lines.slice(0, 2).forEach((l, k) => ctx.fillText(l, size / 2, 156 + k * 27, size - 36));
  if (tag) {
    ctx.font = `750 34px ${FONT}`;
    ctx.fillText(tag, size / 2, 217);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

export class KermesseScene {
  private readonly stage: Stage3D;
  private readonly chars = new Map<string, Character3D>();
  private readonly tiles: { top: THREE.Mesh; key: string }[] = [];
  private readonly stalls = new Map<number, { group: THREE.Group; key: string }>();
  private readonly dice: Die3D[] = [];
  private readonly diceGroup = new THREE.Group();
  private readonly fx = new Particles();
  private readonly texts = new FloatTexts();
  private readonly animated: ((now: number) => void)[] = [];
  private readonly glow: THREE.Mesh;
  private rollId = 0;
  private paymentId = -1;
  private focus: string | null = null;
  private close = false;
  private glowAt: number | null = null;
  private lastCell = new Map<string, number>();
  private yaw = 0;
  private zoom = 1;
  private manualUntil = 0;

  constructor(host: HTMLElement, private readonly wide: boolean, onCell: (cell: number) => void) {
    this.stage = new Stage3D(host, { fov: 38 });
    this.stage.camSpeed = 0.05;
    const scene = this.stage.scene;

    const ground = new THREE.Mesh(new THREE.CylinderGeometry(24, 25, 0.6, 64), toon(0x8ed35f));
    ground.position.y = -0.35;
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(STEP * 8 + 0.5, 0.16, STEP * 8 + 0.5), toon(0xf2dcae));
    plaza.position.y = 0.02;
    const lawn = new THREE.Mesh(new THREE.BoxGeometry(STEP * 6 - 0.3, 0.1, STEP * 6 - 0.3), toon(0x7ccb4f));
    lawn.position.y = 0.1;
    scene.add(ground, plaza, lawn);

    KERMESSE_CELLS.forEach((_, i) => {
      const p = CELLS[i]!;
      const base = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.18, TILE), toon(0xffffff));
      base.position.copy(p).setY(0.1);
      const top = new THREE.Mesh(new THREE.PlaneGeometry(TILE * 0.96, TILE * 0.96), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      top.rotation.x = -Math.PI / 2;
      top.position.copy(p).setY(0.2);
      const g = new THREE.Group();
      g.add(base, top);
      scene.add(g);
      this.tiles.push({ top, key: "" });
      this.stage.pick(top, () => performance.now() > this.draggedUntil && onCell(i));
    });
    this.glow = new THREE.Mesh(new THREE.RingGeometry(TILE * 0.62, TILE * 0.74, 4, 1, Math.PI / 4), new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true }));
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.visible = false;
    scene.add(this.glow);

    this.bigTop();
    this.ferrisWheel();
    this.carousel();
    this.lights();

    let seed = 11;
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let k = 0; k < 34; k++) {
      const a = rand() * Math.PI * 2;
      const r = 13.8 + rand() * 7;
      const t = tree(1 + rand() * 0.7, rand() < 0.5 ? 0x3fae49 : 0x2f9a44);
      t.position.set(Math.cos(a) * r, -0.05, Math.sin(a) * r);
      // Rien devant la caméra.
      if (t.position.z < 9) scene.add(t);
    }
    for (let k = 0; k < 6; k++) {
      const c = cloud(1.2 + rand());
      const y = 8 + rand() * 4;
      const z = -16 - rand() * 6;
      const off = rand() * 60;
      scene.add(c);
      this.animated.push((now) => c.position.set((((now / 1000) * 0.4 + off) % 60) - 30, y, z));
    }

    for (let k = 0; k < 2; k++) {
      const d = new Die3D("blanc", 0.95);
      d.viewer = this.stage.camera;
      d.mesh.position.x = (k - 0.5) * 1.3;
      this.dice.push(d);
      // Un pivot par dé : l'animation fait rebondir le dé dans son propre repère.
      this.diceGroup.add(d.mesh);
    }
    this.diceGroup.visible = false;
    scene.add(this.diceGroup, this.fx.group, this.texts.group);

    this.setupDrag();
    this.stage.onTick((now, dt) => {
      for (const fn of this.animated) fn(now);
      for (const c of this.chars.values()) {
        c.tick(now);
        // À l'arrêt, on regarde les joueurs, pas le chapiteau.
        if (!c.moving) c.face(this.stage.camera.position);
      }
      for (const d of this.dice) d.tick(now);
      this.fx.tick(now, dt);
      this.texts.tick(now);
      (this.glow.material as THREE.MeshBasicMaterial).opacity = 0.65 + Math.sin(now / 220) * 0.35;
      this.frame();
    });
    this.frame(true);
  }

  // ───────────── Décor ─────────────

  private bigTop(): void {
    const g = new THREE.Group();
    const n = 16;
    for (let k = 0; k < n; k++) {
      const mat = toon(k % 2 ? 0xffffff : 0xf0483e);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.7, 1.9, 2, 1, true, (k / n) * Math.PI * 2, (Math.PI * 2) / n), mat);
      (roof.material as THREE.Material).side = THREE.DoubleSide;
      roof.position.y = 2.85;
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.55, 1.9, 2, 1, true, (k / n) * Math.PI * 2, (Math.PI * 2) / n), mat);
      (wall.material as THREE.Material).side = THREE.DoubleSide;
      wall.position.y = 0.95;
      g.add(roof, wall);
    }
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.4, 0.04), toon(0xffc83d));
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.1, 6), toon(0x9a6542));
    pole.position.y = 4.2;
    flag.position.set(0.4, 4.5, 0);
    g.add(pole, flag);
    g.scale.setScalar(0.85);
    g.position.set(-2.9, 0.12, -0.6);
    this.stage.scene.add(g);
    this.animated.push((now) => (flag.rotation.y = Math.sin(now / 400) * 0.4));
  }

  private ferrisWheel(): void {
    const g = new THREE.Group();
    const wheel = new THREE.Group();
    const steel = toon(0xffffff);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.08, 8, 48), steel);
    wheel.add(rim);
    const cabins: THREE.Group[] = [];
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.1, 0.05), steel);
      spoke.position.set(Math.cos(a) * 1.05, Math.sin(a) * 1.05, 0);
      spoke.rotation.z = a - Math.PI / 2;
      const cabin = new THREE.Group();
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.44), toon(KERMESSE_ALLEYS[k % 6]!.hex));
      box.position.y = -0.3;
      cabin.add(box);
      cabin.position.set(Math.cos(a) * 2.1, Math.sin(a) * 2.1, 0);
      cabins.push(cabin);
      wheel.add(spoke, cabin);
    }
    wheel.position.y = 2.9;
    for (const side of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 3.1, 8), toon(0x56627f));
      leg.position.set(side * 0.65, 1.45, -0.25);
      leg.rotation.z = side * 0.42;
      g.add(leg);
    }
    g.add(wheel);
    g.scale.setScalar(0.8);
    g.position.set(1.5, 0.12, -1.6);
    g.rotation.y = -0.2;
    this.stage.scene.add(g);
    this.animated.push((now) => {
      wheel.rotation.z = now / 5000;
      for (const c of cabins) c.rotation.z = -wheel.rotation.z;
    });
  }

  private carousel(): void {
    const g = new THREE.Group();
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.45, 0.2, 28), toon(0xffc83d));
    floor.position.y = 0.1;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 0.8, 12), toon(0x2f7bef));
    roof.position.y = 1.95;
    const axis = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10), toon(0xffffff));
    axis.position.y = 0.9;
    const ride = new THREE.Group();
    const horses: THREE.Group[] = [];
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      const horse = new THREE.Group();
      const mat = toon([0xf45fae, 0xffffff, 0x18bdbd, 0xff8a1f, 0x9257e8, 0xf0483e][k]!);
      const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.26, 4, 10), mat);
      body.rotation.x = Math.PI / 2;
      const head = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.26, 0.14), mat);
      head.position.set(0, 0.17, 0.22);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 6), toon(0xffe27a));
      horse.add(body, head, bar);
      horse.position.set(Math.cos(a) * 0.98, 0.8, Math.sin(a) * 0.98);
      horse.rotation.y = -a;
      horses.push(horse);
      ride.add(horse);
    }
    g.add(floor, roof, axis, ride);
    g.scale.setScalar(0.95);
    g.position.set(4.1, 0.12, 1.6);
    this.stage.scene.add(g);
    this.animated.push((now) => {
      ride.rotation.y = -now / 1500;
      horses.forEach((h, k) => (h.position.y = 0.8 + Math.sin(now / 350 + k * 1.7) * 0.14));
    });
  }

  /** Guirlandes d'ampoules aux quatre coins de la pelouse, qui clignotent à tour de rôle. */
  private lights(): void {
    const half = STEP * 3 - 0.4;
    const corners = [[-half, -half], [half, -half], [half, half], [-half, half]] as const;
    const bulbs: THREE.MeshToonMaterial[] = [];
    for (let k = 0; k < 4; k++) {
      const [ax, az] = corners[k]!;
      const [bx, bz] = corners[(k + 1) % 4]!;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.1, 6), toon(0x9a6542));
      pole.position.set(ax, 1.1, az);
      this.stage.scene.add(pole);
      // Devant, la guirlande cacherait le centre : on la laisse sur trois côtés.
      if (k === 2) continue;
      for (let j = 1; j < 10; j++) {
        const t = j / 10;
        const mat = toon([0xffe27a, 0xf45fae, 0x7fd3ff][j % 3]!, { emissive: 0x332200 });
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.085, 8, 6), mat);
        b.position.set(ax + (bx - ax) * t, 2.1 - Math.sin(t * Math.PI) * 0.5, az + (bz - az) * t);
        bulbs.push(mat);
        this.stage.scene.add(b);
      }
    }
    this.animated.push((now) => bulbs.forEach((m, i) => m.emissive.setHex((Math.floor(now / 420) + i) % 3 === 0 ? 0x886600 : 0x221100)));
  }

  /** Le stand d'une case : comptoir, auvent rayé, drapeau du propriétaire ; plus grand à chaque niveau. */
  private stall(i: number, level: number, ownerHex: string): THREE.Group {
    const c = KERMESSE_CELLS[i]!;
    const g = new THREE.Group();
    const color = c.alley !== undefined ? KERMESSE_ALLEYS[c.alley]!.hex : "#56627F";
    const w = 1.1 + level * 0.14;
    const hgt = 0.95 + level * 0.28;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(w, 0.42, 0.6), toon(0xc08a4a));
    counter.position.y = 0.21;
    g.add(counter);
    for (const side of [-1, 1]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, hgt, 6), toon(0xffffff));
      post.position.set((side * w) / 2, hgt / 2, 0.2);
      g.add(post);
    }
    const stripes = 6;
    for (let k = 0; k < stripes; k++) {
      const band = new THREE.Mesh(new THREE.BoxGeometry((w + 0.2) / stripes, 0.07, 0.95), toon(k % 2 ? 0xffffff : color));
      band.position.set(-(w + 0.2) / 2 + ((k + 0.5) * (w + 0.2)) / stripes, hgt + 0.05, 0.05);
      band.rotation.x = 0.28;
      g.add(band);
    }
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 6), toon(0x56627f));
    mast.position.set(w / 2 + 0.1, hgt + 0.3, -0.2);
    const flag = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.32, 0.03), toon(ownerHex));
    flag.position.set(w / 2 + 0.36, hgt + 0.62, -0.2);
    g.add(mast, flag);
    // Ampoules à partir du niveau 1, étoiles des niveaux, grande enseigne au niveau 3.
    for (let k = 0; k < level * 4; k++) {
      const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0xffe27a, { emissive: 0x7a5a00 }));
      b.position.set(-w / 2 + ((k + 0.5) * w) / (level * 4), hgt - 0.1, 0.5);
      g.add(b);
    }
    const sign = label(c.icon, { scale: level === 3 ? 1.25 : 0.7 + level * 0.12, width: 128, height: 128 });
    sign.position.set(0, hgt + 0.55 + level * 0.1, 0);
    g.add(sign);
    if (level) {
      const stars = label("★".repeat(level), { scale: 0.42, width: 256, height: 96, color: "#ffc83d" });
      stars.position.set(0, 0.24, 0.45);
      g.add(stars);
    }
    // Au premier plan, le stand se met derrière sa case pour ne pas la cacher.
    const out = outward(i);
    if (out.z > 0) out.set(out.x, 0, out.x ? 0 : -1).normalize();
    g.position.copy(CELLS[i]!).addScaledVector(out, TILE / 2 + 0.55).setY(0);
    // Le comptoir regarde la case.
    g.rotation.y = Math.atan2(-out.x, -out.z);
    return g;
  }

  // ───────────── Caméra ─────────────

  private draggedUntil = 0;

  private setupDrag(): void {
    const canvas = this.stage.canvas;
    canvas.style.touchAction = "pan-y";
    let from: { x: number; id: number } | null = null;
    let moved = 0;
    canvas.addEventListener("pointerdown", (e) => {
      from = { x: e.clientX, id: e.pointerId };
      moved = 0;
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!from || from.id !== e.pointerId) return;
      const dx = e.clientX - from.x;
      from.x = e.clientX;
      moved += Math.abs(dx);
      if (moved < 8) return;
      this.yaw -= (dx / Math.max(240, canvas.clientWidth)) * 3.4;
      this.manualUntil = performance.now() + 7000;
      this.draggedUntil = performance.now() + 250;
    });
    for (const type of ["pointerup", "pointercancel", "pointerleave"] as const) canvas.addEventListener(type, () => (from = null));
    canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom = Math.min(1.35, Math.max(0.55, this.zoom * (e.deltaY > 0 ? 1.08 : 1 / 1.08)));
      this.manualUntil = performance.now() + 7000;
    }, { passive: false });
    canvas.addEventListener("dblclick", () => (this.manualUntil = 0));
  }

  private frame(instant = false): void {
    if (performance.now() > this.manualUntil) {
      this.yaw += (0 - this.yaw) * 0.06;
      this.zoom += (1 - this.zoom) * 0.06;
    }
    const c = this.focus ? this.chars.get(this.focus) : null;
    const p = c ? c.group.position : new THREE.Vector3();
    const portrait = this.stage.aspect < 1.15;
    const near = this.close && c;
    // Vue d'ensemble, qui se rapproche du joueur quand il se déplace.
    const at = new THREE.Vector3(p.x * (near ? 0.75 : 0.12), 0, p.z * (near ? 0.75 : 0.04) + (near ? 0 : portrait ? 0.4 : 1.15));
    const dist = (near ? (portrait ? 19 : 15) : portrait ? 34 : this.wide ? 23.5 : 24) * this.zoom;
    const dir = new THREE.Vector3(0, portrait ? 1.6 : 1.45, 1).normalize().applyAxisAngle(UP, this.yaw);
    this.stage.look(at.clone().addScaledVector(dir, dist), at, instant);
    // Les dés restent au milieu, devant le chapiteau, tournés vers la caméra.
    this.diceGroup.position.set(0, 1.3, 3.4);
    this.diceGroup.rotation.y = this.yaw;
    if (near) this.diceGroup.position.set(at.x, 3.1, at.z);
  }

  // ───────────── État ─────────────

  update(s: KermesseState, players: PublicPlayer[]): void {
    this.updateTiles(s, players);
    this.updatePawns(s, players);
    const t = s.turn;
    this.focus = t?.playerId ?? null;
    this.close = Boolean(t && (t.phase === "move" || t.phase === "dice"));
    this.glowAt = s.auction?.cell ?? t?.offer?.cell ?? (t && t.phase !== "roll" && t.phase !== "dice" ? (s.pawns[t.playerId]?.cell ?? null) : null);
    this.glow.visible = this.glowAt !== null;
    if (this.glowAt !== null) this.glow.position.copy(CELLS[this.glowAt]!).setY(0.23);
    if (t?.dice) {
      if (t.rollId !== this.rollId) {
        this.rollId = t.rollId;
        this.dice.forEach((d, k) => d.roll(t.dice![k]!));
      }
      this.diceGroup.visible = t.phase === "dice" || t.phase === "move";
    } else this.diceGroup.visible = false;
    this.updatePayment(s);
  }

  private updateTiles(s: KermesseState, players: PublicPlayer[]): void {
    KERMESSE_CELLS.forEach((c, i) => {
      const owned = s.stands[i];
      const owner = owned ? players.find((p) => p.id === owned.owner) : undefined;
      const hex = owner ? (PLAYER_COLORS[owner.color]?.hex ?? "#999999") : null;
      const tag = owned ? `Visite ${kermesseRent(s.stands, i)}` : c.price ? `${c.price} 🎟️` : c.kind === "fontaine" ? `${s.pot} 🎟️` : "";
      const tile = this.tiles[i]!;
      const key = `${tag}|${hex}`;
      if (tile.key !== key) {
        tile.key = key;
        const mat = tile.top.material as THREE.MeshBasicMaterial;
        mat.map?.dispose();
        mat.map = tileTexture(i, tag, hex);
        mat.needsUpdate = true;
      }
      const old = this.stalls.get(i);
      const stallKey = owned && hex ? `${owned.level}|${hex}` : "";
      if ((old?.key ?? "") === stallKey) return;
      if (old) {
        this.stage.scene.remove(old.group);
        this.stalls.delete(i);
      }
      if (owned && hex) {
        const group = this.stall(i, owned.level, hex);
        this.stalls.set(i, { group, key: stallKey });
        this.stage.scene.add(group);
        this.fx.burst(group.position.clone().setY(1), { count: 18, colors: [0xffe27a, 0xffffff, hex], speed: 2.6, up: 1.4, life: 900, size: 0.24 });
      }
    });
  }

  private updatePawns(s: KermesseState, players: PublicPlayer[]): void {
    for (const [id, c] of this.chars) {
      if (s.pawns[id]) continue;
      this.stage.scene.remove(c.group);
      c.dispose();
      this.chars.delete(id);
    }
    for (const id of s.order) {
      const pawn = s.pawns[id];
      const player = players.find((p) => p.id === id);
      if (!pawn || !player) continue;
      const here = s.order.filter((o) => s.pawns[o]?.cell === pawn.cell);
      const k = here.indexOf(id);
      const cols = Math.min(4, here.length);
      const offset = new THREE.Vector3(((k % 4) - (cols - 1) / 2) * 0.46, 0, 0.45 + Math.floor(k / 4) * 0.4);
      const target = CELLS[pawn.cell]!.clone().add(offset).setY(0.22);
      let c = this.chars.get(id);
      if (c && !c.same(player.avatar, player.isBot)) {
        this.stage.scene.remove(c.group);
        c.dispose();
        c = undefined;
      }
      if (!c) {
        c = new Character3D(player.avatar, { bot: player.isBot, scale: 1.05, ring: PLAYER_COLORS[player.color]?.hex ?? 0xffffff });
        c.hopMs = 210;
        c.place(target);
        c.face(target.clone().add(new THREE.Vector3(0, 0, 5)));
        this.chars.set(id, c);
        this.stage.scene.add(c.group);
        this.lastCell.set(id, pawn.cell);
        continue;
      }
      const before = this.lastCell.get(id) ?? pawn.cell;
      this.lastCell.set(id, pawn.cell);
      if (c.destination.distanceTo(target) < 0.05) continue;
      // Rattrapage après une coupure : on suit le chemin, sans traverser le chapiteau.
      const ahead = (pawn.cell - before + KERMESSE_SIZE) % KERMESSE_SIZE;
      const via: THREE.Vector3[] = [];
      if (ahead > 1 && ahead <= 12) for (let n = 1; n < ahead; n++) via.push(CELLS[(before + n) % KERMESSE_SIZE]!.clone().setY(0.22));
      c.goTo(target, via);
    }
  }

  private updatePayment(s: KermesseState): void {
    const p = s.payment;
    if (this.paymentId < 0) {
      this.paymentId = p?.id ?? 0;
      return;
    }
    if (!p || p.id === this.paymentId) return;
    this.paymentId = p.id;
    const above = (id: string | null) => (id ? this.chars.get(id)?.group.position.clone().setY(1.7) : CELLS[14]!.clone().setY(1.2));
    const from = p.from ? above(p.from) : null;
    const to = above(p.to);
    if (from) this.texts.add(`−${p.amount}`, from, "#ff9a8a", 1.15);
    if (to) {
      this.texts.add(`+${p.amount}`, to, "#8ff0a4", 1.15);
      this.fx.burst(to, { count: 16, colors: [0xffc83d, 0xffe27a, 0xffffff], speed: 2.4, up: 1.4, life: 900, size: 0.24 });
    }
    if (p.to) this.chars.get(p.to)?.cheer(1200);
  }

  destroy(): void {
    for (const c of this.chars.values()) c.dispose();
    for (const d of this.dice) d.dispose();
    this.stage.dispose();
  }
}
