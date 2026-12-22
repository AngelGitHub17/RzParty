import type { MiniGameDefinition } from "../contract.ts";

export const definition: MiniGameDefinition = {
  id: "mouton",
  name: "Drôle de mouton",
  category: "reflexes",
  formats: ["chacun", "1v1"],
  players: { min: 2, max: 8 },
  durationSec: 130,
  records: [],
  rules: "Dans le troupeau, un seul mouton n'est pas comme les autres : trouve-le vite ! Le premier marque 3 points, le deuxième 2, les autres 1. Une erreur te bloque un instant. 7 troupeaux, de plus en plus grands.",
};
