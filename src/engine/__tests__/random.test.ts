import { describe, expect, it } from "vitest";
import { applyAction, legalActions } from "../apply";
import { seededRng } from "../rng";
import { createGame } from "../setup";
import type { Action, GameState } from "../types";
import { cardTotals, makePlayers } from "./helpers";

const MANY_ACTORS = ["role_reveal", "pick_first_president", "voting"];

const EVERY_ACTION: Action[] = [
  { type: "ready" }, { type: "continue" }, { type: "vote", yes: true }, { type: "discard", index: 0 },
  { type: "enact", index: 0 }, { type: "requestVeto" }, { type: "answerVeto", agree: true },
  { type: "done" }, { type: "playAgain" },
];

function check(ok: boolean, message: string) {
  if (!ok) throw new Error(message);
}

function playRandomGame(players: number, seed: number) {
  const rng = seededRng(seed);
  let s: GameState = createGame(makePlayers(players), "p1", rng);
  const wins = { reason: "", steps: 0 };
  for (let step = 0; step < 3000; step++) {
    if (s.phase === "game_over") {
      expect(s.result).not.toBeNull();
      wins.reason = s.result!.reason;
      wins.steps = step;
      return wins;
    }
    const options = s.seats.map((id) => ({ id, actions: legalActions(s, id) })).filter((o) => o.actions.length);
    const where = `players ${players}, seed ${seed}, step ${step}, phase ${s.phase}`;
    if (MANY_ACTORS.includes(s.phase)) check(options.length > 0, `nobody can act: ${where}`);
    else check(options.length === 1, `expected exactly one actor: ${where}`);

    // a move that is not in the legal list must be rejected
    const probe = EVERY_ACTION[rng.int(EVERY_ACTION.length)];
    const prober = s.seats[rng.int(s.seats.length)];
    const allowed = legalActions(s, prober).some((a) => JSON.stringify(a) === JSON.stringify(probe));
    if (!allowed && step % 8 === 0) {
      let rejected = false;
      try {
        applyAction(s, prober, probe, rng);
      } catch {
        rejected = true;
      }
      check(rejected, `illegal ${probe.type} was accepted: ${where}`);
    }

    const pick = options[rng.int(options.length)];
    s = applyAction(s, pick.id, pick.actions[rng.int(pick.actions.length)], rng);

    const totals = cardTotals(s);
    check(totals.liberal === 6 && totals.fascist === 11, `card totals broken: ${where}`);
    check(s.liberalEnacted <= 5 && s.fascistEnacted <= 6, `too many policies: ${where}`);
    if (s.phase !== "game_over") check(s.electionTracker < 3, `tracker at 3: ${where}`);
    if (s.phase !== "game_over" && s.phase !== "role_reveal") {
      check(s.alive[s.presidentId!], `dead President: ${where}`);
      const inSession = ["president_discard", "chancellor_enact", "veto_requested"].includes(s.phase);
      if (!inSession) check(s.drawPile.length >= 3, `draw pile under 3: ${where}`);
    }
  }
  throw new Error(`Game did not end (players ${players}, seed ${seed})`);
}

describe("random games", () => {
  it("3000 games of random legal moves always end and keep every invariant", () => {
    const reasons = new Set<string>();
    for (let seed = 0; seed < 3000; seed++) {
      reasons.add(playRandomGame(5 + (seed % 6), seed).reason);
    }
    expect([...reasons].sort()).toEqual([
      "fascist_policies", "hitler_elected", "hitler_executed", "liberal_policies",
    ]);
  }, 60_000);
});
