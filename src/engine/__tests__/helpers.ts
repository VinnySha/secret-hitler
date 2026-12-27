import { expect } from "vitest";
import { applyAction, livingPlayers } from "../apply";
import { createGame } from "../setup";
import { seededRng, type Rng } from "../rng";
import type { Action, GameState, Policy } from "../types";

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

export const rng: Rng = seededRng(99);

export function act(s: GameState, playerId: string, action: Action): GameState {
  const next = applyAction(s, playerId, action, rng);
  expect(cardTotals(next)).toEqual({ liberal: 6, fascist: 11 });
  return next;
}

/** A game that has passed role reveal and the first-President pick. */
export function started(n: number, seed = 1): GameState {
  let s = newGame(n, seed);
  for (const id of s.seats) s = act(s, id, { type: "ready" });
  return act(s, s.hostId, { type: "continue" });
}

/** Everyone alive votes. `no` lists the players voting no. */
export function voteAll(s: GameState, no: string[] = []): GameState {
  for (const id of livingPlayers(s)) s = act(s, id, { type: "vote", yes: !no.includes(id) });
  return s;
}

export function voteFail(s: GameState): GameState {
  return voteAll(s, livingPlayers(s));
}

/** Moves the given cards to the top of the draw pile, taking them from the rest of the pile. */
export function stackDeck(s: GameState, top: Policy[]): GameState {
  const rest = [...s.drawPile];
  for (const card of top) {
    const i = rest.indexOf(card);
    if (i < 0) throw new Error(`No ${card} card left in the draw pile`);
    rest.splice(i, 1);
  }
  return { ...s, drawPile: [...top, ...rest] };
}

/** Nominate, pass the vote, and play the session so that `policy` is enacted. Deck top must allow it. */
export function passPolicy(s: GameState, chancellorId: string, policy: Policy): GameState {
  s = act(s, s.presidentId!, { type: "nominate", playerId: chancellorId });
  s = voteAll(s);
  if (s.phase !== "president_discard") return s;
  const hand = s.presidentHand;
  const keep = hand.indexOf(policy);
  if (keep < 0) throw new Error(`President has no ${policy} card`);
  s = act(s, s.presidentId!, { type: "discard", index: keep === 0 ? 1 : 0 });
  return act(s, chancellorId, { type: "enact", index: s.chancellorHand.indexOf(policy) });
}

export function seatAfter(s: GameState, id: string, steps = 1): string {
  return s.seats[(s.seats.indexOf(id) + steps) % s.seats.length];
}
