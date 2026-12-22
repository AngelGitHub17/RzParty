/**
 * Gobelets mélangés en 3D : la table d'un magicien (tapis vert étoilé, rideau, bougies), des gobelets
 * rouges qui glissent en se croisant, et la balle dorée qui apparaît quand ils se soulèvent.
 */
import { FloatTexts, Particles, Stage3D, THREE, toon } from "../three/kit3d.ts";
import { cupsAt, follow, type GobeletsState } from "./types.ts";

const GAP = 1.9;

export class GobeletsScene {
  private readonly stage: Stage3D;
  private readonly fx = new Particles();
  private readonly texts = new FloatTexts();
  private readonly cups: THREE.Group[] = [];
  private readonly ball: THREE.Mesh;
  private state: GobeletsState | null = null;
  private lift = 0;
  private revealed = 0;

  constructor(host: HTMLElement, private readonly now: () => number) {
    this.stage = new Stage3D(host, { fov: 36, background: 0x3a1d5c });
    const scene = this.stage.scene;
    for (let k = 0; k < 34; k++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.75, 9, 10), toon(k % 2 ? 0x7d2fb0 : 0x9257e8));
      fold.position.set(-19.8 + k * 1.2, 3.2, -4);
      scene.add(fold);
    }
    const table = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 5), toon(0x8a5530));
    table.position.y = -0.27;
    const cloth = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.06, 4.5), toon(0x2db866));
    cloth.position.y = 0;
    scene.add(table, cloth);
    for (const x of [-5.1, 5.1]) {
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.9, 12), toon(0xfff6dc));
      candle.position.set(x, 0.48, -1.5);
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), toon(0xffc83d, { emissive: 0xff8a1f }));
      flame.scale.y = 1.7;
      flame.position.set(x, 1.15, -1.5);
      scene.add(candle, flame);
      this.stage.onTick((t) => flame.scale.set(1, 1.6 + Math.sin(t / 90 + x) * 0.25, 1));
    }
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.34, 24, 18), toon(0xffc83d, { emissive: 0x4a3200 }));
    this.ball.position.y = 0.37;
    scene.add(this.ball, this.fx.group, this.texts.group);
    this.stage.onTick((t, dt) => this.tick(t, dt));
    this.frame(3);
  }

  private frame(cups: number): void {
    const portrait = this.stage.aspect < 1.2;
    const width = cups * GAP;
    const dist = Math.max(8.4, (width / 2 + 0.6) / (Math.tan((18 * Math.PI) / 180) * this.stage.aspect));
    this.stage.look(new THREE.Vector3(0, dist * 0.52, dist), new THREE.Vector3(0, portrait ? 0.7 : 0.9, 0), true);
  }

  private cup(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.68, 1.35, 28), toon(0xf0483e));
    body.position.y = 0.7;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.06, 8, 32), toon(0xffffff));
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.07;
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.565, 0.605, 0.26, 28), toon(0xffffff));
    band.position.y = 0.72;
    g.add(body, rim, band);
    return g;
  }

  update(s: GobeletsState): void {
    if (this.cups.length !== s.cups) {
      for (const c of this.cups) this.stage.scene.remove(c);
      this.cups.length = 0;
      for (let k = 0; k < s.cups; k++) {
        const c = this.cup();
        this.cups.push(c);
        this.stage.scene.add(c);
      }
      this.frame(s.cups);
    }
    this.state = s;
    if (s.phase === "reveal" && this.revealed !== s.round) {
      this.revealed = s.round;
      const at = new THREE.Vector3((follow(s.start, s.swaps) - (s.cups - 1) / 2) * GAP, 1, 0.4);
      this.fx.burst(at, { count: 34, colors: [0xffc83d, 0xffffff, 0xf45fae], speed: 3, up: 1.4, gravity: 3, life: 1200, size: 0.2 });
      if (s.correct.length === 0) this.texts.add("Personne !", at.clone().setY(3), "#ffffff", 0.6);
    }
  }

  private tick(t: number, dt: number): void {
    this.fx.tick(t, dt);
    this.texts.tick(t);
    const s = this.state;
    if (!s) return;
    const at = cupsAt(s.cups, s.swaps, s.swapMs, s.phase === "show" ? 0 : this.now() - s.shuffleAt);
    // Les gobelets retombent un peu avant le début du mélange.
    const open = s.phase === "reveal" || (s.phase === "show" && s.phaseEndsAt - this.now() > 500);
    this.lift += ((open ? 1 : 0) - this.lift) * Math.min(1, dt * 11);
    this.cups.forEach((c, k) => {
      const p = at[k]!;
      c.position.set((p.x - (s.cups - 1) / 2) * GAP, this.lift * 1.35, p.z * 1.15);
      c.rotation.x = -this.lift * 0.3;
    });
    const b = at[s.start]!;
    this.ball.position.set((b.x - (s.cups - 1) / 2) * GAP, 0.37, b.z * 1.15);
    this.ball.visible = this.lift > 0.04;
  }

  destroy(): void {
    this.stage.dispose();
  }
}
