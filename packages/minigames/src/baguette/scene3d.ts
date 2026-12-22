/**
 * Coupe juste en 3D : le plan de travail d'une boulangerie, une baguette dorée sur sa planche et un
 * couteau qui suit le joueur. À la révélation, la baguette se sépare exactement au bon endroit.
 */
import { Particles, Stage3D, THREE, toon } from "../three/kit3d.ts";
import { PARTS, type BaguetteState } from "./types.ts";

const FULL = 8;

export class BaguetteScene {
  private readonly stage: Stage3D;
  private readonly fx = new Particles();
  private readonly loaf = new THREE.Group();
  private readonly knife = new THREE.Group();
  private halves: THREE.Group[] = [];
  private key = "";
  private revealed = 0;
  private left = -FULL / 2;
  private width = FULL;
  private target = 0.5;
  private gap = 0;
  private open = false;
  private knifeAt: number | null = null;
  private dropped = false;

  constructor(host: HTMLElement) {
    this.stage = new Stage3D(host, { fov: 12, background: 0xffe9c7 });
    const scene = this.stage.scene;
    const wall = new THREE.Mesh(new THREE.BoxGeometry(30, 12, 0.2), toon(0xfff1d6));
    wall.position.set(0, 4, -4);
    scene.add(wall);
    for (let k = 0; k < 18; k++) {
      const tile = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.1, 0.1), toon(k % 2 ? 0xbfe3f2 : 0xffffff));
      tile.position.set(-13 + k * 1.56, 0.9, -3.85);
      scene.add(tile);
    }
    const table = new THREE.Mesh(new THREE.BoxGeometry(24, 0.5, 6), toon(0xb87a45));
    table.position.set(0, -0.6, 0);
    const board = new THREE.Mesh(new THREE.BoxGeometry(FULL + 1, 0.22, 2.3), toon(0xe3b57a));
    board.position.set(0, -0.24, 0);
    scene.add(table, board, this.loaf, this.knife, this.fx.group);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 1.5), toon(0xdfe7ee));
    blade.position.set(0, 0, 0);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.8), toon(0x3c3c46));
    handle.position.set(0, 0.12, 1.1);
    this.knife.add(blade, handle);
    const fit = (FULL / 2 + 0.35) / (Math.tan((6 * Math.PI) / 180) * this.stage.aspect);
    // Longue focale, bien en face : presque pas de perspective, l'écran garde les proportions de la baguette.
    this.stage.look(new THREE.Vector3(0, fit * 0.42, fit), new THREE.Vector3(0, 0.35, 0), true);
    this.stage.onTick((t, dt) => {
      this.fx.tick(t, dt);
      this.gap += ((this.open ? 0.32 : 0) - this.gap) * Math.min(1, dt * 8);
      if (this.halves.length === 2) {
        this.halves[0]!.position.x = -this.gap / 2;
        this.halves[1]!.position.x = this.gap / 2;
      }
      this.knife.visible = this.knifeAt !== null || this.open;
      const x = this.left + (this.open ? this.target : (this.knifeAt ?? 0.5)) * this.width;
      const y = this.open || this.dropped ? 0.35 : 1.35 + Math.sin(t / 350) * 0.04;
      this.knife.position.set(x, this.knife.position.y + (y - this.knife.position.y) * Math.min(1, dt * 14), 0.1);
    });
  }

  /** Bords de la baguette, en fraction de la largeur de l'affichage. */
  edges(): [number, number] {
    const w = this.stage.canvas.clientWidth || 1;
    const x = (k: number) => this.stage.toScreen(new THREE.Vector3(k, 0.35, 0)).x / w;
    return [x(this.left), x(this.left + this.width)];
  }

  /** Un morceau de baguette, de a à b (fractions de la longueur). */
  private piece(a: number, b: number): THREE.Group {
    const g = new THREE.Group();
    const steps = Math.max(2, Math.round((b - a) * 48));
    const radius = (k: number) => 0.58 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(k * 2 - 1), 7)), 0.5);
    const pts: THREE.Vector2[] = [new THREE.Vector2(0, a * this.width)];
    for (let i = 0; i <= steps; i++) {
      const k = a + ((b - a) * i) / steps;
      pts.push(new THREE.Vector2(radius(k), k * this.width));
    }
    pts.push(new THREE.Vector2(0, b * this.width));
    const crust = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), toon(0xd9913f));
    crust.rotation.z = -Math.PI / 2;
    crust.position.set(this.left, 0.35, 0);
    crust.scale.x = 0.8;
    g.add(crust);
    // Grignes : des entailles en biais, irrégulières pour qu'on ne puisse pas les compter comme une règle.
    for (let k = 0.07 + ((this.width * 7) % 0.05), i = 0; k < 0.95; k += 0.095 + ((i * 37) % 11) * 0.004, i++) {
      if (k < a + 0.03 || k > b - 0.03) continue;
      const slash = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), toon(0xf6d49a));
      slash.scale.set(0.95, 0.16, 0.3);
      slash.position.set(this.left + k * this.width, 0.35 + 0.44, 0);
      slash.rotation.y = 0.75;
      g.add(slash);
    }
    return g;
  }

  update(s: BaguetteState, at: number | null, dropped: boolean): void {
    const key = `${s.round}`;
    if (key !== this.key) {
      this.key = key;
      this.width = FULL * s.length;
      this.left = -this.width / 2 + (s.shift * (FULL - this.width)) / 2;
      this.target = PARTS[s.part]!.value;
      this.loaf.clear();
      this.halves = [this.piece(0, this.target), this.piece(this.target, 1)];
      // Tant que rien n'est coupé, on montre une baguette entière : la coupure ne doit pas se voir.
      this.loaf.add(this.piece(0, 1));
      this.gap = 0;
    }
    this.knifeAt = at;
    this.dropped = dropped;
    this.open = s.phase !== "cut";
    if (this.open && this.revealed !== s.round) {
      this.revealed = s.round;
      this.loaf.clear();
      this.loaf.add(...this.halves);
      this.fx.burst(new THREE.Vector3(this.left + this.target * this.width, 0.7, 0.3), { count: 22, colors: [0xf6d49a, 0xd9913f], speed: 2.4, up: 1.2, gravity: 5, life: 900, size: 0.13 });
    }
  }

  destroy(): void {
    this.stage.dispose();
  }
}
