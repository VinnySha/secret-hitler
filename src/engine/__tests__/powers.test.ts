import { describe, expect, it } from "vitest";
import { eligibleChancellors } from "../apply";
import type { GameState } from "../types";
import {
  act, failRound, hitlerOf, makeHitler, makeLiberal, round, safeChancellor, seatAfter, stackDeck,
  started, voteAll, withBoard,
} from "./helpers";

/** A game one Fascist policy away from the nth, which the current President then enacts. */
function enactNthFascist(players: number, nth: number): GameState {
  return round(withBoard(started(players), 0, nth - 1), "fascist");
}

describe("power slots", () => {
  it("grants nothing on the 1st Fascist policy at 5 or 6 players", () => {
    expect(enactNthFascist(5, 1).phase).toBe("nomination");
    expect(enactNthFascist(6, 1).phase).toBe("nomination");
  });
  it("house rule: 5 and 6 players investigate on the 2nd and call a special election on the 3rd", () => {
    for (const players of [5, 6]) {
      expect(enactNthFascist(players, 2).phase).toBe("power_investigate");
      expect(enactNthFascist(players, 3).phase).toBe("power_special_election");
      expect(enactNthFascist(players, 4).phase).toBe("power_execute");
    }
  });
  it("grants nothing on the 1st at 7, and a Liberal policy never grants a power", () => {
    expect(enactNthFascist(7, 1).phase).toBe("nomination");
    expect(round(withBoard(started(9), 0, 3), "liberal").phase).toBe("nomination");
  });
  it("uses the right power per player count", () => {
    expect(enactNthFascist(7, 2).phase).toBe("power_investigate");
    expect(enactNthFascist(8, 3).phase).toBe("power_special_election");
    expect(enactNthFascist(9, 1).phase).toBe("power_investigate");
    expect(enactNthFascist(10, 2).phase).toBe("power_investigate");
    expect(enactNthFascist(10, 4).phase).toBe("power_execute");
    expect(enactNthFascist(6, 5).phase).toBe("power_execute");
  });
});

describe("investigate", () => {
  it("works in a six-player game and returns the presidency to the normal rotation", () => {
    let s = enactNthFascist(6, 2);
    const pres = s.presidentId!;
    const target = seatAfter(s, pres, 2);
    s = act(makeHitler(s, target), pres, { type: "investigate", playerId: target });
    expect(s.privateNotes[pres]).toEqual([{ kind: "investigation", targetId: target, party: "fascist" }]);
    s = act(s, pres, { type: "done" });
    expect(s.phase).toBe("nomination");
    expect(s.presidentId).toBe(seatAfter(s, pres));
  });

  it("tells the President the target's party, with Hitler shown as Fascist", () => {
    let s = enactNthFascist(9, 1);
    const pres = s.presidentId!;
    const target = seatAfter(s, pres, 2);
    s = makeHitler(s, target);
    expect(() => act(s, pres, { type: "done" })).toThrow();
    expect(() => act(s, pres, { type: "investigate", playerId: pres })).toThrow();
    expect(() => act(s, target, { type: "investigate", playerId: pres })).toThrow();
    s = act(s, pres, { type: "investigate", playerId: target });
    expect(s.privateNotes[pres]).toEqual([{ kind: "investigation", targetId: target, party: "fascist" }]);
    expect(() => act(s, pres, { type: "investigate", playerId: seatAfter(s, pres, 3) })).toThrow();
    s = act(s, pres, { type: "done" });
    expect(s.phase).toBe("nomination");
    expect(s.presidentId).toBe(seatAfter(s, pres));
  });

  it("shows Liberal for a Liberal", () => {
    let s = enactNthFascist(9, 1);
    const pres = s.presidentId!;
    const target = seatAfter(s, pres, 2);
    s = act(makeLiberal(s, target), pres, { type: "investigate", playerId: target });
    expect(s.privateNotes[pres][0]).toMatchObject({ party: "liberal" });
  });

  it("never investigates the same player twice, or a dead one", () => {
    let s = enactNthFascist(9, 1);
    const first = seatAfter(s, s.presidentId!, 4);
    s = act(s, s.presidentId!, { type: "investigate", playerId: first });
    s = act(s, s.presidentId!, { type: "done" });
    s = round(s, "fascist");
    expect(s.phase).toBe("power_investigate");
    const pres = s.presidentId!;
    expect(() => act(s, pres, { type: "investigate", playerId: first })).toThrow();
    const dead = s.seats.find((id) => id !== pres && id !== first)!;
    s = { ...s, alive: { ...s.alive, [dead]: false } };
    expect(() => act(s, pres, { type: "investigate", playerId: dead })).toThrow();
  });
});

describe("special election", () => {
  it("works in a six-player game: one round for the chosen player, then back to the rotation", () => {
    let s = enactNthFascist(6, 3);
    const caller = s.presidentId!;
    const chosen = seatAfter(s, caller, 3);
    s = act(s, caller, { type: "chooseNextPresident", playerId: chosen });
    expect(s.presidentId).toBe(chosen);
    s = round(s, "liberal");
    expect(s.presidentId).toBe(seatAfter(s, caller));
  });

  it("makes the chosen player President for one round, then resumes after the caller", () => {
    let s = enactNthFascist(7, 3);
    const caller = s.presidentId!;
    const chosen = seatAfter(s, caller, 4);
    expect(() => act(s, caller, { type: "chooseNextPresident", playerId: caller })).toThrow();
    s = act(s, caller, { type: "chooseNextPresident", playerId: chosen });
    expect(s.phase).toBe("nomination");
    expect(s.presidentId).toBe(chosen);
    s = round(s, "liberal");
    expect(s.presidentId).toBe(seatAfter(s, caller));
    s = round(s, "liberal");
    expect(s.presidentId).toBe(seatAfter(s, caller, 2));
  });

  it("resumes after the caller even if the special round's vote fails", () => {
    let s = enactNthFascist(7, 3);
    const caller = s.presidentId!;
    s = act(s, caller, { type: "chooseNextPresident", playerId: seatAfter(s, caller, 3) });
    s = failRound(s);
    expect(s.presidentId).toBe(seatAfter(s, caller));
  });

  it("keeps Chancellor term limits", () => {
    let s = enactNthFascist(7, 3);
    const caller = s.presidentId!;
    const lastChancellor = s.lastElected!.chancellorId;
    s = act(s, caller, { type: "chooseNextPresident", playerId: seatAfter(s, caller, 3) });
    expect(eligibleChancellors(s)).not.toContain(lastChancellor);
    expect(eligibleChancellors(s)).not.toContain(caller);
  });

  it("the next seat can be chosen, and then plays twice in a row", () => {
    let s = enactNthFascist(7, 3);
    const caller = s.presidentId!;
    const next = seatAfter(s, caller);
    s = act(s, caller, { type: "chooseNextPresident", playerId: next });
    s = failRound(s);
    expect(s.presidentId).toBe(next);
  });
});

describe("execute", () => {
  it("removes a player, who can no longer vote, hold office or be targeted", () => {
    let s = enactNthFascist(6, 4);
    const pres = s.presidentId!;
    const target = s.seats.find((id) => id !== pres && s.roles[id] !== "hitler")!;
    expect(() => act(s, pres, { type: "execute", playerId: pres })).toThrow();
    s = act(s, pres, { type: "execute", playerId: target });
    expect(s.alive[target]).toBe(false);
    expect(s.phase).toBe("nomination");
    expect(s.result).toBeNull();
    expect(eligibleChancellors(s)).not.toContain(target);
    s = act(s, s.presidentId!, { type: "nominate", playerId: eligibleChancellors(s)[0] });
    expect(() => act(s, target, { type: "vote", yes: true })).toThrow();
    expect(voteAll(s).phase).toBe("president_discard");
  });

  it("a dead player cannot be executed again", () => {
    let s = enactNthFascist(6, 4);
    const pres = s.presidentId!;
    const dead = seatAfter(s, pres, 2);
    s = { ...s, alive: { ...s.alive, [dead]: false } };
    expect(() => act(s, pres, { type: "execute", playerId: dead })).toThrow();
  });

  it("the dead are skipped for the presidency", () => {
    let s = enactNthFascist(6, 4);
    const pres = s.presidentId!;
    const next = seatAfter(s, pres);
    s = act(makeLiberal(s, next), pres, { type: "execute", playerId: next });
    expect(s.presidentId).toBe(seatAfter(s, pres, 2));
  });
});

describe("veto", () => {
  /** Sitting government with 5 Fascist policies down and the Chancellor holding 2 cards. */
  function vetoSession(tracker = 0): GameState {
    let s = withBoard(started(6), 0, 5);
    s = { ...s, electionTracker: tracker };
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) }));
    return act(s, s.presidentId!, { type: "discard", index: 0 });
  }

  it("unlocks on the 5th Fascist policy and not before", () => {
    expect(enactNthFascist(6, 4).vetoUnlocked).toBe(false);
    expect(enactNthFascist(6, 5).vetoUnlocked).toBe(true);
  });

  it("agreed: both cards are discarded, nothing is enacted, tracker goes up", () => {
    let s = vetoSession();
    const pres = s.presidentId!;
    const chan = s.chancellorId!;
    expect(() => act(s, pres, { type: "requestVeto" })).toThrow();
    s = act(s, chan, { type: "requestVeto" });
    expect(s.phase).toBe("veto_requested");
    expect(() => act(s, chan, { type: "answerVeto", agree: true })).toThrow();
    const discards = s.discardPile.length;
    s = act(s, pres, { type: "answerVeto", agree: true });
    expect(s.discardPile).toHaveLength(discards + 2);
    expect(s.fascistEnacted).toBe(5);
    expect(s.liberalEnacted).toBe(0);
    expect(s.electionTracker).toBe(1);
    expect(s.phase).toBe("nomination");
    expect(s.presidentId).toBe(seatAfter(s, pres));
  });

  it("refused: the Chancellor must enact and cannot ask again", () => {
    let s = vetoSession();
    const chan = s.chancellorId!;
    s = act(s, chan, { type: "requestVeto" });
    s = act(s, s.presidentId!, { type: "answerVeto", agree: false });
    expect(s.phase).toBe("chancellor_enact");
    expect(s.chancellorHand).toHaveLength(2);
    expect(() => act(s, chan, { type: "requestVeto" })).toThrow();
    s = act(s, chan, { type: "enact", index: 0 });
    expect(s.liberalEnacted + s.fascistEnacted).toBe(6);
  });

  it("an agreed veto at tracker 2 forces the top card", () => {
    let s = vetoSession(2);
    s = stackDeck(s, ["liberal"]);
    s = act(s, s.chancellorId!, { type: "requestVeto" });
    s = act(s, s.presidentId!, { type: "answerVeto", agree: true });
    expect(s.liberalEnacted).toBe(1);
    expect(s.electionTracker).toBe(0);
    expect(s.lastElected).toBeNull();
    expect(s.phase).toBe("nomination");
  });

  it("a veto can be asked again in a later session", () => {
    let s = vetoSession();
    s = act(s, s.chancellorId!, { type: "requestVeto" });
    s = act(s, s.presidentId!, { type: "answerVeto", agree: false });
    s = act(s, s.chancellorId!, { type: "enact", index: s.chancellorHand.indexOf("liberal") });
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) }));
    s = act(s, s.presidentId!, { type: "discard", index: 0 });
    expect(act(s, s.chancellorId!, { type: "requestVeto" }).phase).toBe("veto_requested");
  });
});

describe("winning", () => {
  it("Liberals win on the 5th Liberal policy", () => {
    const s = round(withBoard(started(6), 4, 2), "liberal");
    expect(s.phase).toBe("game_over");
    expect(s.result).toEqual({ winner: "liberal", reason: "liberal_policies" });
  });

  it("Fascists win on the 6th Fascist policy", () => {
    const s = round(withBoard(started(6), 3, 5), "fascist");
    expect(s.result).toEqual({ winner: "fascist", reason: "fascist_policies" });
  });

  it("Fascists win when Hitler is elected Chancellor with 3 Fascist policies down", () => {
    let s = withBoard(started(6), 0, 3);
    const target = seatAfter(s, s.presidentId!, 2);
    s = makeHitler(s, target);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: target }));
    expect(s.result).toEqual({ winner: "fascist", reason: "hitler_elected" });
    expect(s.phase).toBe("game_over");
  });

  it("electing Hitler with only 2 Fascist policies is not a win, and proves nothing", () => {
    let s = withBoard(started(6), 0, 2);
    const target = seatAfter(s, s.presidentId!, 2);
    s = makeHitler(s, target);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: target }));
    expect(s.phase).toBe("president_discard");
    expect(s.confirmedNotHitler).toEqual([]);
  });

  it("nominating Hitler is not enough: the vote must pass", () => {
    let s = withBoard(started(6), 0, 3);
    const target = seatAfter(s, s.presidentId!, 2);
    s = makeHitler(s, target);
    s = failRound({ ...s });
    expect(s.result).toBeNull();
  });

  it("an elected non-Hitler Chancellor is confirmed once 3 Fascist policies are down", () => {
    let s = withBoard(started(6), 0, 3);
    const chan = safeChancellor(s);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: chan }));
    expect(s.confirmedNotHitler).toEqual([chan]);
  });

  it("Liberals win when Hitler is executed", () => {
    let s = enactNthFascist(6, 4);
    const target = seatAfter(s, s.presidentId!, 3);
    s = act(makeHitler(s, target), s.presidentId!, { type: "execute", playerId: target });
    expect(s.result).toEqual({ winner: "liberal", reason: "hitler_executed" });
  });

  it("a forced policy can end the game", () => {
    let s = stackDeck(withBoard(started(6), 4, 0), ["liberal"]);
    s = failRound(failRound(failRound(s)));
    expect(s.result).toEqual({ winner: "liberal", reason: "liberal_policies" });
    s = stackDeck(withBoard(started(6), 0, 5), ["fascist"]);
    s = failRound(failRound(failRound(s)));
    expect(s.result).toEqual({ winner: "fascist", reason: "fascist_policies" });
  });

  it("a forced policy unlocks veto and the Hitler rule", () => {
    let s = stackDeck(withBoard(started(6), 0, 4), ["fascist"]);
    s = failRound(failRound(failRound(s)));
    expect(s.fascistEnacted).toBe(5);
    expect(s.vetoUnlocked).toBe(true);
    expect(s.phase).toBe("nomination");
  });

  it("nothing can be played after the game ends, except the host's play again", () => {
    const s = round(withBoard(started(6), 4, 2), "liberal");
    expect(() => act(s, s.presidentId!, { type: "nominate", playerId: s.seats[0] })).toThrow();
    const notHost = s.seats.find((id) => id !== s.hostId)!;
    expect(() => act(s, notHost, { type: "playAgain" })).toThrow();
    const again = act(s, s.hostId, { type: "playAgain" });
    expect(again.phase).toBe("role_reveal");
    expect(again.liberalEnacted).toBe(0);
    expect(again.result).toBeNull();
    expect([...again.seats].sort()).toEqual([...s.seats].sort());
    expect(again.names).toEqual(s.names);
  });

  it("hitlerOf helper agrees with roles", () => {
    const s = started(6);
    expect(s.roles[hitlerOf(s)]).toBe("hitler");
  });
});
