import { shuffle, type Rng } from "./rng";
import type { GameState, Policy, Power, Role, Team } from "./types";
import { RuleError } from "./types";

export const MIN_PLAYERS = 5;
export const MAX_PLAYERS = 10;
export const LIBERAL_CARDS = 6;
export const FASCIST_CARDS = 11;
export const LIBERAL_WIN = 5;
export const FASCIST_WIN = 6;
export const HITLER_RULE_AT = 3;
export const VETO_AT = 5;

interface RoleCounts {
  liberal: number;
  fascist: number; // not counting Hitler
  hitlerKnowsFascists: boolean;
}

export const ROLE_TABLE: Record<number, RoleCounts> = {
  5: { liberal: 3, fascist: 1, hitlerKnowsFascists: true },
  6: { liberal: 4, fascist: 1, hitlerKnowsFascists: true },
  7: { liberal: 4, fascist: 2, hitlerKnowsFascists: false },
  8: { liberal: 5, fascist: 2, hitlerKnowsFascists: false },
  9: { liberal: 5, fascist: 3, hitlerKnowsFascists: false },
  10: { liberal: 6, fascist: 3, hitlerKnowsFascists: false },
};

const SMALL: (Power | null)[] = [null, null, "peek", "execute", "execute", null];
const MEDIUM: (Power | null)[] = [null, "investigate", "special_election", "execute", "execute", null];
const LARGE: (Power | null)[] = ["investigate", "investigate", "special_election", "execute", "execute", null];

/** Power granted by each of the 6 Fascist slots, for a player count. */
export function powerBoard(playerCount: number): (Power | null)[] {
  if (playerCount <= 6) return SMALL;
  if (playerCount <= 8) return MEDIUM;
  return LARGE;
}

/** Power for the nth Fascist policy (1-based), or null. */
export function powerFor(playerCount: number, fascistEnacted: number): Power | null {
  return powerBoard(playerCount)[fascistEnacted - 1] ?? null;
}

export function teamOf(role: Role): Team {
  return role === "liberal" ? "liberal" : "fascist";
}

export function newDeck(rng: Rng): Policy[] {
  const cards: Policy[] = [
    ...Array<Policy>(LIBERAL_CARDS).fill("liberal"),
    ...Array<Policy>(FASCIST_CARDS).fill("fascist"),
  ];
  return shuffle(cards, rng);
}

export function dealRoles(playerIds: readonly string[], rng: Rng): Record<string, Role> {
  const counts = ROLE_TABLE[playerIds.length];
  if (!counts) throw new RuleError("A game needs 5 to 10 players.");
  const roles: Role[] = shuffle(
    [
      ...Array<Role>(counts.liberal).fill("liberal"),
      ...Array<Role>(counts.fascist).fill("fascist"),
      "hitler",
    ],
    rng,
  );
  return Object.fromEntries(playerIds.map((id, i) => [id, roles[i]]));
}

export interface NewGamePlayer {
  id: string;
  name: string;
}

/** Deals roles, shuffles seats and the deck, and opens the role reveal. */
export function createGame(players: readonly NewGamePlayer[], hostId: string, rng: Rng): GameState {
  if (players.length < MIN_PLAYERS || players.length > MAX_PLAYERS) {
    throw new RuleError("A game needs 5 to 10 players.");
  }
  const ids = players.map((p) => p.id);
  if (new Set(ids).size !== ids.length) throw new RuleError("Duplicate player.");
  if (!ids.includes(hostId)) throw new RuleError("The host must be a player.");
  const seats = shuffle(ids, rng);
  const all = <T>(value: T) => Object.fromEntries(seats.map((id) => [id, value]));
  return {
    phase: "role_reveal",
    hostId,
    seats,
    names: Object.fromEntries(players.map((p) => [p.id, p.name])),
    roles: dealRoles(seats, rng),
    alive: all(true),
    ready: all(false),
    drawPile: newDeck(rng),
    discardPile: [],
    liberalEnacted: 0,
    fascistEnacted: 0,
    electionTracker: 0,
    vetoUnlocked: false,
    presidentId: null,
    chancellorId: null,
    lastElected: null,
    returnSeatAfterSpecial: null,
    votes: {},
    presidentHand: [],
    chancellorHand: [],
    vetoRefused: false,
    powerResolved: false,
    investigated: [],
    privateNotes: Object.fromEntries(seats.map((id) => [id, []])),
    confirmedNotHitler: [],
    log: [],
    result: null,
  };
}
