import { describe, expect, it } from "vitest";
import { cryptoRng, seededRng, shuffle } from "../rng";
import { createGame, dealRoles, newDeck, powerBoard, ROLE_TABLE } from "../setup";
import { cardTotals, makePlayers, newGame } from "./helpers";

describe("roles", () => {
  const expected: Record<number, [number, number]> = {
    5: [3, 1], 6: [4, 1], 7: [4, 2], 8: [5, 2], 9: [5, 3], 10: [6, 3],
  };
  for (const n of [5, 6, 7, 8, 9, 10]) {
    it(`deals the right roles at ${n} players`, () => {
      for (let seed = 0; seed < 50; seed++) {
        const ids = makePlayers(n).map((p) => p.id);
        const roles = Object.values(dealRoles(ids, seededRng(seed)));
        expect(roles).toHaveLength(n);
        expect(roles.filter((r) => r === "liberal")).toHaveLength(expected[n][0]);
        expect(roles.filter((r) => r === "fascist")).toHaveLength(expected[n][1]);
        expect(roles.filter((r) => r === "hitler")).toHaveLength(1);
      }
    });
  }

  it("Hitler knows the Fascists only at 5 or 6", () => {
    expect([5, 6, 7, 8, 9, 10].map((n) => ROLE_TABLE[n].hitlerKnowsFascists)).toEqual([
      true, true, false, false, false, false,
    ]);
  });

  it("rejects player counts outside 5 to 10", () => {
    expect(() => newGame(4)).toThrow();
    expect(() => newGame(11)).toThrow();
  });

  it("deals different roles for different seeds, and the same for the same seed", () => {
    const hitlers = new Set<string>();
    for (let seed = 0; seed < 40; seed++) {
      const g = newGame(6, seed);
      hitlers.add(Object.keys(g.roles).find((id) => g.roles[id] === "hitler")!);
    }
    expect(hitlers.size).toBeGreaterThan(3);
    expect(newGame(6, 7)).toEqual(newGame(6, 7));
  });
});

describe("deck", () => {
  it("has 6 Liberal and 11 Fascist cards", () => {
    const deck = newDeck(seededRng(3));
    expect(deck).toHaveLength(17);
    expect(deck.filter((c) => c === "liberal")).toHaveLength(6);
    expect(deck.filter((c) => c === "fascist")).toHaveLength(11);
  });
});

describe("power board", () => {
  it("matches the table for each player count", () => {
    expect(powerBoard(5)).toEqual([null, null, "peek", "execute", "execute", null]);
    expect(powerBoard(6)).toEqual(powerBoard(5));
    expect(powerBoard(7)).toEqual([null, "investigate", "special_election", "execute", "execute", null]);
    expect(powerBoard(8)).toEqual(powerBoard(7));
    expect(powerBoard(9)).toEqual(["investigate", "investigate", "special_election", "execute", "execute", null]);
    expect(powerBoard(10)).toEqual(powerBoard(9));
  });
});

describe("new game", () => {
  it("starts in role reveal with everyone alive and a full deck", () => {
    const g = newGame(6);
    expect(g.phase).toBe("role_reveal");
    expect([...g.seats].sort()).toEqual(["p1", "p2", "p3", "p4", "p5", "p6"]);
    expect(Object.values(g.alive).every(Boolean)).toBe(true);
    expect(Object.values(g.ready).some(Boolean)).toBe(false);
    expect(cardTotals(g)).toEqual({ liberal: 6, fascist: 11 });
    expect(g.presidentId).toBeNull();
  });

  it("requires the host to be a player", () => {
    expect(() => createGame(makePlayers(6), "nobody", seededRng(1))).toThrow();
  });
});

describe("rng", () => {
  it("shuffle keeps every item", () => {
    const items = Array.from({ length: 20 }, (_, i) => i);
    expect([...shuffle(items, seededRng(9))].sort((a, b) => a - b)).toEqual(items);
  });

  it("crypto source stays in range", () => {
    for (let i = 0; i < 500; i++) {
      const v = cryptoRng.int(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
  });
});
