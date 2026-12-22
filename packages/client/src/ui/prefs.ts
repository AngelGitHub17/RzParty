/**
 * Réglages de confort, propres à chaque appareil : sons, vibrations, taille du texte, animations.
 * Gardés dans le navigateur ; sans stockage (navigation privée), ils durent le temps de la visite.
 */
export interface Prefs {
  sound: boolean;
  /** 0 à 1. */
  volume: number;
  vibration: boolean;
  bigText: boolean;
  calm: boolean;
}

const KEY = "rz.prefs";
const DEFAULTS: Prefs = { sound: true, volume: 0.6, vibration: true, bigText: false, calm: false };

function load(): Prefs {
  try {
    const raw = JSON.parse(window.localStorage.getItem(KEY) ?? "{}") as Partial<Prefs>;
    const next = { ...DEFAULTS };
    for (const k of ["sound", "vibration", "bigText", "calm"] as const) if (typeof raw[k] === "boolean") next[k] = raw[k];
    if (typeof raw.volume === "number" && raw.volume >= 0 && raw.volume <= 1) next.volume = raw.volume;
    return next;
  } catch {
    return { ...DEFAULTS };
  }
}

export const prefs: Prefs = load();

function apply(): void {
  document.documentElement.classList.toggle("big-text", prefs.bigText);
  document.documentElement.classList.toggle("calm", prefs.calm);
}
apply();

export function setPrefs(patch: Partial<Prefs>): void {
  Object.assign(prefs, patch);
  try {
    window.localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    /* pas de stockage : on garde le réglage pour cette visite */
  }
  apply();
}

/** Vibration courte (téléphones Android ; sans effet ailleurs). */
export function buzzPhone(pattern: number | number[]): void {
  if (!prefs.vibration) return;
  try {
    navigator.vibrate?.(pattern);
  } catch {
    /* non géré */
  }
}
