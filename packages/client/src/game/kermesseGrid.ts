/** Place d'une case de la Grande Kermesse sur la grille 8 × 8 : départ en bas à gauche, sens des aiguilles d'une montre. */
export function kermesseGrid(i: number): { col: number; row: number } {
  if (i <= 7) return { col: 0, row: 7 - i };
  if (i <= 14) return { col: i - 7, row: 0 };
  if (i <= 21) return { col: 7, row: i - 14 };
  return { col: 28 - i, row: 7 };
}
