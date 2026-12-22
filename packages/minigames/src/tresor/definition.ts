import type { MiniGameDefinition } from "../contract.ts";

export const definition: MiniGameDefinition = {
  id: "tresor",
  name: "Partage du trésor",
  category: "logique",
  formats: ["chacun", "1v1"],
  players: { min: 2, max: 8 },
  durationSec: 90,
  records: [],
  rules: "Cinq coffres, leur contenu est écrit dessus. Chacun en choisit un en secret… mais ceux qui choisissent le même se le partagent ! Vas-tu viser le gros coffre, ou le petit que personne ne veut ? 5 manches, le plus de pièces gagne.",
};
