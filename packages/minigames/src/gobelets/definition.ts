import type { MiniGameDefinition } from "../contract.ts";

export const definition: MiniGameDefinition = {
  id: "gobelets",
  name: "Gobelets mélangés",
  category: "memoire",
  formats: ["chacun", "1v1"],
  players: { min: 2, max: 8 },
  durationSec: 85,
  records: [],
  rules: "Une balle se cache sous un gobelet, puis les gobelets se mélangent de plus en plus vite : ne la quitte pas des yeux ! Bon gobelet : 2 points, et 1 de plus pour le premier. Tu n'as droit qu'à un essai par manche. 4 manches.",
};
