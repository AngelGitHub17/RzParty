import type { GameModeId } from "@rzparty/shared";

/** Capture d'écran de chaque mode (dans public/site) : page de présentation et galerie du salon. */
export const MODE_ART: Record<GameModeId, string> = {
  plateau: "/site/plateau.webp",
  kermesse: "/site/kermesse.webp",
  dessin: "/site/dessin.webp",
  baratin: "/site/baratin.webp",
  roue: "/site/roue.webp",
  quiz: "/site/quiz.webp",
  mots: "/site/mots.webp",
  survie: "/site/tremplin.webp",
  ile: "/site/ile.webp",
  voyage: "/site/voyage.webp",
  loto: "/site/loto.webp",
  trios: "/site/trios.webp",
  bateau: "/site/bateau.webp",
  paires: "/site/paires.webp",
  amitie: "/site/amitie.webp",
  tictac: "/site/tictac.webp",
  cris: "/site/cris.webp",
  cache: "/site/cache.webp",
  intrus: "/site/intrus.webp",
  libre: "/site/libre.webp",
  bataille: "/site/bataille.webp",
  solo: "/site/solo.webp",
  defis: "/site/defis.webp",
};
