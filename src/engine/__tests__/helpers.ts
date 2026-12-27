import { createGame } from "../setup";
import { seededRng } from "../rng";
import type { GameState, Policy } from "../types";

export function makePlayers(n: number) {
  return Array.from({ length: n }, (_, i) => ({ id: `p${i + 1}`, name: `Player ${i + 1}` }));
}

export function newGame(n: number, seed = 1): GameState {
  return createGame(makePlayers(n), "p1", seededRng(seed));
}

/** Counts every policy card wherever it is. Must always be 6 Liberal and 11 Fascist. */
export function cardTotals(s: GameState) {
  const cards: Policy[] = [...s.drawPile, ...s.discardPile, ...s.presidentHand, ...s.chancellorHand];
  return {
    liberal: cards.filter((c) => c === "liberal").length + s.liberalEnacted,
    fascist: cards.filter((c) => c === "fascist").length + s.fascistEnacted,
  };
}
