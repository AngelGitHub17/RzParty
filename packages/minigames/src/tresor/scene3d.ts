/**
 * Partage du trésor en 3D : une plage au soleil, cinq coffres alignés dans le sable. À la révélation,
 * chacun court devant son coffre, les couvercles s'ouvrent et les pièces jaillissent.
 */
import { Character3D, FloatTexts, Particles, Stage3D, THREE, label, toon } from "../three/kit3d.ts";
import type { castPlayers } from "../three/players.ts";
import { PLAYER_COLORS } from "@rzparty/shared";
import type { TresorState } from "./types.ts";

const GAP = 2.3;

export class TresorScene {
  private readonly stage: Stage3D;
  private readonly fx = new Particles();
  private readonly texts = new FloatTexts();
  private readonly chests: { lid: THREE.Group; gold: THREE.Mesh; tag: THREE.Sprite | null; value: number; open: number }[] = [];
  private readonly chars = new Map<string, Character3D>();
  private readonly ids: string[];
  private opened = new Set<number>();
  private key = "";

  constructor(host: HTMLElement, players: ReturnType<typeof castPlayers>) {
    this.stage = new Stage3D(host, { fov: 38 });
    const scene = this.stage.scene;
    const sand = new THREE.Mesh(new THREE.BoxGeometry(40, 0.4, 14), toon(0xf6dfa4));
    sand.position.set(0, -0.2, 1);
    const sea = new THREE.Mesh(new THREE.BoxGeometry(60, 0.3, 30), toon(0x35b6e8));
    sea.position.set(0, -0.3, -20);
    const foam = new THREE.Mesh(new THREE.BoxGeometry(60, 0.32, 0.6), toon(0xffffff));
    foam.position.set(0, -0.28, -5.6);
    scene.add(sand, sea, foam, this.fx.group, this.texts.group);
    this.stage.onTick((t) => (foam.position.z = -5.6 + Math.sin(t / 900) * 0.35));
    for (const x of [-8.2, 8.4]) {
      const palm = new THREE.Group();
      for (let k = 0; k < 6; k++) {
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.2 - k * 0.012, 0.24 - k * 0.012, 0.75, 10), toon(k % 2 ? 0xa8713a : 0x96612e));
        seg.position.set(Math.sin(k * 0.13) * 0.8 * Math.sign(-x), 0.35 + k * 0.58, 0);
        palm.add(seg);
      }
      for (let k = 0; k < 7; k++) {
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), toon(k % 2 ? 0x2f9a44 : 0x43b552));
        leaf.scale.set(1.25, 0.09, 0.32);
        const a = (k / 7) * Math.PI * 2;
        leaf.position.set(0.55 * Math.sign(-x) + Math.cos(a) * 0.95, 3.5, Math.sin(a) * 0.95);
        leaf.rotation.set(0, -a, 0);
        leaf.rotateZ(-0.35);
        palm.add(leaf);
      }
      palm.position.set(x, 0, -3.2);
      scene.add(palm);
    }
    for (let i = 0; i < 5; i++) {
      const g = new THREE.Group();
      const wood = toon(0x9a5b2c);
      const iron = toon(0xffc83d);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1), wood);
      base.position.y = 0.38;
      const lock = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.08), iron);
      lock.position.set(0, 0.68, 0.54);
      const lid = new THREE.Group();
      const inside = toon(0x7a4520);
      inside.side = THREE.DoubleSide;
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.5, 20, 1, false, 0, Math.PI), inside);
      top.rotation.z = Math.PI / 2;
      top.position.z = 0.5;
      lid.add(top);
      for (const x of [-0.5, 0.5]) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.78, 1.04), iron);
        band.position.set(x, 0.38, 0);
        const over = new THREE.Mesh(new THREE.CylinderGeometry(0.53, 0.53, 0.14, 20, 1, false, 0, Math.PI), iron);
        over.rotation.z = Math.PI / 2;
        over.position.set(x, 0, 0.5);
        lid.add(over);
        g.add(band);
      }
      lid.position.set(0, 0.76, -0.5);
      const gold = new THREE.Mesh(new THREE.SphereGeometry(0.6, 18, 10), toon(0xffc83d, { emissive: 0x5a3c00 }));
      gold.scale.set(1.05, 0.42, 0.7);
      gold.position.y = 0.72;
      gold.visible = false;
      g.add(base, lock, lid, gold);
      g.position.set((i - 2) * GAP, 0, -1);
      scene.add(g);
      this.chests.push({ lid, gold, tag: null, value: -1, open: 0 });
    }
    this.ids = players.map((p) => p.id);
    players.forEach((p, k) => {
      const c = new Character3D(p.avatar, { bot: p.isBot, scale: 0.95, ring: PLAYER_COLORS[p.color]?.hex ?? 0xffffff });
      c.place(this.home(k));
      this.chars.set(p.id, c);
      scene.add(c.group);
    });
    this.stage.onTick((t, dt) => {
      this.fx.tick(t, dt);
      this.texts.tick(t);
      for (const c of this.chars.values()) {
        c.tick(t);
        if (!c.moving) c.face(c.group.position.clone().add(new THREE.Vector3(0, 0, this.opened.size ? -3 : 3)));
      }
      this.chests.forEach((c, i) => {
        c.open += ((this.opened.has(i) ? 1 : 0) - c.open) * Math.min(1, dt * 7);
        c.lid.rotation.x = -c.open * 1.9;
        c.gold.visible = c.open > 0.1;
        if (c.tag) c.tag.visible = c.open < 0.3;
      });
    });
    const need = (2.5 * GAP - 0.55) / (Math.tan((19 * Math.PI) / 180) * this.stage.aspect);
    const dist = Math.max(9.2, need);
    this.stage.look(new THREE.Vector3(0, dist * 0.5, dist), new THREE.Vector3(0, 1.1, 0), true);
  }

  private home(k: number): THREE.Vector3 {
    return new THREE.Vector3((k - (this.ids.length - 1) / 2) * 1.25, 0, 2.6);
  }

  update(s: TresorState): void {
    s.chests.forEach((value, i) => {
      const c = this.chests[i]!;
      if (c.value === value) return;
      c.value = value;
      if (c.tag) {
        this.stage.scene.remove(c.tag);
        c.tag.material.map?.dispose();
        c.tag.material.dispose();
      }
      c.tag = label(String(value), { scale: 1.05, width: 256, height: 128, color: "#ffe27a" });
      c.tag.position.set((i - 2) * GAP, 2.35, -1.2);
      this.stage.scene.add(c.tag);
    });
    const key = `${s.round}:${s.phase}`;
    if (key === this.key) return;
    this.key = key;
    if (s.phase === "reveal" && s.picks) {
      this.opened = new Set(Object.values(s.picks));
      const groups = new Map<number, string[]>();
      for (const [id, p] of Object.entries(s.picks)) groups.set(p, [...(groups.get(p) ?? []), id]);
      for (const [chest, ids] of groups) {
        ids.forEach((id, k) => {
          const at = new THREE.Vector3((chest - 2) * GAP + (k - (ids.length - 1) / 2) * 0.62, 0, 0.7 + (k % 2) * 0.35);
          this.chars.get(id)?.goTo(at);
          this.texts.add(`+${s.gains[id] ?? 0}`, at.clone().setY(1.9), ids.length > 1 ? "#ffffff" : "#8ff0a4", 0.75);
        });
        this.fx.burst(new THREE.Vector3((chest - 2) * GAP, 1.1, -0.9), { count: 26, colors: [0xffc83d, 0xffe27a], speed: 3.2, up: 1.8, gravity: 5, life: 1200, size: 0.2 });
      }
    } else {
      this.opened = new Set();
      this.ids.forEach((id, k) => this.chars.get(id)?.goTo(this.home(k)));
    }
  }

  destroy(): void {
    for (const c of this.chars.values()) c.dispose();
    this.stage.dispose();
  }
}
