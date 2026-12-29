import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { avatarHex, type Avatar } from "@rzparty/shared";

/**
 * Avatar RzParty en 3D, construit uniquement avec des formes simples (sphères, capsules…) :
 * léger, sans fichier à charger, et réutilisable tel quel sur le plateau (phase 3).
 * Le pion mesure environ 1,2 unité de haut, posé sur y = 0, le visage tourné vers +Z.
 */

const INK = 0x1e2a4a;
let gradient: THREE.DataTexture | null = null;

/** Dégradé en 3 paliers : donne l'aspect « dessin animé » (toon shading). */
function toonGradient(): THREE.DataTexture {
  if (gradient) return gradient;
  const data = new Uint8Array([90, 90, 90, 255, 180, 180, 180, 255, 255, 255, 255, 255]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = THREE.NearestFilter;
  gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const toon = (color: THREE.ColorRepresentation) => new THREE.MeshToonMaterial({ color, gradientMap: toonGradient() });
const flat = (color: THREE.ColorRepresentation) => new THREE.MeshBasicMaterial({ color });

/** Contour sombre façon dessin : une copie un peu plus grosse, vue de l'intérieur. */
function outlined(mesh: THREE.Mesh, thickness = 0.022): THREE.Group {
  const group = new THREE.Group();
  // Le groupe prend la place du maillage : contour et maillage restent superposés.
  group.position.copy(mesh.position);
  group.rotation.copy(mesh.rotation);
  group.scale.copy(mesh.scale);
  mesh.position.set(0, 0, 0);
  mesh.rotation.set(0, 0, 0);
  mesh.scale.set(1, 1, 1);
  const outline = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ color: INK, side: THREE.BackSide }));
  mesh.geometry.computeBoundingBox();
  // Épaisseur constante à l'écran, quelle que soit l'échelle de l'objet.
  const size = mesh.geometry.boundingBox!.getSize(new THREE.Vector3()).multiply(group.scale);
  outline.scale.set(1 + (thickness / Math.max(size.x, 0.01)) * 2, 1 + (thickness / Math.max(size.y, 0.01)) * 2, 1 + (thickness / Math.max(size.z, 0.01)) * 2);
  group.add(mesh, outline);
  return group;
}

function place<T extends THREE.Object3D>(obj: T, x: number, y: number, z: number): T {
  obj.position.set(x, y, z);
  return obj;
}

interface Head {
  /** Centre de la tête. */
  y: number;
  r: number;
  /** Profondeur du visage (z de la surface) à une position (x, y) relative au centre. */
  surface(x: number, y: number): number;
  neck: number;
  top: number;
}

/** Le corps, pour poser les motifs : rayon à une hauteur donnée (corps rond), ou boîte (corps carré). */
interface Torso {
  bottom: number;
  top: number;
  radiusAt(y: number): number;
  box?: { w: number; d: number; y: number; h: number };
}

const capsuleTorso = (cy: number, half: number, r: number): Torso => ({
  bottom: cy - half - r,
  top: cy + half + r,
  radiusAt: (y) => {
    const dy = Math.max(0, Math.abs(y - cy) - half);
    return Math.sqrt(Math.max(0, r * r - dy * dy));
  },
});

function buildBodyAndHead(avatar: Avatar, bodyColor: THREE.Color): { group: THREE.Group; head: Head; torso: Torso } {
  const group = new THREE.Group();
  const mat = toon(bodyColor);
  const sphereHead = (y: number, r: number): Head => ({
    y,
    r,
    surface: (x, dy) => Math.sqrt(Math.max(0, r * r - x * x - dy * dy)),
    neck: y - r * 0.9,
    top: y + r,
  });

  switch (avatar.shape) {
    case "grand": {
      group.add(outlined(place(new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.3, 8, 24), mat), 0, 0.36, 0)));
      group.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(0.23, 32, 24), mat), 0, 0.86, 0)));
      return { group, head: sphereHead(0.86, 0.23), torso: capsuleTorso(0.36, 0.15, 0.19) };
    }
    case "carre": {
      group.add(outlined(place(new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.44, 0.42, 4, 0.1), mat), 0, 0.24, 0)));
      group.add(outlined(place(new THREE.Mesh(new RoundedBoxGeometry(0.56, 0.5, 0.48, 4, 0.14), mat), 0, 0.74, 0)));
      return {
        group,
        head: { y: 0.74, r: 0.27, surface: () => 0.24, neck: 0.48, top: 0.99 },
        torso: { bottom: 0.02, top: 0.46, radiusAt: () => 0.24, box: { w: 0.52, d: 0.42, y: 0.24, h: 0.44 } },
      };
    }
    case "poire": {
      const profile = [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.28, 0.02),
        new THREE.Vector2(0.34, 0.14),
        new THREE.Vector2(0.3, 0.32),
        new THREE.Vector2(0.18, 0.5),
        new THREE.Vector2(0.12, 0.6),
        new THREE.Vector2(0.0, 0.62),
      ];
      group.add(outlined(new THREE.Mesh(new THREE.LatheGeometry(profile, 32), mat)));
      group.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(0.22, 32, 24), mat), 0, 0.8, 0)));
      const radiusAt = (y: number) => {
        for (let i = 1; i < profile.length; i++) {
          const a = profile[i - 1]!, b = profile[i]!;
          if (y <= b.y) return a.x + ((b.x - a.x) * (y - a.y)) / Math.max(1e-6, b.y - a.y);
        }
        return 0;
      };
      return { group, head: sphereHead(0.8, 0.22), torso: { bottom: 0, top: 0.6, radiusAt } };
    }
    default: {
      group.add(outlined(place(new THREE.Mesh(new THREE.CapsuleGeometry(0.25, 0.14, 8, 24), mat), 0, 0.32, 0)));
      group.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 24), mat), 0, 0.8, 0)));
      return { group, head: sphereHead(0.8, 0.28), torso: capsuleTorso(0.32, 0.07, 0.25) };
    }
  }
}

/** Petit morceau d'arc (sourcils, yeux fermés, bouche). */
function arc(radius: number, tube: number, start: number, length: number, color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 8, 24, length), flat(color));
  mesh.rotation.z = start;
  return mesh;
}

function buildFace(avatar: Avatar, head: Head, sleepy: boolean): THREE.Group {
  const face = new THREE.Group();
  const s = head.r / 0.27;
  const ex = 0.1 * s, ey = 0.01 * s;
  const onFace = (obj: THREE.Object3D, x: number, y: number, lift = 0.005) => {
    obj.position.set(x, head.y + y, head.surface(x, y) + lift);
    face.add(obj);
    return obj;
  };

  const kind = sleepy ? "endormis" : avatar.eyes;
  for (const side of [-1, 1]) {
    const x = side * ex;
    if (kind === "etoiles") {
      const star = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.055 * s, 0.024 * s)), flat(0xffd23f));
      const back = new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.068 * s, 0.032 * s)), flat(INK));
      onFace(back, x, ey, 0.006);
      onFace(star, x, ey, 0.01);
    } else if (kind === "joyeux") {
      onFace(arc(0.035 * s, 0.009 * s, 0, Math.PI, INK), x, ey - 0.01 * s, 0.01);
    } else if (kind === "endormis") {
      onFace(arc(0.035 * s, 0.009 * s, Math.PI, Math.PI, INK), x, ey + 0.01 * s, 0.01);
    } else {
      const big = kind === "surpris";
      const white = new THREE.Mesh(new THREE.SphereGeometry(big ? 0.05 * s : 0.042 * s, 20, 16), flat(0xffffff));
      white.scale.set(1, big ? 1 : 1.3, 0.45);
      onFace(white, x, ey);
      const pupil = new THREE.Mesh(new THREE.SphereGeometry((big ? 0.018 : 0.024) * s, 16, 12), flat(INK));
      pupil.scale.z = 0.5;
      onFace(pupil, x + (kind === "malicieux" ? 0.012 * s : 0.006 * s), ey - 0.01 * s, (big ? 0.03 : 0.022) * s);
      if (kind === "cils") {
        for (const k of [-1, 0, 1]) {
          const lash = new THREE.Mesh(new THREE.BoxGeometry(0.008 * s, 0.035 * s, 0.008), flat(INK));
          lash.rotation.z = -(k + side * 0.6) * 0.45;
          onFace(lash, x + k * 0.022 * s, ey + 0.07 * s, 0.012);
        }
      }
      if (kind === "malicieux") {
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.016 * s, 0.01), flat(INK));
        brow.rotation.z = side * -0.25;
        onFace(brow, x, ey + 0.06 * s, 0.01);
      }
    }
  }

  // Joues
  for (const side of [-1, 1]) {
    const blush = new THREE.Mesh(new THREE.SphereGeometry(0.035 * s, 16, 12), flat(0xff9bb0));
    blush.scale.set(1.3, 0.7, 0.25);
    onFace(blush, side * 0.16 * s, -0.08 * s);
  }

  // Bouche
  const my = -0.11 * s;
  if (avatar.extra !== "moustache") {
    switch (avatar.mouth) {
      case "rire": {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.05 * s, 20, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), flat(INK));
        m.scale.set(1.2, 1, 0.4);
        onFace(m, 0, my + 0.015 * s);
        break;
      }
      case "o": {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.025 * s, 16, 12), flat(INK));
        m.scale.set(0.9, 1.15, 0.4);
        onFace(m, 0, my);
        break;
      }
      case "neutre":
        onFace(new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.014 * s, 0.01), flat(INK)), 0, my);
        break;
      case "dents": {
        onFace(arc(0.05 * s, 0.009 * s, Math.PI, Math.PI, INK), 0, my + 0.03 * s, 0.01);
        for (const side of [-1, 1]) onFace(new THREE.Mesh(new THREE.BoxGeometry(0.022 * s, 0.03 * s, 0.012), flat(0xffffff)), side * 0.012 * s, my - 0.028 * s, 0.012);
        break;
      }
      case "bisou": {
        for (const dy of [0.012, -0.012]) {
          const lip = new THREE.Mesh(new THREE.SphereGeometry(0.018 * s, 14, 10), flat(0xff6b8b));
          lip.scale.set(1.1, 0.8, 0.5);
          onFace(lip, 0.005 * s, my + dy * s, 0.01);
        }
        break;
      }
      case "langue": {
        onFace(arc(0.05 * s, 0.009 * s, Math.PI, Math.PI, INK), 0, my + 0.03 * s, 0.01);
        const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 16, 12), flat(0xff7a8a));
        tongue.scale.set(1, 1.2, 0.5);
        onFace(tongue, 0.015 * s, my - 0.01 * s, 0.012);
        break;
      }
      default:
        onFace(arc(0.05 * s, 0.009 * s, Math.PI, Math.PI, INK), 0, my + 0.03 * s, 0.01);
    }
  }
  return face;
}

function buildHat(avatar: Avatar, head: Head, accent: THREE.Color): THREE.Object3D | null {
  const mat = toon(accent);
  const white = toon(0xffffff);
  const r = head.r;
  const g = new THREE.Group();
  const square = avatar.shape === "carre";
  switch (avatar.hat) {
    case "casquette": {
      if (square) {
        g.add(outlined(place(new THREE.Mesh(new RoundedBoxGeometry(0.6, 0.14, 0.52, 3, 0.06), mat), 0, head.top + 0.03, 0)));
        g.add(outlined(place(new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.03, 0.24, 2, 0.012), mat), 0, head.top - 0.02, 0.32)));
        return g;
      }
      const cap = new THREE.Mesh(new THREE.SphereGeometry(r * 1.03, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2.1), mat);
      g.add(outlined(place(cap, 0, head.y + r * 0.15, 0)));
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.75, r * 0.75, 0.03, 24, 1, false, -Math.PI / 2, Math.PI), mat);
      g.add(outlined(place(brim, 0, head.y + r * 0.2, r * 0.6)));
      return g;
    }
    case "couronne": {
      const gold = toon(accent);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.62, r * 0.32, 24, 1, true), gold);
      band.material.side = THREE.DoubleSide;
      g.add(place(band, 0, head.top - r * 0.02, 0));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const spike = new THREE.Mesh(new THREE.ConeGeometry(r * 0.12, r * 0.3, 12), gold);
        g.add(place(spike, Math.sin(a) * r * 0.6, head.top + r * 0.28, Math.cos(a) * r * 0.6));
        const gem = new THREE.Mesh(new THREE.SphereGeometry(r * 0.05, 12, 8), flat(0xffffff));
        g.add(place(gem, Math.sin(a) * r * 0.62, head.top + r * 0.42, Math.cos(a) * r * 0.62));
      }
      return g;
    }
    case "pointu": {
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 0.75, r * 1.5, 32), mat);
      g.add(outlined(place(cone, 0, head.top + r * 0.45, 0)));
      g.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.16, 16, 12), white), 0, head.top + r * 1.2, 0)));
      g.rotation.z = -0.15;
      return g;
    }
    case "bonnet": {
      if (square) {
        g.add(outlined(place(new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.2, 0.54, 3, 0.08), mat), 0, head.top + 0.04, 0)));
        g.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 16, 12), white), 0, head.top + 0.2, 0)));
        return g;
      }
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      g.add(outlined(place(dome, 0, head.y + r * 0.2, 0)));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 1.0, r * 0.12, 12, 32), toon(accent.clone().multiplyScalar(0.85)));
      rim.rotation.x = Math.PI / 2;
      g.add(place(rim, 0, head.y + r * 0.22, 0));
      g.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.2, 16, 12), white), 0, head.top + r * 0.25, 0)));
      return g;
    }
    case "noeud": {
      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.ConeGeometry(r * 0.22, r * 0.4, 16), mat);
        lobe.rotation.z = side * Math.PI / 2;
        g.add(place(lobe, side * r * 0.2, 0, 0));
      }
      g.add(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 12, 8), mat), 0, 0, 0));
      g.position.set(r * 0.55, head.top - r * 0.15, r * 0.35);
      g.rotation.set(0, 0.6, -0.4);
      return g;
    }
    case "haut": {
      const top = square ? head.top : head.top - r * 0.12;
      g.add(outlined(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, 0.025, 32), mat), 0, top, 0)));
      g.add(outlined(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.6, r * 0.62, r * 0.95, 32), mat), 0, top + r * 0.48, 0)));
      g.add(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.625, r * 0.635, r * 0.2, 32), toon(accent.clone().multiplyScalar(0.55))), 0, top + r * 0.14, 0));
      g.rotation.z = -0.08;
      return g;
    }
    case "chat":
    case "cornes": {
      const cat = avatar.hat === "chat";
      for (const side of [-1, 1]) {
        const ear = new THREE.Group();
        const cone = new THREE.Mesh(new THREE.ConeGeometry(r * (cat ? 0.3 : 0.14), r * (cat ? 0.55 : 0.42), cat ? 4 : 16), mat);
        if (cat) cone.rotation.y = Math.PI / 4;
        ear.add(outlined(cone));
        if (cat) {
          const inner = new THREE.Mesh(new THREE.ConeGeometry(r * 0.16, r * 0.36, 4), toon(0xff9bb0));
          inner.rotation.y = Math.PI / 4;
          inner.scale.z = 0.3;
          ear.add(place(inner, 0, -r * 0.04, r * 0.12));
        }
        ear.rotation.z = -side * (cat ? 0.35 : 0.55);
        const ex = side * r * (cat ? 0.6 : 0.48);
        const ey = square ? head.top + r * 0.12 : head.y + Math.sqrt(Math.max(0, r * r - ex * ex)) * 0.92 + r * 0.12;
        g.add(place(ear, ex, ey, 0));
      }
      return g;
    }
    case "helice": {
      const cap = buildHat({ ...avatar, hat: "casquette" }, head, accent);
      if (cap) g.add(cap);
      const y = square ? head.top + 0.1 : head.y + r * 1.18;
      g.add(place(new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, r * 0.35, 8), toon(INK)), 0, y + r * 0.15, 0));
      for (const side of [-1, 1]) {
        const blade = new THREE.Mesh(new THREE.SphereGeometry(r * 0.3, 16, 10), toon(side < 0 ? 0xffc83d : 0xf0483e));
        blade.scale.set(1, 0.14, 0.4);
        blade.rotation.x = side * 0.3;
        g.add(outlined(place(blade, side * r * 0.3, y + r * 0.34, 0)));
      }
      g.add(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.08, 12, 8), toon(INK)), 0, y + r * 0.36, 0));
      return g;
    }
    case "toque": {
      const y = square ? head.top - 0.02 : head.top - r * 0.2;
      g.add(outlined(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.68, r * 0.66, r * 0.36, 28), mat), 0, y + r * 0.18, 0)));
      g.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.55, 24, 16), white), 0, y + r * 0.72, 0)));
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        g.add(outlined(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.34, 18, 12), white), Math.sin(a) * r * 0.5, y + r * 0.66, Math.cos(a) * r * 0.5)));
      }
      return g;
    }
    case "sorcier": {
      const y = square ? head.top : head.top - r * 0.14;
      g.add(outlined(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.2, r * 1.2, 0.03, 32), mat), 0, y, 0)));
      g.add(outlined(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.36, r * 0.68, r * 0.75, 28), mat), 0, y + r * 0.38, 0)));
      const tip = new THREE.Mesh(new THREE.ConeGeometry(r * 0.36, r * 0.85, 24), mat);
      tip.rotation.z = -0.5;
      g.add(outlined(place(tip, r * 0.18, y + r * 1.05, 0)));
      g.add(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.64, r * 0.7, r * 0.17, 28), toon(0xffc83d)), 0, y + r * 0.12, 0));
      return g;
    }
    case "fleurs": {
      const flowers = 8;
      const ring = r * (square ? 1.08 : 0.86);
      const y = square ? head.top - 0.03 : head.y + r * 0.62;
      for (let i = 0; i < flowers; i++) {
        const a = (i / flowers) * Math.PI * 2;
        const flower = new THREE.Group();
        const petal = toon(i % 4 === 0 ? 0xffffff : i % 2 ? 0xf45fae : accent);
        for (let k = 0; k < 5; k++) {
          const p = (k / 5) * Math.PI * 2;
          const leaf = new THREE.Mesh(new THREE.SphereGeometry(r * 0.13, 12, 8), petal);
          leaf.scale.z = 0.5;
          flower.add(place(leaf, Math.cos(p) * r * 0.14, Math.sin(p) * r * 0.14, 0));
        }
        flower.add(place(new THREE.Mesh(new THREE.SphereGeometry(r * 0.1, 12, 8), toon(0xffc83d)), 0, 0, r * 0.05));
        flower.position.set(Math.sin(a) * ring, y, Math.cos(a) * ring);
        flower.rotation.y = a;
        g.add(flower);
      }
      return g;
    }
    case "champignon": {
      const y = square ? head.top - 0.04 : head.y + r * 0.42;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.3, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), mat);
      dome.scale.y = square ? 0.72 : 0.86;
      g.add(outlined(place(dome, 0, y, 0)));
      g.add(place(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.28, r * 1.1, r * 0.1, 32), toon(0xfff1dc)), 0, y - r * 0.04, 0));
      const k = square ? 0.72 : 0.86;
      for (const [a, up, size] of [[0.35, 0.55, 0.24], [-0.6, 0.85, 0.2], [1.7, 0.6, 0.24], [3, 0.75, 0.26], [-1.8, 0.5, 0.2], [0.2, 1.25, 0.2]] as const) {
        const spot = new THREE.Mesh(new THREE.SphereGeometry(r * size, 16, 10), white);
        const n = new THREE.Vector3(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));
        spot.scale.z = 0.25;
        spot.position.set(n.x * r * 1.29, y + n.y * r * 1.29 * k, n.z * r * 1.29);
        spot.lookAt(spot.position.clone().add(n));
        g.add(spot);
      }
      return g;
    }
    case "aureole": {
      const halo = new THREE.Mesh(new THREE.TorusGeometry(r * 0.62, r * 0.09, 12, 36), flat(0xffd95a));
      halo.rotation.x = Math.PI / 2 - 0.18;
      g.add(outlined(place(halo, 0, head.top + r * 0.42, 0)));
      return g;
    }
    case "feuille": {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, r * 0.4, 8), toon(0x4f8a2b));
      g.add(place(stem, 0, head.top + r * 0.18, 0));
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(r * 0.25, 16, 12), mat);
      leaf.scale.set(1.4, 0.35, 0.8);
      leaf.rotation.z = 0.5;
      g.add(outlined(place(leaf, r * 0.22, head.top + r * 0.42, 0)));
      return g;
    }
    default:
      return null;
  }
}

function buildExtra(avatar: Avatar, head: Head, accent: THREE.Color, body: THREE.Color, torso: Torso): THREE.Object3D | null {
  const s = head.r / 0.27;
  const g = new THREE.Group();
  switch (avatar.extra) {
    case "lunettes": {
      for (const side of [-1, 1]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.06 * s, 0.01 * s, 8, 24), flat(INK));
        g.add(place(ring, side * 0.1 * s, head.y + 0.01 * s, head.surface(side * 0.1 * s, 0.01 * s) + 0.03 * s));
      }
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08 * s, 0.012 * s, 0.01), flat(INK));
      g.add(place(bridge, 0, head.y + 0.02 * s, head.surface(0, 0) + 0.035 * s));
      return g;
    }
    case "echarpe": {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.22 * s, 0.05 * s, 12, 32), toon(accent));
      scarf.rotation.x = Math.PI / 2;
      g.add(outlined(place(scarf, 0, head.neck + 0.02, 0)));
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.07 * s, 0.2 * s, 0.04 * s), toon(accent));
      tail.rotation.z = 0.2;
      g.add(outlined(place(tail, 0.1 * s, head.neck - 0.1 * s, 0.2 * s)));
      return g;
    }
    case "moustache": {
      for (const side of [-1, 1]) {
        const half = new THREE.Mesh(new THREE.SphereGeometry(0.045 * s, 16, 12), toon(body.clone().multiplyScalar(0.45)));
        half.scale.set(1.5, 0.6, 0.5);
        half.rotation.z = side * 0.25;
        g.add(place(half, side * 0.05 * s, head.y - 0.085 * s, head.surface(side * 0.05 * s, -0.085 * s) + 0.01));
      }
      return g;
    }
    case "cape": {
      const height = Math.max(0.3, head.neck - 0.03);
      // La cape tombe des épaules et s'écarte autour du corps, quelle que soit sa forme.
      let widest = 0;
      for (let k = 0; k <= 10; k++) widest = Math.max(widest, torso.radiusAt(torso.bottom + ((torso.top - torso.bottom) * k) / 10));
      if (torso.box) widest = Math.hypot(torso.box.w, torso.box.d) / 2;
      const shoulders = torso.box ? widest * 0.85 : Math.max(0.12, torso.radiusAt(head.neck - 0.04)) + 0.05;
      const cape = new THREE.Mesh(new THREE.CylinderGeometry(shoulders, widest + 0.07, height, 32, 1, true, Math.PI / 2 + 0.25, Math.PI - 0.5), toon(accent));
      (cape.material as THREE.Material).side = THREE.DoubleSide;
      g.add(place(cape, 0, 0.03 + height / 2, -0.02));
      return g;
    }
    case "medaille": {
      const y = head.neck - 0.16 * s;
      const front = avatar.shape === "carre" ? 0.22 : torso.radiusAt(y);
      for (const side of [-1, 1]) {
        const ribbon = new THREE.Mesh(new THREE.BoxGeometry(0.035 * s, 0.2 * s, 0.012), toon(accent));
        ribbon.rotation.z = side * 0.42;
        ribbon.rotation.x = -0.1;
        g.add(place(ribbon, side * 0.045 * s, y + 0.08 * s, front + 0.012));
      }
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.065 * s, 0.065 * s, 0.022, 24), toon(0xffc83d));
      disc.rotation.x = Math.PI / 2;
      g.add(outlined(place(disc, 0, y - 0.02 * s, front + 0.025)));
      g.add(place(new THREE.Mesh(new THREE.ShapeGeometry(starShape(0.042 * s, 0.018 * s)), flat(0xffffff)), 0, y - 0.02 * s, front + 0.038));
      return g;
    }
    case "ailes": {
      const y = torso.bottom + (torso.top - torso.bottom) * 0.62;
      const back = torso.box ? torso.box.d / 2 : torso.radiusAt(y);
      for (const side of [-1, 1]) {
        const wing = new THREE.Group();
        // Trois plumes en éventail, de la plus longue (en haut) à la plus courte.
        [[0.34, 0.75, 0.1], [0.28, 0.3, 0.02], [0.2, -0.15, -0.05]].forEach(([length, tilt, up]) => {
          const feather = new THREE.Mesh(new THREE.SphereGeometry(0.5, 18, 12), toon(0xffffff));
          feather.scale.set(length!, 0.13, 0.05);
          feather.rotation.z = tilt!;
          wing.add(outlined(place(feather, Math.cos(tilt!) * length! * 0.45, up! + Math.sin(tilt!) * length! * 0.45, 0)));
        });
        wing.scale.set(side * 1.45, 1.45, 1);
        wing.rotation.y = side * 0.2;
        g.add(place(wing, side * 0.1, y, -back - 0.01));
      }
      return g;
    }
    case "papillon": {
      for (const side of [-1, 1]) {
        const lobe = new THREE.Mesh(new THREE.ConeGeometry(0.05 * s, 0.09 * s, 12), toon(accent));
        lobe.rotation.z = side * Math.PI / 2;
        g.add(place(lobe, side * 0.045 * s, 0, 0));
      }
      g.add(place(new THREE.Mesh(new THREE.SphereGeometry(0.022 * s, 12, 8), toon(accent.clone().multiplyScalar(0.7))), 0, 0, 0.01));
      g.position.set(0, head.neck, avatar.shape === "carre" ? 0.23 : 0.2 * s + 0.04);
      return g;
    }
    default:
      return null;
  }
}

/** Étoile à 5 branches (yeux étoilés). */
function starShape(outer: number, inner: number): THREE.Shape {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    if (i) shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  return shape;
}

/** Motif du corps : ventre clair, taches ou rayures (couleur d'accent). */
function buildPattern(avatar: Avatar, torso: Torso, accent: THREE.Color, body: THREE.Color): THREE.Object3D | null {
  const kind = avatar.pattern ?? "aucun";
  if (kind === "aucun") return null;
  const g = new THREE.Group();
  const h = torso.top - torso.bottom;
  const at = (f: number) => torso.bottom + h * f;
  if (kind === "ventre") {
    const y = at(0.42);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), toon(body.clone().lerp(new THREE.Color(0xffffff), 0.5)));
    const r = torso.box ? 0.17 : torso.radiusAt(y) * 0.68;
    belly.scale.set(r, h * 0.3, 0.05);
    // Posé devant la partie la plus bombée du ventre, pour ne pas s'enfoncer dans un corps évasé.
    let front = 0;
    for (let k = -3; k <= 3; k++) front = Math.max(front, torso.radiusAt(y + (k / 3) * h * 0.3));
    g.add(place(belly, 0, y, (torso.box ? torso.box.d / 2 : front) - 0.02));
    return g;
  }
  const mat = toon(accent);
  if (kind === "rayures") {
    for (const f of [0.28, 0.5, 0.72]) {
      const y = at(f);
      if (torso.box) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(torso.box.w + 0.012, 0.05, torso.box.d + 0.012), mat);
        g.add(place(band, 0, y, 0));
      } else {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(torso.radiusAt(y) - 0.004, 0.024, 8, 40), mat);
        ring.rotation.x = Math.PI / 2;
        g.add(place(ring, 0, y, 0));
      }
    }
    return g;
  }
  // Taches : de petites pastilles posées sur le corps, devant et sur les côtés.
  const spots: [number, number, number][] = [[-0.5, 0.35, 0.055], [0.6, 0.55, 0.045], [0.1, 0.7, 0.04], [-0.15, 0.2, 0.04], [1.6, 0.4, 0.05], [-1.7, 0.55, 0.045], [2.8, 0.45, 0.05]];
  for (const [angle, f, size] of spots) {
    const y = at(f);
    const spot = new THREE.Mesh(new THREE.SphereGeometry(size, 14, 10), mat);
    spot.scale.z = 0.35;
    if (torso.box) {
      const front = Math.abs(angle) < 1;
      spot.position.set(front ? angle * 0.3 : Math.sign(angle) * torso.box.w / 2, y, front ? torso.box.d / 2 : 0);
      if (!front) spot.rotation.y = Math.PI / 2;
    } else {
      const r = torso.radiusAt(y);
      spot.position.set(Math.sin(angle) * r, y, Math.cos(angle) * r);
      spot.rotation.y = angle;
    }
    g.add(spot);
  }
  return g;
}

/** Construit le pion 3D d'un avatar. `bot` ajoute une antenne. */
export function buildAvatar3D(avatar: Avatar, opts: { bot?: boolean; sleepy?: boolean } = {}): THREE.Group {
  const root = new THREE.Group();
  const bodyColor = new THREE.Color(avatarHex(avatar.body));
  const accent = new THREE.Color(avatarHex(avatar.accent, "#F7C21B"));
  const { group, head, torso } = buildBodyAndHead(avatar, bodyColor);
  root.add(group);
  const pattern = buildPattern(avatar, torso, accent, bodyColor);
  if (pattern) root.add(pattern);
  root.add(buildFace(avatar, head, Boolean(opts.sleepy)));
  const hat = buildHat(avatar, head, accent);
  if (hat) root.add(hat);
  const extra = buildExtra(avatar, head, accent, bodyColor, torso);
  if (extra) root.add(extra);
  if (opts.bot) {
    const stalk = place(new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.16, 8), toon(INK)), -0.1, head.top + 0.06, 0);
    stalk.rotation.z = 0.35;
    root.add(stalk, place(new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 8), toon(0xffc83d)), -0.13, head.top + 0.14, 0));
  }
  return root;
}

/** Libère la mémoire graphique d'un objet 3D (à appeler avant de le jeter). */
export function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    mesh.geometry?.dispose();
    const material = mesh.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(material)) material.forEach((m) => m.dispose());
    else material?.dispose();
  });
}
