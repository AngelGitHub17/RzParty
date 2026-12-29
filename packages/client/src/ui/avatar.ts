import { DEFAULT_AVATAR, PLAYER_COLORS, avatarHex, type Avatar, type PublicPlayer } from "@rzparty/shared";
import { svg } from "./dom.ts";

const INK = "#1E2A4A";

/** Éclaircit une couleur hexadécimale (mélange avec du blanc). */
export function lighten(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.round(c + (255 - c) * amount);
  return `#${((f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).padStart(6, "0")}`;
}

/** Assombrit une couleur hexadécimale (contours et ombres). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c * (1 - amount))));
  const r = f((n >> 16) & 255), g = f((n >> 8) & 255), b = f(n & 255);
  return `#${((r << 16) | (g << 8) | b).toString(16).padStart(6, "0")}`;
}

interface Geometry {
  body: string;
  head: string;
  /** Centre et rayon apparent de la tête (pour placer le visage et le chapeau). */
  hx: number;
  hy: number;
  hr: number;
  /** Hauteur du cou (écharpe, nœud papillon). */
  neck: number;
  /** Centre vertical et demi-largeur du corps (motifs). */
  by: number;
  bw: number;
}

function geometry(shape: Avatar["shape"]): Geometry {
  switch (shape) {
    case "grand":
      return {
        body: `<path d="M32 70c0-10 8-16 18-16s18 6 18 16v26c0 7-6 12-13 12H45c-7 0-13-5-13-12z"/>`,
        head: `<circle cx="50" cy="36" r="23"/>`,
        hx: 50, hy: 36, hr: 23, neck: 58, by: 84, bw: 18,
      };
    case "carre":
      return {
        body: `<rect x="24" y="62" width="52" height="44" rx="12"/>`,
        head: `<rect x="23" y="14" width="54" height="52" rx="17"/>`,
        hx: 50, hy: 40, hr: 26, neck: 66, by: 86, bw: 26,
      };
    case "poire":
      return {
        body: `<path d="M38 62c4-4 20-4 24 0 10 8 22 22 22 32 0 9-7 14-16 14H32c-9 0-16-5-16-14 0-10 12-24 22-32z"/>`,
        head: `<circle cx="50" cy="40" r="22"/>`,
        hx: 50, hy: 40, hr: 22, neck: 61, by: 90, bw: 30,
      };
    default:
      return {
        body: `<path d="M26 74c0-12 10-20 24-20s24 8 24 20v18c0 9-7 16-16 16H42c-9 0-16-7-16-16z"/>`,
        head: `<circle cx="50" cy="42" r="27"/>`,
        hx: 50, hy: 42, hr: 27, neck: 64, by: 86, bw: 24,
      };
  }
}

function eyes(kind: Avatar["eyes"], g: Geometry): string {
  const dx = g.hr * 0.36, y = g.hy - g.hr * 0.06, lx = g.hx - dx, rx = g.hx + dx;
  const s = g.hr / 27;
  switch (kind) {
    case "joyeux":
      return `<path d="M${lx - 5 * s} ${y + 2 * s}q${5 * s} -${8 * s} ${10 * s} 0M${rx - 5 * s} ${y + 2 * s}q${5 * s} -${8 * s} ${10 * s} 0" stroke="${INK}" stroke-width="${3 * s}" fill="none" stroke-linecap="round"/>`;
    case "endormis":
      return `<path d="M${lx - 5 * s} ${y}q${5 * s} ${6 * s} ${10 * s} 0M${rx - 5 * s} ${y}q${5 * s} ${6 * s} ${10 * s} 0" stroke="${INK}" stroke-width="${3 * s}" fill="none" stroke-linecap="round"/>`;
    case "surpris":
      return `<circle cx="${lx}" cy="${y}" r="${7 * s}" fill="#fff"/><circle cx="${rx}" cy="${y}" r="${7 * s}" fill="#fff"/>
        <circle cx="${lx}" cy="${y}" r="${2.6 * s}" fill="${INK}"/><circle cx="${rx}" cy="${y}" r="${2.6 * s}" fill="${INK}"/>`;
    case "malicieux":
      return `<ellipse cx="${lx}" cy="${y}" rx="${5.5 * s}" ry="${6.5 * s}" fill="#fff"/><ellipse cx="${rx}" cy="${y}" rx="${5.5 * s}" ry="${6.5 * s}" fill="#fff"/>
        <circle cx="${lx + 2 * s}" cy="${y + 1.5 * s}" r="${3 * s}" fill="${INK}"/><circle cx="${rx + 2 * s}" cy="${y + 1.5 * s}" r="${3 * s}" fill="${INK}"/>
        <path d="M${lx - 7 * s} ${y - 6 * s}l${13 * s} ${3 * s}M${rx - 6 * s} ${y - 3 * s}l${13 * s} -${3 * s}" stroke="${INK}" stroke-width="${3 * s}" stroke-linecap="round"/>`;
    case "etoiles":
      return [lx, rx].map((cx) => `<path d="${starPath(cx, y, 7.5 * s, 3.3 * s)}" fill="#FFD23F" stroke="${INK}" stroke-width="${1.8 * s}" stroke-linejoin="round"/>`).join("");
    case "cils": {
      const lash = (cx: number, side: number) =>
        [-1, 0, 1].map((k) => `<path d="M${cx + k * 3.2 * s} ${y - 6.5 * s}l${(k + side * 0.6) * 2 * s} -${3.6 * s}" stroke="${INK}" stroke-width="${1.8 * s}" stroke-linecap="round"/>`).join("");
      return `${eyes("ronds", g)}${lash(lx, -1)}${lash(rx, 1)}`;
    }
    default:
      return `<ellipse cx="${lx}" cy="${y}" rx="${5.5 * s}" ry="${7.5 * s}" fill="#fff"/><ellipse cx="${rx}" cy="${y}" rx="${5.5 * s}" ry="${7.5 * s}" fill="#fff"/>
        <circle cx="${lx + 1 * s}" cy="${y + 2 * s}" r="${3.2 * s}" fill="${INK}"/><circle cx="${rx + 1 * s}" cy="${y + 2 * s}" r="${3.2 * s}" fill="${INK}"/>`;
  }
}

/** Étoile à 5 branches centrée en (cx, cy). */
function starPath(cx: number, cy: number, outer: number, inner: number): string {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 ? inner : outer;
    return `${(cx + Math.cos(a) * r).toFixed(2)} ${(cy + Math.sin(a) * r).toFixed(2)}`;
  });
  return `M${pts.join("L")}z`;
}

function mouth(kind: Avatar["mouth"], g: Geometry): string {
  const s = g.hr / 27, x = g.hx, y = g.hy + g.hr * 0.42;
  switch (kind) {
    case "rire":
      return `<path d="M${x - 8 * s} ${y - 2 * s}h${16 * s}q0 ${10 * s} -${8 * s} ${10 * s}t-${8 * s} -${10 * s}z" fill="${INK}"/><path d="M${x - 4 * s} ${y + 5 * s}q${4 * s} -${3 * s} ${8 * s} 0q-${4 * s} ${4 * s} -${8 * s} 0z" fill="#FF7A8A"/>`;
    case "o":
      return `<ellipse cx="${x}" cy="${y + 1 * s}" rx="${3.5 * s}" ry="${4.5 * s}" fill="${INK}"/>`;
    case "langue":
      return `<path d="M${x - 7 * s} ${y - 1 * s}q${7 * s} ${7 * s} ${14 * s} 0" stroke="${INK}" stroke-width="${2.8 * s}" fill="none" stroke-linecap="round"/><path d="M${x + 1 * s} ${y + 2 * s}q${1 * s} ${7 * s} ${5 * s} ${5 * s}q${2 * s} -${2 * s} 0 -${7 * s}z" fill="#FF7A8A" stroke="${INK}" stroke-width="${1.4 * s}"/>`;
    case "neutre":
      return `<path d="M${x - 6 * s} ${y + 1 * s}h${12 * s}" stroke="${INK}" stroke-width="${2.8 * s}" stroke-linecap="round"/>`;
    case "dents":
      return `<path d="M${x - 3.6 * s} ${y + 1.5 * s}h${7.2 * s}v${4.6 * s}h-${7.2 * s}z M${x} ${y + 1.5 * s}v${4.6 * s}" fill="#fff" stroke="${INK}" stroke-width="${1.3 * s}" stroke-linejoin="round"/><path d="M${x - 7 * s} ${y - 1 * s}q${7 * s} ${5 * s} ${14 * s} 0" stroke="${INK}" stroke-width="${2.8 * s}" fill="none" stroke-linecap="round"/>`;
    case "bisou":
      return `<path d="M${x - 1 * s} ${y - 3 * s}q${5 * s} ${1 * s} ${1 * s} ${3.5 * s}q${4 * s} ${1 * s} -${1 * s} ${4 * s}" stroke="${INK}" stroke-width="${2.6 * s}" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x + 9 * s} ${y - 9 * s}c-${1.5 * s} -${2.5 * s} -${5 * s} -${0.5 * s} -${3 * s} ${2 * s}l${3 * s} ${3 * s}l${3 * s} -${3 * s}c${2 * s} -${2.5 * s} -${1.5 * s} -${4.5 * s} -${3 * s} -${2 * s}z" fill="#FF6B8B"/>`;
    default:
      return `<path d="M${x - 7 * s} ${y - 1 * s}q${7 * s} ${7 * s} ${14 * s} 0" stroke="${INK}" stroke-width="${2.8 * s}" fill="none" stroke-linecap="round"/>`;
  }
}

function hat(kind: Avatar["hat"], g: Geometry, accent: string): string {
  const top = g.hy - g.hr, dark = shade(accent, 0.3), x = g.hx, w = g.hr;
  const stroke = `stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"`;
  switch (kind) {
    case "casquette":
      return `<path d="M${x - w * 0.95} ${top + w * 0.55}a${w * 0.95} ${w * 0.75} 0 0 1 ${w * 1.9} 0z" fill="${accent}" ${stroke}/><path d="M${x + w * 0.2} ${top + w * 0.5}h${w * 1.15}q${w * 0.2} ${w * 0.18} -${w * 0.1} ${w * 0.22}h-${w * 1.05}z" fill="${accent}" ${stroke}/>`;
    case "couronne":
      return `<path d="M${x - w * 0.7} ${top + w * 0.3}l-${w * 0.08} -${w * 0.7}l${w * 0.4} ${w * 0.35}l${w * 0.38} -${w * 0.55}l${w * 0.38} ${w * 0.55}l${w * 0.4} -${w * 0.35}l-${w * 0.08} ${w * 0.7}z" fill="${accent}" ${stroke}/>`;
    case "pointu":
      return `<path d="M${x - w * 0.75} ${top + w * 0.35}L${x + w * 0.1} ${top - w * 1.05}L${x + w * 0.75} ${top + w * 0.35}z" fill="${accent}" ${stroke}/><circle cx="${x + w * 0.1}" cy="${top - w * 1.05}" r="${w * 0.17}" fill="#fff" ${stroke}/>`;
    case "bonnet":
      return `<path d="M${x - w * 0.92} ${top + w * 0.55}c0-${w * 0.9} ${w * 1.84}-${w * 0.9} ${w * 1.84} 0z" fill="${accent}" ${stroke}/><rect x="${x - w * 0.98}" y="${top + w * 0.42}" width="${w * 1.96}" height="${w * 0.3}" rx="${w * 0.12}" fill="${shade(accent, 0.12)}" ${stroke}/><circle cx="${x}" cy="${top - w * 0.3}" r="${w * 0.2}" fill="#fff" ${stroke}/>`;
    case "noeud":
      return `<g transform="translate(${x + w * 0.55} ${top + w * 0.2}) rotate(-20)"><path d="M0 0l-${w * 0.45} -${w * 0.28}v${w * 0.56}zM0 0l${w * 0.45} -${w * 0.28}v${w * 0.56}z" fill="${accent}" ${stroke}/><circle r="${w * 0.12}" fill="${dark}"/></g>`;
    case "haut":
      return `<path d="M${x - w * 0.95} ${top + w * 0.32}h${w * 1.9}q${w * 0.1} ${w * 0.16} -${w * 0.12} ${w * 0.18}h-${w * 1.66}q-${w * 0.22} -${w * 0.02} -${w * 0.12} -${w * 0.18}z" fill="${accent}" ${stroke}/><path d="M${x - w * 0.58} ${top + w * 0.33}v-${w * 0.95}q0 -${w * 0.08} ${w * 0.08} -${w * 0.08}h${w * 1}q${w * 0.08} 0 ${w * 0.08} ${w * 0.08}v${w * 0.95}z" fill="${accent}" ${stroke}/><rect x="${x - w * 0.58}" y="${top + w * 0.05}" width="${w * 1.16}" height="${w * 0.2}" fill="${shade(accent, 0.45)}"/>`;
    case "chat":
      return [-1, 1]
        .map((k) => {
          const bx = x + k * w * 0.62;
          return `<path d="M${bx - w * 0.3} ${top + w * 0.4}L${bx + k * w * 0.05} ${top - w * 0.42}L${bx + w * 0.3} ${top + w * 0.4}z" fill="${accent}" ${stroke}/><path d="M${bx - w * 0.14} ${top + w * 0.3}L${bx + k * w * 0.03} ${top - w * 0.15}L${bx + w * 0.14} ${top + w * 0.3}z" fill="#FF9BB0"/>`;
        })
        .join("");
    case "cornes":
      return [-1, 1]
        .map((k) => {
          const bx = x + k * w * 0.5;
          return `<path d="M${bx - w * 0.16} ${top + w * 0.3}Q${bx + k * w * 0.05} ${top - w * 0.15} ${bx + k * w * 0.32} ${top - w * 0.42}Q${bx + k * w * 0.18} ${top} ${bx + w * 0.16} ${top + w * 0.32}z" fill="${accent}" ${stroke}/>`;
        })
        .join("");
    case "helice":
      return `${hat("casquette", g, accent)}<path d="M${x} ${top - w * 0.16}v-${w * 0.28}" stroke="${dark}" stroke-width="3" stroke-linecap="round"/><ellipse cx="${x - w * 0.36}" cy="${top - w * 0.48}" rx="${w * 0.36}" ry="${w * 0.12}" fill="#FFC83D" stroke="${dark}" stroke-width="2"/><ellipse cx="${x + w * 0.36}" cy="${top - w * 0.48}" rx="${w * 0.36}" ry="${w * 0.12}" fill="#F0483E" stroke="${dark}" stroke-width="2"/><circle cx="${x}" cy="${top - w * 0.48}" r="${w * 0.09}" fill="${dark}"/>`;
    case "toque":
      return `<g fill="#fff" stroke="#9AA9BC" stroke-width="2.5" stroke-linejoin="round"><path d="M${x - w * 0.55} ${top + w * 0.05}c-${w * 0.55} -${w * 0.1} -${w * 0.4} -${w * 0.75} ${w * 0.05} -${w * 0.6}c${w * 0.1} -${w * 0.5} ${w * 0.9} -${w * 0.5} ${w} 0c${w * 0.45} -${w * 0.15} ${w * 0.6} ${w * 0.5} ${w * 0.05} ${w * 0.6}z"/></g><rect x="${x - w * 0.6}" y="${top - w * 0.02}" width="${w * 1.2}" height="${w * 0.34}" rx="${w * 0.08}" fill="${accent}" ${stroke}/>`;
    case "sorcier":
      return `<path d="M${x - w * 0.62} ${top + w * 0.25}L${x - w * 0.02} ${top - w * 0.75}L${x + w * 0.42} ${top - w * 1.02}L${x + w * 0.24} ${top - w * 0.62}L${x + w * 0.62} ${top + w * 0.25}z" fill="${accent}" ${stroke}/><path d="M${x - w * 0.6} ${top + w * 0.22}h${w * 1.2}l-${w * 0.1} -${w * 0.24}h-${w}z" fill="#FFC83D"/><ellipse cx="${x}" cy="${top + w * 0.32}" rx="${w * 1.12}" ry="${w * 0.19}" fill="${accent}" ${stroke}/>`;
    case "fleurs":
      return [-0.8, -0.42, 0, 0.42, 0.8]
        .map((k, i) => {
          const fx = x + k * w, fy = top + w * (0.08 + k * k * 0.5);
          const c = ["#F45FAE", accent, "#FFFFFF", accent, "#F45FAE"][i];
          const petals = [0, 1, 2, 3, 4].map((p) => `<circle cx="${fx + Math.cos((p / 5) * 6.283) * w * 0.13}" cy="${fy + Math.sin((p / 5) * 6.283) * w * 0.13}" r="${w * 0.12}"/>`).join("");
          return `<g fill="${c}" stroke="${dark}" stroke-width="1.2">${petals}</g><circle cx="${fx}" cy="${fy}" r="${w * 0.09}" fill="#FFC83D"/>`;
        })
        .join("");
    case "champignon":
      return `<path d="M${x - w * 1.18} ${top + w * 0.38}c0 -${w * 1.5} ${w * 2.36} -${w * 1.5} ${w * 2.36} 0q-${w * 1.18} ${w * 0.3} -${w * 2.36} 0z" fill="${accent}" ${stroke}/><g fill="#fff"><circle cx="${x - w * 0.55}" cy="${top + w * 0.02}" r="${w * 0.19}"/><circle cx="${x + w * 0.12}" cy="${top - w * 0.36}" r="${w * 0.22}"/><circle cx="${x + w * 0.74}" cy="${top + w * 0.12}" r="${w * 0.15}"/></g>`;
    case "aureole":
      return `<ellipse cx="${x}" cy="${top - w * 0.42}" rx="${w * 0.72}" ry="${w * 0.2}" fill="none" stroke="#C98F00" stroke-width="${w * 0.24}"/><ellipse cx="${x}" cy="${top - w * 0.42}" rx="${w * 0.72}" ry="${w * 0.2}" fill="none" stroke="#FFD95A" stroke-width="${w * 0.14}"/>`;
    case "feuille":
      return `<path d="M${x} ${top + 2}c0-${w * 0.3} 0-${w * 0.45} ${w * 0.05}-${w * 0.55}" stroke="#4F8A2B" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M${x + w * 0.05} ${top - w * 0.5}c${w * 0.25}-${w * 0.35} ${w * 0.7}-${w * 0.35} ${w * 0.85}-${w * 0.2}c-${w * 0.2} ${w * 0.35}-${w * 0.6} ${w * 0.4}-${w * 0.85} ${w * 0.2}z" fill="${accent}" ${stroke}/>`;
    default:
      return "";
  }
}

function extra(kind: Avatar["extra"], g: Geometry, accent: string, body: string): string {
  const s = g.hr / 27, dark = shade(accent, 0.3);
  const dx = g.hr * 0.36, y = g.hy - g.hr * 0.06;
  switch (kind) {
    case "lunettes":
      return `<g fill="#ffffff33" stroke="${INK}" stroke-width="${2.6 * s}"><circle cx="${g.hx - dx}" cy="${y}" r="${9 * s}"/><circle cx="${g.hx + dx}" cy="${y}" r="${9 * s}"/><path d="M${g.hx - dx + 9 * s} ${y}h${2 * dx - 18 * s}" fill="none"/></g>`;
    case "echarpe":
      return `<path d="M${g.hx - 22} ${g.neck - 3}q22 9 44 0v8q-22 9-44 0z" fill="${accent}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/><path d="M${g.hx + 8} ${g.neck + 4}l5 16h9l-5-16z" fill="${accent}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case "moustache":
      return `<path d="M${g.hx} ${g.hy + g.hr * 0.3}c-${4 * s} -${5 * s} -${12 * s} -${4 * s} -${13 * s} ${2 * s}c${5 * s} -${1 * s} ${9 * s} ${2 * s} ${13 * s} 0c${4 * s} ${2 * s} ${8 * s} -${1 * s} ${13 * s} 0c-${1 * s} -${6 * s} -${9 * s} -${7 * s} -${13 * s} -${2 * s}z" fill="${shade(body, 0.55)}"/>`;
    case "cape":
      return `<path d="M${g.hx - g.bw * 0.7} ${g.neck - 2}Q${g.hx - g.bw * 1.5} ${g.by + 8} ${g.hx - g.bw * 1.45} ${108}H${g.hx + g.bw * 1.45}Q${g.hx + g.bw * 1.5} ${g.by + 8} ${g.hx + g.bw * 0.7} ${g.neck - 2}z" fill="${accent}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/>`;
    case "medaille":
      return `<path d="M${g.hx - 12} ${g.neck - 3}L${g.hx} ${g.neck + 13}L${g.hx + 12} ${g.neck - 3}" fill="none" stroke="${accent}" stroke-width="5" stroke-linejoin="round"/><circle cx="${g.hx}" cy="${g.neck + 18}" r="8.500" fill="#FFC83D" stroke="#B97F00" stroke-width="2.2"/><path d="${starPath(g.hx, g.neck + 18, 5, 2.2)}" fill="#fff"/>`;
    case "ailes":
      return [-1, 1]
        .map((k) => {
          const ax = g.hx + k * g.bw * 0.7, ay = g.by - g.bw * 0.2;
          return `<path d="M${ax} ${ay}C${ax + k * 8} ${ay - 26} ${ax + k * 26} ${ay - 24} ${ax + k * 27} ${ay - 13}C${ax + k * 29} ${ay - 4} ${ax + k * 23} ${ay - 1} ${ax + k * 23} ${ay + 2}C${ax + k * 24} ${ay + 8} ${ax + k * 17} ${ay + 9} ${ax + k * 16} ${ay + 11}C${ax + k * 14} ${ay + 17} ${ax + k * 4} ${ay + 15} ${ax} ${ay + 10}z" fill="#fff" stroke="#9AA9BC" stroke-width="2.4" stroke-linejoin="round"/>`;
        })
        .join("");
    case "papillon":
      return `<g transform="translate(${g.hx} ${g.neck + 2})"><path d="M0 0l-11-7v14zM0 0l11-7v14z" fill="${accent}" stroke="${dark}" stroke-width="2.2" stroke-linejoin="round"/><circle r="3" fill="${dark}"/></g>`;
    default:
      return "";
  }
}

let clipSeq = 0;

/** Motif du corps, découpé à sa forme. */
function pattern(kind: Avatar["pattern"], g: Geometry, body: string, accent: string): string {
  if (!kind || kind === "aucun") return "";
  const id = `pc${++clipSeq}`;
  let inner = "";
  if (kind === "ventre") inner = `<ellipse cx="${g.hx}" cy="${g.by + 4}" rx="${g.bw * 0.62}" ry="${g.bw * 0.72}" fill="${lighten(body, 0.5)}"/>`;
  else if (kind === "taches")
    inner = [[-0.55, -0.35, 0.3], [0.45, -0.1, 0.26], [-0.2, 0.45, 0.22], [0.75, 0.6, 0.18], [-0.85, 0.5, 0.16]]
      .map(([dx, dy, r]) => `<circle cx="${g.hx + dx! * g.bw}" cy="${g.by + dy! * g.bw}" r="${r! * g.bw}" fill="${accent}"/>`)
      .join("");
  else inner = [-0.75, -0.05, 0.65].map((dy) => `<rect x="${g.hx - 40}" y="${g.by + dy * g.bw - 3.5}" width="80" height="7" fill="${accent}"/>`).join("");
  return `<clipPath id="${id}">${g.body}</clipPath><g clip-path="url(#${id})">${inner}</g>`;
}

export interface AvatarOptions {
  size?: number;
  /** Ajoute une antenne : signale un bot. */
  bot?: boolean;
  /** Yeux fermés (joueur absent ou éliminé). */
  sleepy?: boolean;
}

/** Dessine un avatar en SVG. */
export function avatarSvg(raw: Avatar | undefined, opts: AvatarOptions = {}): SVGSVGElement {
  const a = raw ?? DEFAULT_AVATAR;
  const size = opts.size ?? 96;
  const body = avatarHex(a.body);
  const accent = avatarHex(a.accent, "#F7C21B");
  const dark = shade(body, 0.3);
  const g = geometry(a.shape);
  const antenna = opts.bot
    ? `<line x1="${g.hx - g.hr * 0.5}" y1="${g.hy - g.hr * 0.8}" x2="${g.hx - g.hr * 0.75}" y2="${g.hy - g.hr * 1.3}" stroke="${dark}" stroke-width="3" stroke-linecap="round"/><circle cx="${g.hx - g.hr * 0.75}" cy="${g.hy - g.hr * 1.3}" r="4" fill="#FFC83D" stroke="${dark}" stroke-width="2"/>`
    : "";
  return svg(`
    <svg class="pawn" viewBox="0 -14 100 128" width="${size}" height="${Math.round(size * 1.28)}" aria-hidden="true">
      <ellipse cx="50" cy="108" rx="30" ry="6" fill="${INK}" opacity=".16"/>
      ${antenna}
      ${a.extra === "cape" || a.extra === "ailes" ? extra(a.extra, g, accent, body) : ""}
      <g fill="${body}" stroke="${dark}" stroke-width="3" stroke-linejoin="round">${g.body}</g>
      ${pattern(a.pattern, g, body, accent)}
      <g fill="none" stroke="${dark}" stroke-width="3" stroke-linejoin="round">${a.pattern && a.pattern !== "aucun" ? g.body : ""}</g>
      <g fill="${body}" stroke="${dark}" stroke-width="3" stroke-linejoin="round">${g.head}</g>
      <ellipse cx="${g.hx - g.hr * 0.38}" cy="${g.hy - g.hr * 0.55}" rx="${g.hr * 0.32}" ry="${g.hr * 0.18}" fill="#fff" opacity=".35" transform="rotate(-20 ${g.hx - g.hr * 0.38} ${g.hy - g.hr * 0.55})"/>
      ${extra(a.extra === "echarpe" || a.extra === "papillon" || a.extra === "medaille" ? a.extra : "aucun", g, accent, body)}
      ${eyes(opts.sleepy ? "endormis" : a.eyes, g)}
      <ellipse cx="${g.hx - g.hr * 0.6}" cy="${g.hy + g.hr * 0.3}" rx="${g.hr * 0.18}" ry="${g.hr * 0.11}" fill="#FF8FA3" opacity=".55"/>
      <ellipse cx="${g.hx + g.hr * 0.6}" cy="${g.hy + g.hr * 0.3}" rx="${g.hr * 0.18}" ry="${g.hr * 0.11}" fill="#FF8FA3" opacity=".55"/>
      ${a.extra === "moustache" ? "" : mouth(a.mouth, g)}
      ${a.extra === "lunettes" || a.extra === "moustache" ? extra(a.extra, g, accent, body) : ""}
      ${hat(a.hat, g, accent)}
    </svg>`);
}

/** Avatar d'un joueur du salon. */
export function playerAvatar(p: Pick<PublicPlayer, "avatar" | "isBot">, opts: Omit<AvatarOptions, "bot"> = {}): SVGSVGElement {
  return avatarSvg(p.avatar, { ...opts, bot: p.isBot });
}

/** Couleur de place d'un joueur (socle, contour, barres). */
export function seatHex(color: number): string {
  return PLAYER_COLORS[color]?.hex ?? "#999999";
}

/** Compatibilité : petit pion « par défaut » d'une couleur de place (décors de l'accueil). */
export function pawn(color: number, opts: AvatarOptions = {}): SVGSVGElement {
  const body = [0, 7, 2, 4, 8, 1, 9, 5][color] ?? 0;
  return avatarSvg({ ...DEFAULT_AVATAR, body, accent: (body + 4) % 13 }, opts);
}
