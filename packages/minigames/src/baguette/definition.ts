import type { MiniGameDefinition } from "../contract.ts";

export const definition: MiniGameDefinition = {
  id: "baguette",
  name: "Coupe juste",
  category: "logique",
  formats: ["chacun", "1v1"],
  players: { min: 2, max: 8 },
  durationSec: 90,
  records: [{ key: "precision", label: "Meilleure précision à Coupe juste", better: "higher", unit: "%" }],
  rules: "On te demande une part : la moitié, un tiers, 40 %… Fais glisser le couteau et coupe la baguette au bon endroit, à l'œil, sans règle ! La part se compte depuis la gauche. Plus tu es précis, plus tu marques. 5 baguettes.",
};
