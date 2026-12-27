import { describe, expect, it } from "vitest";
import { eligibleChancellors } from "../apply";
import type { GameState } from "../types";
import { act, failRound, hitlerOf, round, safeChancellor, stackDeck, started, voteAll } from "./helpers";

const liberalTarget = (s: GameState) =>
  s.seats.find((id) => s.alive[id] && id !== s.presidentId && s.roles[id] === "liberal")!;

describe("scripted games", () => {
  it("5 players: Liberals win on policies, with a forced policy and a reshuffle", () => {
    let s = started(5, 11);
    s = round(s, "liberal");
    s = round(s, "liberal");
    s = stackDeck(s, ["liberal"]);
    s = failRound(failRound(failRound(s)));
    expect(s.liberalEnacted).toBe(3);
    expect(s.log).toContainEqual({ type: "policy_enacted", policy: "liberal", forced: true });
    s = round(s, "fascist");
    s = round(s, "fascist");
    expect(s.phase).toBe("power_investigate"); // house rule: the 2nd Fascist policy investigates at 5
    s = act(s, s.presidentId!, { type: "investigate", playerId: liberalTarget(s) });
    s = act(s, s.presidentId!, { type: "done" });
    expect(s.drawPile).toHaveLength(4);
    s = round(s, "liberal");
    expect(s.log).toContainEqual({ type: "reshuffled" });
    expect(s.drawPile).toHaveLength(11);
    expect(s.discardPile).toHaveLength(0);
    s = round(s, "liberal");
    expect(s.result).toEqual({ winner: "liberal", reason: "liberal_policies" });
  });

  it("6 players: Fascists win on policies, through investigation, special election, two executions and vetoes", () => {
    let s = started(6, 12);
    s = round(s, "fascist");
    s = round(s, "fascist");
    expect(s.phase).toBe("power_investigate");
    s = act(s, s.presidentId!, { type: "investigate", playerId: liberalTarget(s) });
    s = act(s, s.presidentId!, { type: "done" });
    s = round(s, "fascist");
    expect(s.phase).toBe("power_special_election");
    s = act(s, s.presidentId!, { type: "chooseNextPresident", playerId: liberalTarget(s) });
    s = round(s, "fascist");
    expect(s.phase).toBe("power_execute");
    s = act(s, s.presidentId!, { type: "execute", playerId: liberalTarget(s) });
    s = round(s, "fascist");
    expect(s.vetoUnlocked).toBe(true);
    s = act(s, s.presidentId!, { type: "execute", playerId: liberalTarget(s) });
    expect(s.seats.filter((id) => s.alive[id])).toHaveLength(4);

    // an agreed veto
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) }));
    s = act(s, s.presidentId!, { type: "discard", index: 0 });
    s = act(s, s.chancellorId!, { type: "requestVeto" });
    s = act(s, s.presidentId!, { type: "answerVeto", agree: true });
    expect(s.electionTracker).toBe(1);
    expect(s.fascistEnacted).toBe(5);

    // a refused veto, then the 6th Fascist policy
    s = stackDeck(s, ["fascist", "fascist", "fascist"]);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) }));
    s = act(s, s.presidentId!, { type: "discard", index: 0 });
    s = act(s, s.chancellorId!, { type: "requestVeto" });
    s = act(s, s.presidentId!, { type: "answerVeto", agree: false });
    s = act(s, s.chancellorId!, { type: "enact", index: 0 });
    expect(s.result).toEqual({ winner: "fascist", reason: "fascist_policies" });
  });

  it("7 players: investigation, special election, then Hitler is elected Chancellor", () => {
    let s = started(7, 15);
    s = round(s, "fascist");
    expect(s.phase).toBe("nomination");
    s = round(s, "fascist");
    expect(s.phase).toBe("power_investigate");
    s = act(s, s.presidentId!, { type: "investigate", playerId: liberalTarget(s) });
    s = act(s, s.presidentId!, { type: "done" });
    s = round(s, "fascist");
    expect(s.phase).toBe("power_special_election");
    const hitler = hitlerOf(s);
    const blocked = [s.presidentId, hitler, s.lastElected!.presidentId, s.lastElected!.chancellorId];
    const special = s.seats.find((id) => !blocked.includes(id))!;
    s = act(s, s.presidentId!, { type: "chooseNextPresident", playerId: special });
    expect(eligibleChancellors(s)).toContain(hitler);
    s = voteAll(act(s, special, { type: "nominate", playerId: hitler }));
    expect(s.result).toEqual({ winner: "fascist", reason: "hitler_elected" });
  });

  it("9 players: two investigations, a special election, then Hitler is executed", () => {
    let s = started(9, 14);
    s = round(s, "fascist");
    expect(s.phase).toBe("power_investigate");
    const first = liberalTarget(s);
    s = act(s, s.presidentId!, { type: "investigate", playerId: first });
    s = act(s, s.presidentId!, { type: "done" });
    s = round(s, "liberal");
    s = round(s, "fascist");
    const second = s.seats.find((id) => id !== s.presidentId && id !== first)!;
    s = act(s, s.presidentId!, { type: "investigate", playerId: second });
    s = act(s, s.presidentId!, { type: "done" });
    s = round(s, "fascist");
    const hitler = hitlerOf(s);
    const special = s.seats.find((id) => id !== s.presidentId && id !== hitler)!;
    s = act(s, s.presidentId!, { type: "chooseNextPresident", playerId: special });
    s = round(s, "fascist");
    expect(s.phase).toBe("power_execute");
    expect(s.presidentId).toBe(special);
    s = act(s, special, { type: "execute", playerId: hitler });
    expect(s.result).toEqual({ winner: "liberal", reason: "hitler_executed" });
    expect(s.investigated).toEqual([first, second]);
  });
});
