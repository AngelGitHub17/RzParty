/**
 * Baratin en 3D : une scène de théâtre. Chacun attend sous les projecteurs, une bulle « … » apparaît quand
 * il réfléchit, un « ✓ » quand il a répondu, et les nez s'allongent chez ceux qui ont piégé les autres.
 */
import { PLAYER_COLORS, type BaratinState, type PublicPlayer } from "@rzparty/shared";
import { Cast, FloatTexts, Particles, Stage3D, THREE, label, toon } from "./kit3d.ts";

export class BaratinScene {
  private readonly stage: Stage3D;
  private readonly cast: Cast;
  private readonly fx = new Particles();
  private readonly texts = new FloatTexts();
  private readonly bubbles = new THREE.Group();
  private readonly noses = new THREE.Group();
  private readonly mark: THREE.Sprite;
  private bubbleKey = "-";
  private revealKey = "";
  private noseAt = 0;

  constructor(host: HTMLElement) {
    this.stage = new Stage3D(host, { fov: 36 });
    const scene = this.stage.scene;
    const boards = new THREE.Mesh(new THREE.BoxGeometry(18, 0.6, 7), toon(0xb87a45));
    boards.position.set(0, -0.3, -0.6);
    const edge = new THREE.Mesh(new THREE.BoxGeometry(18, 0.62, 0.2), toon(0x8a5530));
    edge.position.set(0, -0.3, 2.95);
    const back = new THREE.Mesh(new THREE.BoxGeometry(22, 10, 0.2), toon(0x3a1230));
    back.position.set(0, 4, -4.2);
    scene.add(boards, edge, back);
    for (let k = 0; k < 22; k++) {
      const x = -9.4 + k * 0.9;
      const middle = Math.abs(x) < 5.2;
      // Rideaux relevés au centre, tombants sur les côtés.
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.55, middle ? 1.8 : 8, 10), toon(k % 2 ? 0xc9302a : 0xf0483e));
      fold.position.set(x, middle ? 6.1 : 3.6, middle ? -1.8 : -2.4);
      scene.add(fold);
    }
    for (let k = 0; k < 13; k++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), toon(0xfff3b0, { emissive: 0xc9a200 }));
      bulb.position.set(-7.2 + k * 1.2, 0.08, 2.75);
      scene.add(bulb);
    }
    this.mark = label("?", { scale: 2.3, width: 128, height: 128, color: "#ffe58a" });
    this.mark.position.set(0, 3.9, -2.8);
    scene.add(this.mark, this.bubbles, this.noses, this.fx.group, this.texts.group);
    this.cast = new Cast(scene, { scale: 1.05, colorHex: (c) => PLAYER_COLORS[c]?.hex ?? 0xffffff });
    this.stage.onTick((now, dt) => this.tick(now, dt));
    const dist = Math.max(9, 4.7 / (Math.tan((18 * Math.PI) / 180) * this.stage.aspect));
    this.stage.look(new THREE.Vector3(0, 3, dist), new THREE.Vector3(0, 2, -0.6), true);
  }

  update(b: BaratinState, players: PublicPlayer[]): void {
    const ids = Object.keys(b.scores).filter((id) => players.some((p) => p.id === id));
    this.cast.sync(players, ids, (_, i) => new THREE.Vector3((i - (ids.length - 1) / 2) * Math.min(1.9, 8.4 / ids.length), 0, i % 2 ? 0.4 : -0.3));
    this.cast.each((c) => c.face(new THREE.Vector3(c.group.position.x * 0.5, 0, 16)));
    this.mark.visible = b.phase !== "reveal";
    const key = b.phase === "reveal" ? "" : `${b.round}:${b.phase}:${b.answered.join(",")}:${ids.length}`;
    if (key !== this.bubbleKey) {
      this.bubbleKey = key;
      this.empty(this.bubbles);
      if (key)
        for (const id of ids) {
          const done = b.answered.includes(id);
          const bubble = label(done ? "✓" : "…", { scale: 0.62, width: 128, height: 128, color: done ? "#8ff0a4" : "#ffffff" });
          bubble.userData.follow = this.cast.get(id);
          this.bubbles.add(bubble);
        }
    }
    const reveal = b.phase === "reveal" ? String(b.round) : "";
    if (reveal === this.revealKey) return;
    this.revealKey = reveal;
    this.empty(this.noses);
    if (!reveal) return;
    this.noseAt = performance.now();
    for (const [id, n] of Object.entries(b.gains)) {
      const c = this.cast.get(id);
      if (!c) continue;
      c.cheer(2200);
      this.texts.add(`+${n}`, c.group.position.clone().setY(2.4), "#ffe58a", 0.85);
    }
    // Le nez des bons menteurs s'allonge, d'autant plus qu'ils ont piégé de monde.
    for (const o of b.options) {
      if (o.truth || !o.voters?.length) continue;
      for (const id of o.authors ?? []) {
        const c = this.cast.get(id);
        if (!c) continue;
        const nose = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.085, 1, 10).rotateX(Math.PI / 2).translate(0, 0, 0.5), toon(0xf2a07a));
        nose.userData = { follow: c, length: Math.min(1.8, 0.5 + o.voters.length * 0.35) };
        this.noses.add(nose);
      }
    }
    this.fx.burst(new THREE.Vector3(0, 4, -1.5), { count: 44, colors: [0xffc83d, 0xffffff, 0xf45fae, 0x5cc4f2], speed: 4, up: 1.2, gravity: 4, life: 1500, size: 0.22 });
  }

  private empty(group: THREE.Group): void {
    for (const o of [...group.children]) {
      group.remove(o);
      if (o instanceof THREE.Sprite) {
        o.material.map?.dispose();
        o.material.dispose();
      } else if (o instanceof THREE.Mesh) o.geometry.dispose();
    }
  }

  private tick(now: number, dt: number): void {
    this.cast.tick(now);
    this.fx.tick(now, dt);
    this.texts.tick(now);
    this.mark.position.y = 3.9 + Math.sin(now / 500) * 0.12;
    this.bubbles.children.forEach((s, i) => {
      const c = s.userData.follow as { group: THREE.Group } | undefined;
      if (c) s.position.copy(c.group.position).setY(c.group.position.y + 2.1 + Math.sin(now / 320 + i) * 0.05);
    });
    const grow = Math.min(1, (now - this.noseAt) / 1100);
    for (const n of this.noses.children) {
      const c = n.userData.follow as { group: THREE.Group };
      n.position.set(0, 0.72, 0.24).applyQuaternion(c.group.quaternion).add(c.group.position);
      n.quaternion.copy(c.group.quaternion);
      n.rotateY(0.55);
      n.scale.z = Math.max(0.01, grow * (n.userData.length as number));
    }
  }

  destroy(): void {
    this.cast.dispose();
    this.stage.dispose();
  }
}
