import { describe, expect, it } from "vitest";
import { eligibleChancellors } from "../apply";
import type { GameState, Policy } from "../types";
import { act, passPolicy, seatAfter, stackDeck, started, voteAll, voteFail } from "./helpers";

describe("start of game", () => {
  it("picks a first President once everyone is ready, and the host continues", () => {
    let s = started(6);
    expect(s.phase).toBe("nomination");
    expect(s.seats).toContain(s.presidentId);
    s = started(6, 5);
    expect(s.log[0]).toEqual({ type: "first_president", presidentId: s.presidentId });
  });
});

describe("presidency", () => {
  it("moves one seat clockwise after a failed vote", () => {
    let s = started(6);
    const first = s.presidentId!;
    s = act(s, first, { type: "nominate", playerId: seatAfter(s, first, 2) });
    s = voteFail(s);
    expect(s.phase).toBe("nomination");
    expect(s.presidentId).toBe(seatAfter(s, first));
    expect(s.chancellorId).toBeNull();
  });

  it("moves one seat clockwise after a policy", () => {
    let s = stackDeck(started(6), ["liberal", "fascist", "fascist"]);
    const first = s.presidentId!;
    s = passPolicy(s, seatAfter(s, first, 3), "liberal");
    expect(s.presidentId).toBe(seatAfter(s, first));
  });

  it("skips dead players", () => {
    let s = started(6);
    const first = s.presidentId!;
    s = { ...s, alive: { ...s.alive, [seatAfter(s, first)]: false } };
    s = act(s, first, { type: "nominate", playerId: seatAfter(s, first, 3) });
    s = voteFail(s);
    expect(s.presidentId).toBe(seatAfter(s, first, 2));
  });
});

describe("nomination and eligibility", () => {
  it("only the President nominates, never themself or a dead player", () => {
    let s = started(6);
    const pres = s.presidentId!;
    const other = seatAfter(s, pres);
    expect(() => act(s, other, { type: "nominate", playerId: pres })).toThrow();
    expect(() => act(s, pres, { type: "nominate", playerId: pres })).toThrow();
    s = { ...s, alive: { ...s.alive, [other]: false } };
    expect(() => act(s, pres, { type: "nominate", playerId: other })).toThrow();
    expect(() => act(s, pres, { type: "nominate", playerId: "nobody" })).toThrow();
  });

  it("blocks the last elected President and Chancellor with more than 5 alive", () => {
    let s = stackDeck(started(6), ["liberal", "fascist", "fascist"]);
    const p1 = s.presidentId!;
    const c1 = seatAfter(s, p1, 3);
    s = passPolicy(s, c1, "liberal");
    const eligible = eligibleChancellors(s);
    expect(eligible).not.toContain(p1);
    expect(eligible).not.toContain(c1);
    expect(eligible).not.toContain(s.presidentId);
    expect(eligible).toHaveLength(3);
    expect(() => act(s, s.presidentId!, { type: "nominate", playerId: c1 })).toThrow();
  });

  it("blocks only the last elected Chancellor with 5 or fewer alive", () => {
    let s = stackDeck(started(5), ["liberal", "fascist", "fascist"]);
    const p1 = s.presidentId!;
    const c1 = seatAfter(s, p1, 3);
    s = passPolicy(s, c1, "liberal");
    const eligible = eligibleChancellors(s);
    expect(eligible).toContain(p1);
    expect(eligible).not.toContain(c1);
  });

  it("uses the last elected government, not the last nominated one", () => {
    let s = started(6);
    const p1 = s.presidentId!;
    const nominee = seatAfter(s, p1, 2);
    s = act(s, p1, { type: "nominate", playerId: nominee });
    s = voteFail(s);
    expect(s.lastElected).toBeNull();
    expect(eligibleChancellors(s)).toContain(p1);
    expect(eligibleChancellors(s)).toContain(nominee);
  });

  it("limits do not stop anyone being President", () => {
    let s = stackDeck(started(6), ["liberal", "fascist", "fascist"]);
    const p1 = s.presidentId!;
    s = passPolicy(s, seatAfter(s, p1), "liberal");
    expect(s.presidentId).toBe(seatAfter(s, p1)); // last Chancellor is now President
  });
});

describe("voting", () => {
  const nominated = (n = 6): GameState => {
    const s = started(n);
    return act(s, s.presidentId!, { type: "nominate", playerId: seatAfter(s, s.presidentId!, 2) });
  };

  it("needs strictly more than half: 4 of 6 passes, 3 of 6 fails", () => {
    const s = nominated();
    expect(voteAll(s, s.seats.slice(0, 2)).phase).toBe("president_discard");
    const tied = voteAll(s, s.seats.slice(0, 3));
    expect(tied.phase).toBe("nomination");
    expect(tied.electionTracker).toBe(1);
  });

  it("3 of 5 passes, 2 of 5 fails", () => {
    const s = nominated(5);
    expect(voteAll(s, s.seats.slice(0, 2)).phase).toBe("president_discard");
    expect(voteAll(s, s.seats.slice(0, 3)).phase).toBe("nomination");
  });

  it("counts only living players", () => {
    let s = started(6);
    const pres = s.presidentId!;
    const dead = seatAfter(s, pres, 5);
    s = { ...s, alive: { ...s.alive, [dead]: false } };
    s = act(s, pres, { type: "nominate", playerId: seatAfter(s, pres, 2) });
    expect(() => act(s, dead, { type: "vote", yes: true })).toThrow();
    const living = s.seats.filter((id) => s.alive[id]);
    expect(voteAll(s, living.slice(0, 2)).phase).toBe("president_discard"); // 3 of 5
  });

  it("reveals votes only when all are in, and rejects a second vote", () => {
    let s = nominated();
    const [a, ...rest] = s.seats;
    s = act(s, a, { type: "vote", yes: false });
    expect(() => act(s, a, { type: "vote", yes: true })).toThrow();
    expect(s.log.some((e) => e.type === "vote_result")).toBe(false);
    for (const id of rest) s = act(s, id, { type: "vote", yes: true });
    const result = s.log.find((e) => e.type === "vote_result");
    expect(result).toMatchObject({ passed: true, votes: { [a]: false, [rest[0]]: true } });
    expect(s.votes).toEqual({});
  });

  it("rejects moves from the wrong phase", () => {
    const s = nominated();
    expect(() => act(s, s.presidentId!, { type: "discard", index: 0 })).toThrow();
    expect(() => act(s, s.presidentId!, { type: "nominate", playerId: s.seats[0] })).toThrow();
    expect(() => act(s, "stranger", { type: "vote", yes: true })).toThrow();
  });
});

describe("election tracker", () => {
  const failOnce = (s: GameState) => {
    const target = eligibleChancellors(s)[0];
    return voteFail(act(s, s.presidentId!, { type: "nominate", playerId: target }));
  };

  it("counts failures across different Presidents", () => {
    let s = started(6);
    s = failOnce(s);
    s = failOnce(s);
    expect(s.electionTracker).toBe(2);
  });

  it("at 3 enacts the top card, clears term limits and resets", () => {
    let s = stackDeck(started(6), ["liberal", "fascist", "fascist"]);
    const p1 = s.presidentId!;
    const c1 = seatAfter(s, p1, 3);
    s = passPolicy(s, c1, "liberal");
    expect(s.lastElected).not.toBeNull();
    s = stackDeck(s, ["fascist"]);
    const drawBefore = s.drawPile.length;
    s = failOnce(failOnce(failOnce(s)));
    expect(s.fascistEnacted).toBe(1);
    expect(s.electionTracker).toBe(0);
    expect(s.lastElected).toBeNull();
    expect(s.drawPile.length).toBe(drawBefore - 1);
    expect(s.phase).toBe("nomination");
    expect(eligibleChancellors(s)).toHaveLength(5);
    expect(s.log).toContainEqual({ type: "policy_enacted", policy: "fascist", forced: true });
  });

  it("a forced policy skips the power", () => {
    // third Fascist policy at 6 players would normally grant a peek
    let s = withBoard(started(6), 0, 2, 15);
    s = stackDeck(s, ["fascist"]);
    s = failOnce(failOnce(failOnce(s)));
    expect(s.fascistEnacted).toBe(3);
    expect(s.phase).toBe("nomination");
  });

  it("resets to 0 when a government enacts a policy", () => {
    let s = failOnce(started(6));
    expect(s.electionTracker).toBe(1);
    s = stackDeck(s, ["liberal", "liberal", "fascist"]);
    s = passPolicy(s, eligibleChancellors(s)[0], "liberal");
    expect(s.electionTracker).toBe(0);
  });
});

/** Sets the board and splits the remaining cards between a draw pile of `drawSize` and the discards. */
function withBoard(s: GameState, liberal: number, fascist: number, drawSize: number): GameState {
  const cards: Policy[] = [
    ...Array<Policy>(6 - liberal).fill("liberal"),
    ...Array<Policy>(11 - fascist).fill("fascist"),
  ];
  return {
    ...s,
    liberalEnacted: liberal,
    fascistEnacted: fascist,
    drawPile: cards.slice(0, drawSize),
    discardPile: cards.slice(drawSize),
  };
}

describe("legislative session", () => {
  it("President draws 3 and discards 1, Chancellor discards 1 and enacts 1", () => {
    let s = stackDeck(started(6), ["fascist", "liberal", "fascist"]);
    const pres = s.presidentId!;
    const chan = seatAfter(s, pres, 2);
    s = voteAll(act(s, pres, { type: "nominate", playerId: chan }));
    expect(s.presidentHand).toEqual(["fascist", "liberal", "fascist"]);
    expect(s.drawPile).toHaveLength(14);
    expect(() => act(s, chan, { type: "discard", index: 0 })).toThrow();
    expect(() => act(s, pres, { type: "discard", index: 3 })).toThrow();
    s = act(s, pres, { type: "discard", index: 0 });
    expect(s.chancellorHand).toEqual(["liberal", "fascist"]);
    expect(s.discardPile).toEqual(["fascist"]);
    expect(() => act(s, pres, { type: "enact", index: 0 })).toThrow();
    expect(() => act(s, chan, { type: "requestVeto" })).toThrow();
    s = act(s, chan, { type: "enact", index: 0 });
    expect(s.liberalEnacted).toBe(1);
    expect(s.discardPile).toEqual(["fascist", "fascist"]);
    expect(s.lastElected).toEqual({ presidentId: pres, chancellorId: chan });
    expect(s.phase).toBe("nomination");
  });

  it("reshuffles when fewer than 3 cards remain after a policy", () => {
    let s = started(6);
    s = {
      ...s,
      drawPile: ["liberal", "fascist", "fascist", "liberal", "fascist"],
      discardPile: [...Array<Policy>(4).fill("liberal"), ...Array<Policy>(8).fill("fascist")],
    };
    expect(s.drawPile).toHaveLength(5);
    s = passPolicy(s, eligibleChancellors(s)[0], "liberal");
    // 2 left in the pile, 14 in discards (12 old, 2 new): all 16 go back into the draw pile
    expect(s.drawPile).toHaveLength(16);
    expect(s.discardPile).toHaveLength(0);
    expect(s.log).toContainEqual({ type: "reshuffled" });
  });

  it("does not reshuffle while 3 or more cards remain", () => {
    let s = stackDeck(started(6), ["liberal", "fascist", "fascist"]);
    s = passPolicy(s, eligibleChancellors(s)[0], "liberal");
    expect(s.drawPile).toHaveLength(14);
    expect(s.discardPile).toHaveLength(2);
  });
});
