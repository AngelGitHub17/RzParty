/**
 * Gribouillis en 3D : l'atelier du peintre entre deux dessins. Le dessinateur pose près de son chevalet,
 * la feuille y est accrochée, et ceux qui ont trouvé sautent de joie à la révélation.
 */
import { PLAYER_COLORS, type DessinState, type PublicPlayer } from "@rzparty/shared";
import { Cast, FloatTexts, Particles, Stage3D, THREE, toon } from "./kit3d.ts";

export class AtelierScene {
  private readonly stage: Stage3D;
  private readonly cast: Cast;
  private readonly fx = new Particles();
  private readonly texts = new FloatTexts();
  private readonly paper: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly picture = document.createElement("canvas");
  private readonly texture: THREE.CanvasTexture;
  private key = "";

  constructor(host: HTMLElement) {
    this.stage = new Stage3D(host, { fov: 38 });
    const scene = this.stage.scene;
    for (let k = 0; k < 9; k++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(24, 0.2, 1.6), toon(k % 2 ? 0xd9a066 : 0xcf9459));
      plank.position.set(0, -0.1, -5 + k * 1.6);
      scene.add(plank);
    }
    const wall = new THREE.Mesh(new THREE.BoxGeometry(26, 9, 0.3), toon(0xffe3ee));
    wall.position.set(0, 4.4, -5.4);
    scene.add(wall);
    // Taches de peinture au mur et pots au sol.
    const paints = [0xf0483e, 0xffc83d, 0x2db866, 0x2f6bef, 0x9257e8, 0xf58ab8];
    paints.forEach((c, i) => {
      const splash = new THREE.Mesh(new THREE.CircleGeometry(0.45 + (i % 3) * 0.2, 20), toon(c));
      splash.position.set(-7 + i * 2.9, 4.6 + (i % 2) * 1.5, -5.2);
      const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.5, 16), toon(0xdfe7ee));
      pot.position.set(i < 3 ? -5.6 + i * 0.75 : 3.6 + (i - 3) * 0.75, 0.25, -2.6);
      const top = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.06, 16), toon(c));
      top.position.copy(pot.position).setY(0.52);
      scene.add(splash, pot, top);
    });
    // Le chevalet et sa feuille.
    const easel = new THREE.Group();
    const wood = toon(0x8a5530);
    for (const [x, z, rz, rx] of [[-1.5, 0, -0.12, -0.08], [1.5, 0, 0.12, -0.08], [0, -0.9, 0, 0.18]] as const) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 4.8, 10), wood);
      leg.position.set(x, 2.3, z);
      leg.rotation.set(rx, 0, rz);
      easel.add(leg);
    }
    const tray = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.14, 0.4), wood);
    tray.position.set(0, 1.12, 0.26);
    const board = new THREE.Mesh(new THREE.BoxGeometry(4.3, 3.3, 0.08), toon(0xe3b57a));
    board.position.set(0, 2.85, 0.14);
    this.picture.width = 640;
    this.picture.height = 480;
    this.texture = new THREE.CanvasTexture(this.picture);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.paper = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), new THREE.MeshBasicMaterial({ map: this.texture }));
    this.paper.position.set(0, 2.85, 0.2);
    easel.add(tray, board, this.paper);
    easel.position.set(0, 0, -2.6);
    scene.add(easel, this.fx.group, this.texts.group);
    this.cast = new Cast(scene, { scale: 0.9, colorHex: (c) => PLAYER_COLORS[c]?.hex ?? 0xffffff });
    this.stage.onTick((now, dt) => {
      this.cast.tick(now);
      this.fx.tick(now, dt);
      this.texts.tick(now);
    });
    const dist = Math.max(8.6, 4.6 / (Math.tan((19 * Math.PI) / 180) * this.stage.aspect));
    this.stage.look(new THREE.Vector3(0, 3.4, dist), new THREE.Vector3(0, 2, -1.4), true);
  }

  /** Recopie le dessin sur la feuille du chevalet. */
  setDrawing(source: HTMLCanvasElement): void {
    this.picture.getContext("2d")?.drawImage(source, 0, 0, this.picture.width, this.picture.height);
    this.texture.needsUpdate = true;
  }

  update(d: DessinState, players: PublicPlayer[]): void {
    const ids = Object.keys(d.scores).filter((id) => players.some((p) => p.id === id));
    const others = ids.filter((id) => id !== d.drawer);
    this.cast.sync(players, ids, (id) => {
      if (id === d.drawer) return new THREE.Vector3(2.55, 0, -1.9);
      // Les autres de part et d'autre, pour ne pas cacher la feuille.
      const k = others.indexOf(id);
      const side = k % 2 ? 1 : -1;
      const n = Math.floor(k / 2);
      return new THREE.Vector3(side * ((k % 2 ? 3.5 : 2.7) + n * 0.7), 0, (k % 2 ? -0.7 : -0.4) + n * 0.8);
    });
    const reveal = d.phase === "reveal";
    this.cast.each((c, id) => c.face(id === d.drawer ? new THREE.Vector3(1, 0, 14) : new THREE.Vector3(0, 0, reveal ? 14 : -2.6)));
    const key = `${d.turn}:${d.phase}`;
    if (key === this.key) return;
    this.key = key;
    if (!reveal) return;
    for (const f of d.found) {
      const c = this.cast.get(f.id);
      if (!c) continue;
      c.cheer(2200);
      this.texts.add(`+${f.points}`, c.group.position.clone().setY(2), "#8ff0a4", 0.7);
    }
    const drawer = this.cast.get(d.drawer);
    if (drawer && d.drawerPoints) {
      drawer.cheer(1800);
      this.texts.add(`+${d.drawerPoints}`, drawer.group.position.clone().setY(2.1), "#ffe58a", 0.8);
      this.fx.burst(new THREE.Vector3(0, 4.4, -2), { count: 40, colors: [0xf0483e, 0xffc83d, 0x2db866, 0x2f6bef, 0xf58ab8], speed: 3.6, up: 1.4, gravity: 4, life: 1600, size: 0.22 });
    }
  }

  destroy(): void {
    this.cast.dispose();
    this.texture.dispose();
    this.stage.dispose();
  }
}
