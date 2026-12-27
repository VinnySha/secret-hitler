import { describe, expect, it } from "vitest";
import { applyAction, legalActions } from "../apply";
import { seededRng, shuffle } from "../rng";
import { createGame } from "../setup";
import type { GameState, Phase, PlayerView } from "../types";
import { viewFor } from "../view";
import {
  act, hitlerOf, makeHitler, makePlayers, round, safeChancellor, started, voteAll, withBoard,
} from "./helpers";

const SECRET_KEYS = ["roles", "drawPile", "discardPile", "presidentHand", "chancellorHand", "votes"];

function keysDeep(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => keysDeep(v, out));
  else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      out.add(k);
      keysDeep(v, out);
    }
  }
  return out;
}

/** The same game with everything `viewer` may not know changed to something else. */
function scrambleSecrets(s: GameState, viewer: string, seed: number): GameState {
  const rng = seededRng(seed);
  const others = s.seats.filter((id) => id !== viewer);
  const otherRoles = shuffle(others.map((id) => s.roles[id]), rng);
  const flip = <T extends string>(cards: T[]) => cards.map((c) => (c === "liberal" ? "fascist" : "liberal") as T);
  return {
    ...s,
    roles: { ...Object.fromEntries(others.map((id, i) => [id, otherRoles[i]])), [viewer]: s.roles[viewer] },
    drawPile: flip(s.drawPile),
    discardPile: flip(s.discardPile),
    presidentHand: s.presidentId === viewer ? s.presidentHand : flip(s.presidentHand),
    chancellorHand: s.chancellorId === viewer ? s.chancellorHand : flip(s.chancellorHand),
    votes: Object.fromEntries(Object.entries(s.votes).map(([id, v]) => [id, id === viewer ? v : !v])),
    privateNotes: { ...Object.fromEntries(others.map((id) => [id, []])), [viewer]: s.privateNotes[viewer] },
  };
}

/** One state per phase and player count, gathered from random games. */
function sampleStates(): GameState[] {
  const found = new Map<string, GameState>();
  for (let seed = 0; seed < 600; seed++) {
    const rng = seededRng(seed);
    const n = 5 + (seed % 6);
    let s = createGame(makePlayers(n), "p1", rng);
    for (let step = 0; step < 3000 && s.phase !== "game_over"; step++) {
      const key = `${n}:${s.phase}:${Object.keys(s.votes).length > 0}`;
      if (!found.has(key)) found.set(key, s);
      const options = s.seats.map((id) => ({ id, actions: legalActions(s, id) })).filter((o) => o.actions.length);
      const pick = options[rng.int(options.length)];
      s = applyAction(s, pick.id, pick.actions[rng.int(pick.actions.length)], rng);
    }
  }
  return [...found.values()];
}

describe("viewFor never leaks", () => {
  const states = sampleStates();

  it("covers every phase before game over", () => {
    const phases = new Set(states.map((s) => s.phase));
    const expected: Phase[] = [
      "role_reveal", "pick_first_president", "nomination", "voting", "president_discard",
      "chancellor_enact", "veto_requested", "power_peek", "power_investigate",
      "power_special_election", "power_execute",
    ];
    for (const p of expected) expect(phases, p).toContain(p);
  });

  it("a Liberal's view has no other role, no deck contents and no hand that is not theirs", () => {
    for (const s of states) {
      for (const id of s.seats.filter((p) => s.roles[p] === "liberal")) {
        const view = viewFor(s, id);
        const keys = keysDeep({ ...view, log: [] }); // the log is public and checked below
        for (const k of SECRET_KEYS) expect(keys.has(k), `${s.phase} has key ${k}`).toBe(false);
        expect(view.knownRoles).toEqual({});
        const holdsCards =
          (s.phase === "president_discard" && id === s.presidentId) ||
          ((s.phase === "chancellor_enact" || s.phase === "veto_requested") && id === s.chancellorId);
        if (!holdsCards) expect(view.hand).toBeNull();
      }
    }
  });

  it("no view changes when the secrets its player cannot see are changed", () => {
    for (const s of states) {
      for (const id of s.seats.filter((p) => s.roles[p] === "liberal")) {
        for (let seed = 0; seed < 3; seed++) {
          expect(viewFor(scrambleSecrets(s, id, seed), id), `${s.phase} for ${id}`).toEqual(viewFor(s, id));
        }
      }
    }
  });

  it("does not expose votes before the last one is in", () => {
    let s = started(6);
    s = act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) });
    const [a, b, c] = s.seats;
    s = act(s, a, { type: "vote", yes: false });
    s = act(s, b, { type: "vote", yes: true });
    const view = viewFor(s, c);
    expect(view.voted.sort()).toEqual([a, b].sort());
    expect(view.yourVote).toBeNull();
    expect(JSON.stringify(view)).not.toContain('"votes"');
    expect(viewFor(s, a).yourVote).toBe(false);
    s = voteAll({ ...s, votes: {} });
    const done = viewFor(s, c);
    expect(done.voted).toEqual([]);
    expect(done.log.at(-1)).toMatchObject({ type: "vote_result", passed: true });
  });
});

describe("what each player sees", () => {
  const rolesSeenBy = (s: GameState, role: string): PlayerView[] =>
    s.seats.filter((id) => s.roles[id] === role).map((id) => viewFor(s, id));

  it("everyone sees their own role", () => {
    const s = started(7);
    for (const id of s.seats) expect(viewFor(s, id).yourRole).toBe(s.roles[id]);
  });

  it("Fascists see every other Fascist and Hitler, at every player count", () => {
    for (const n of [5, 6, 7, 8, 9, 10]) {
      const s = started(n);
      const team = s.seats.filter((id) => s.roles[id] !== "liberal");
      for (const view of rolesSeenBy(s, "fascist")) {
        expect(Object.keys(view.knownRoles).sort()).toEqual(team.filter((id) => id !== view.you).sort());
        expect(view.knownRoles[hitlerOf(s)]).toBe("hitler");
      }
    }
  });

  it("Hitler sees the Fascist at 5 or 6 and nobody at 7 or more", () => {
    for (const n of [5, 6]) {
      const s = started(n);
      const fascist = s.seats.find((id) => s.roles[id] === "fascist")!;
      expect(viewFor(s, hitlerOf(s)).knownRoles).toEqual({ [fascist]: "fascist" });
    }
    for (const n of [7, 8, 9, 10]) {
      const s = started(n);
      expect(viewFor(s, hitlerOf(s)).knownRoles).toEqual({});
    }
  });

  it("only the President sees the 3 cards, and only the Chancellor sees the 2", () => {
    let s = started(6);
    const chan = safeChancellor(s);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: chan }));
    for (const id of s.seats) {
      expect(viewFor(s, id).hand).toEqual(id === s.presidentId ? s.presidentHand : null);
    }
    s = act(s, s.presidentId!, { type: "discard", index: 0 });
    for (const id of s.seats) {
      expect(viewFor(s, id).hand).toEqual(id === chan ? s.chancellorHand : null);
    }
  });

  it("the Chancellor keeps seeing their cards while a veto is pending", () => {
    let s = withBoard(started(6), 0, 5);
    s = voteAll(act(s, s.presidentId!, { type: "nominate", playerId: safeChancellor(s) }));
    s = act(s, s.presidentId!, { type: "discard", index: 0 });
    expect(viewFor(s, s.chancellorId!).canRequestVeto).toBe(true);
    expect(viewFor(s, s.presidentId!).canRequestVeto).toBe(false);
    s = act(s, s.chancellorId!, { type: "requestVeto" });
    expect(viewFor(s, s.chancellorId!).hand).toHaveLength(2);
    expect(viewFor(s, s.presidentId!).hand).toBeNull();
  });

  it("peek and investigation results go only to the President who used the power", () => {
    let s = round(withBoard(started(6), 0, 2), "fascist");
    const peeker = s.presidentId!;
    for (const id of s.seats) {
      expect(viewFor(s, id).privateNotes).toEqual(
        id === peeker ? [{ kind: "peek", cards: s.drawPile.slice(0, 3) }] : [],
      );
    }
    s = round(withBoard(started(9), 0, 0), "fascist");
    const pres = s.presidentId!;
    const target = s.seats.find((id) => id !== pres)!;
    s = act(makeHitler(s, target), pres, { type: "investigate", playerId: target });
    for (const id of s.seats) {
      expect(viewFor(s, id).privateNotes).toEqual(
        id === pres ? [{ kind: "investigation", targetId: target, party: "fascist" }] : [],
      );
      expect(viewFor(s, id).investigated).toEqual([target]);
    }
  });

  it("an executed non-Hitler player's role stays hidden", () => {
    let s = round(withBoard(started(6), 0, 3), "fascist");
    const pres = s.presidentId!;
    const target = s.seats.find((id) => id !== pres && s.roles[id] === "liberal")!;
    s = act(s, pres, { type: "execute", playerId: target });
    const viewer = s.seats.find((id) => s.roles[id] === "liberal" && id !== target)!;
    const view = viewFor(s, viewer);
    expect(view.alive[target]).toBe(false);
    expect(view.knownRoles).toEqual({});
    expect(viewFor(scrambleSecrets(s, viewer, 4), viewer)).toEqual(view);
  });

  it("pile sizes are public", () => {
    const s = started(6);
    const view = viewFor(s, s.seats[0]);
    expect(view.drawCount).toBe(17);
    expect(view.discardCount).toBe(0);
    expect(view.powers).toEqual([null, null, "peek", "execute", "execute", null]);
  });

  it("everyone sees all roles at game over", () => {
    const s = round(withBoard(started(6), 4, 0), "liberal");
    for (const id of s.seats) expect(viewFor(s, id).knownRoles).toEqual(s.roles);
  });

  it("lists the moves the player can make, and none for anyone else", () => {
    const s = started(6);
    expect(viewFor(s, s.presidentId!).actions).toHaveLength(5);
    const other = s.seats.find((id) => id !== s.presidentId)!;
    expect(viewFor(s, other).actions).toEqual([]);
    expect(viewFor(s, other).eligibleChancellors).toHaveLength(5);
  });

  it("refuses a stranger", () => {
    expect(() => viewFor(started(6), "stranger")).toThrow();
  });
});
