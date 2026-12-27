import { shuffle, type Rng } from "./rng";
import {
  createGame,
  FASCIST_WIN,
  HITLER_RULE_AT,
  LIBERAL_WIN,
  powerFor,
  teamOf,
  VETO_AT,
} from "./setup";
import type { Action, GameState, Policy, Team, WinReason } from "./types";
import { RuleError } from "./types";

// ---------- read-only helpers ----------

export function livingPlayers(s: GameState): string[] {
  return s.seats.filter((id) => s.alive[id]);
}

/** Players the current President may nominate as Chancellor. */
export function eligibleChancellors(s: GameState): string[] {
  if (!s.presidentId) return [];
  const living = livingPlayers(s);
  return living.filter((id) => {
    if (id === s.presidentId) return false;
    if (!s.lastElected) return true;
    if (id === s.lastElected.chancellorId) return false;
    if (living.length > 5 && id === s.lastElected.presidentId) return false;
    return true;
  });
}

/** Living players other than the President: the targets for investigate, special election and execute. */
function otherLiving(s: GameState): string[] {
  return livingPlayers(s).filter((id) => id !== s.presidentId);
}

/** Every move this player may make right now. Empty when it is not their turn. */
export function legalActions(s: GameState, playerId: string): Action[] {
  if (!s.seats.includes(playerId)) return [];
  const isPresident = playerId === s.presidentId;
  const isChancellor = playerId === s.chancellorId;
  switch (s.phase) {
    case "role_reveal":
      return s.ready[playerId] ? [] : [{ type: "ready" }];
    case "pick_first_president":
      return [{ type: "continue" }]; // every browser sends this once the spin has been shown
    case "nomination":
      return isPresident
        ? eligibleChancellors(s).map((id) => ({ type: "nominate", playerId: id }))
        : [];
    case "voting":
      return s.alive[playerId] && !(playerId in s.votes)
        ? [
            { type: "vote", yes: true },
            { type: "vote", yes: false },
          ]
        : [];
    case "president_discard":
      return isPresident ? s.presidentHand.map((_, index) => ({ type: "discard", index })) : [];
    case "chancellor_enact": {
      if (!isChancellor) return [];
      const acts: Action[] = s.chancellorHand.map((_, index) => ({ type: "enact", index }));
      if (s.vetoUnlocked && !s.vetoRefused) acts.push({ type: "requestVeto" });
      return acts;
    }
    case "veto_requested":
      return isPresident
        ? [
            { type: "answerVeto", agree: true },
            { type: "answerVeto", agree: false },
          ]
        : [];
    case "power_peek":
      return isPresident ? [{ type: "done" }] : [];
    case "power_investigate":
      if (!isPresident) return [];
      if (s.powerResolved) return [{ type: "done" }];
      return otherLiving(s)
        .filter((id) => !s.investigated.includes(id))
        .map((id) => ({ type: "investigate", playerId: id }));
    case "power_special_election":
      return isPresident
        ? otherLiving(s).map((id) => ({ type: "chooseNextPresident", playerId: id }))
        : [];
    case "power_execute":
      return isPresident ? otherLiving(s).map((id) => ({ type: "execute", playerId: id })) : [];
    case "game_over":
      return playerId === s.hostId ? [{ type: "playAgain" }] : [];
  }
}

// ---------- state transitions (mutate a private copy) ----------

function beginNomination(s: GameState, presidentId: string) {
  s.presidentId = presidentId;
  s.chancellorId = null;
  s.votes = {};
  s.presidentHand = [];
  s.chancellorHand = [];
  s.vetoRefused = false;
  s.powerResolved = false;
  s.phase = "nomination";
}

function nextLivingAfter(s: GameState, seatIndex: number): string {
  const n = s.seats.length;
  for (let step = 1; step <= n; step++) {
    const id = s.seats[(seatIndex + step) % n];
    if (s.alive[id]) return id;
  }
  throw new Error("No living players.");
}

function advancePresidency(s: GameState) {
  let from = s.seats.indexOf(s.presidentId!);
  if (s.returnSeatAfterSpecial !== null) {
    from = s.returnSeatAfterSpecial;
    s.returnSeatAfterSpecial = null;
  }
  beginNomination(s, nextLivingAfter(s, from));
}

function endGame(s: GameState, winner: Team, reason: WinReason) {
  s.phase = "game_over";
  s.result = { winner, reason };
}

function reshuffleIfNeeded(s: GameState, rng: Rng) {
  if (s.drawPile.length >= 3) return;
  s.drawPile = shuffle([...s.drawPile, ...s.discardPile], rng);
  s.discardPile = [];
  s.log.push({ type: "reshuffled" });
}

/** The order of checks after a policy is enacted. */
function enactPolicy(s: GameState, policy: Policy, forced: boolean, rng: Rng) {
  if (policy === "liberal") s.liberalEnacted++;
  else s.fascistEnacted++;
  s.log.push({ type: "policy_enacted", policy, forced });

  if (s.liberalEnacted >= LIBERAL_WIN) return endGame(s, "liberal", "liberal_policies");
  if (s.fascistEnacted >= FASCIST_WIN) return endGame(s, "fascist", "fascist_policies");

  if (s.fascistEnacted >= VETO_AT) s.vetoUnlocked = true;
  s.electionTracker = 0;
  reshuffleIfNeeded(s, rng);

  const power = !forced && policy === "fascist" ? powerFor(s.seats.length, s.fascistEnacted) : null;
  if (power) {
    s.powerResolved = false;
    s.phase = `power_${power}`;
    if (power === "peek") {
      s.privateNotes[s.presidentId!].push({ kind: "peek", cards: s.drawPile.slice(0, 3) });
      s.log.push({ type: "peeked", presidentId: s.presidentId! });
    }
    return;
  }
  advancePresidency(s);
}

/** A failed vote or an agreed veto: tracker up, and a forced policy at 3. */
function governmentFailed(s: GameState, rng: Rng) {
  s.electionTracker++;
  if (s.electionTracker < 3) return advancePresidency(s);
  const top = s.drawPile.shift()!;
  s.lastElected = null; // term limits are cleared
  enactPolicy(s, top, true, rng);
}

function resolveVote(s: GameState, rng: Rng) {
  const living = livingPlayers(s);
  const yes = living.filter((id) => s.votes[id]).length;
  const passed = yes * 2 > living.length;
  const presidentId = s.presidentId!;
  const chancellorId = s.chancellorId!;
  s.log.push({ type: "vote_result", presidentId, chancellorId, votes: { ...s.votes }, passed });
  s.votes = {};

  if (!passed) return governmentFailed(s, rng);

  s.lastElected = { presidentId, chancellorId };
  if (s.fascistEnacted >= HITLER_RULE_AT) {
    if (s.roles[chancellorId] === "hitler") return endGame(s, "fascist", "hitler_elected");
    if (!s.confirmedNotHitler.includes(chancellorId)) s.confirmedNotHitler.push(chancellorId);
  }
  s.presidentHand = s.drawPile.splice(0, 3);
  s.vetoRefused = false;
  s.phase = "president_discard";
}

function requirePhase(s: GameState, ...phases: GameState["phase"][]) {
  if (!phases.includes(s.phase)) throw new RuleError("That move is no longer available. The game has moved on.");
}
function requirePresident(s: GameState, playerId: string) {
  if (playerId !== s.presidentId) throw new RuleError("Only the President can do that.");
}
function requireChancellor(s: GameState, playerId: string) {
  if (playerId !== s.chancellorId) throw new RuleError("Only the Chancellor can do that.");
}
function requireTarget(s: GameState, targetId: string) {
  if (!s.seats.includes(targetId)) throw new RuleError("That player is not in this game.");
  if (!s.alive[targetId]) throw new RuleError("That player has been executed.");
  if (targetId === s.presidentId) throw new RuleError("You cannot choose yourself.");
}
function takeCard(hand: Policy[], index: number): Policy {
  if (!Number.isInteger(index) || index < 0 || index >= hand.length) {
    throw new RuleError("That card is no longer in your hand.");
  }
  return hand.splice(index, 1)[0];
}

/** Validates and applies one move. Returns a new state; throws RuleError if the move is illegal. */
export function applyAction(state: GameState, playerId: string, action: Action, rng: Rng): GameState {
  if (!state.seats.includes(playerId)) throw new RuleError("You are not in this game.");
  const s = structuredClone(state);

  switch (action.type) {
    case "ready": {
      requirePhase(s, "role_reveal");
      if (s.ready[playerId]) throw new RuleError("You have already tapped Ready.");
      s.ready[playerId] = true;
      if (s.seats.every((id) => s.ready[id])) {
        s.presidentId = s.seats[rng.int(s.seats.length)];
        s.phase = "pick_first_president";
      }
      return s;
    }
    case "continue": {
      requirePhase(s, "pick_first_president");
      s.log.push({ type: "first_president", presidentId: s.presidentId! });
      beginNomination(s, s.presidentId!);
      return s;
    }
    case "nominate": {
      requirePhase(s, "nomination");
      requirePresident(s, playerId);
      if (!eligibleChancellors(s).includes(action.playerId)) {
        throw new RuleError("That player cannot be Chancellor this round.");
      }
      s.chancellorId = action.playerId;
      s.votes = {};
      s.log.push({ type: "nominated", presidentId: playerId, chancellorId: action.playerId });
      s.phase = "voting";
      return s;
    }
    case "vote": {
      requirePhase(s, "voting");
      if (!s.alive[playerId]) throw new RuleError("Executed players cannot vote.");
      if (playerId in s.votes) throw new RuleError("You have already voted.");
      if (typeof action.yes !== "boolean") throw new RuleError("Vote yes or no.");
      s.votes[playerId] = action.yes;
      if (livingPlayers(s).every((id) => id in s.votes)) resolveVote(s, rng);
      return s;
    }
    case "discard": {
      requirePhase(s, "president_discard");
      requirePresident(s, playerId);
      s.discardPile.push(takeCard(s.presidentHand, action.index));
      s.chancellorHand = s.presidentHand;
      s.presidentHand = [];
      s.phase = "chancellor_enact";
      return s;
    }
    case "enact": {
      requirePhase(s, "chancellor_enact");
      requireChancellor(s, playerId);
      const policy = takeCard(s.chancellorHand, action.index);
      s.discardPile.push(...s.chancellorHand);
      s.chancellorHand = [];
      enactPolicy(s, policy, false, rng);
      return s;
    }
    case "requestVeto": {
      requirePhase(s, "chancellor_enact");
      requireChancellor(s, playerId);
      if (!s.vetoUnlocked) throw new RuleError("Veto is not unlocked yet.");
      if (s.vetoRefused) throw new RuleError("The President already refused a veto.");
      s.log.push({ type: "veto_requested", chancellorId: playerId });
      s.phase = "veto_requested";
      return s;
    }
    case "answerVeto": {
      requirePhase(s, "veto_requested");
      requirePresident(s, playerId);
      if (action.agree) {
        s.discardPile.push(...s.chancellorHand);
        s.chancellorHand = [];
        s.log.push({ type: "veto_agreed", presidentId: playerId });
        reshuffleIfNeeded(s, rng);
        governmentFailed(s, rng);
      } else {
        s.vetoRefused = true;
        s.log.push({ type: "veto_refused", presidentId: playerId });
        s.phase = "chancellor_enact";
      }
      return s;
    }
    case "done": {
      requirePhase(s, "power_peek", "power_investigate");
      requirePresident(s, playerId);
      if (s.phase === "power_investigate" && !s.powerResolved) {
        throw new RuleError("Pick a player to investigate first.");
      }
      advancePresidency(s);
      return s;
    }
    case "investigate": {
      requirePhase(s, "power_investigate");
      requirePresident(s, playerId);
      if (s.powerResolved) throw new RuleError("You have already investigated.");
      requireTarget(s, action.playerId);
      if (s.investigated.includes(action.playerId)) {
        throw new RuleError("That player has already been investigated.");
      }
      s.investigated.push(action.playerId);
      s.privateNotes[playerId].push({
        kind: "investigation",
        targetId: action.playerId,
        party: teamOf(s.roles[action.playerId]),
      });
      s.log.push({ type: "investigated", presidentId: playerId, targetId: action.playerId });
      s.powerResolved = true;
      return s;
    }
    case "chooseNextPresident": {
      requirePhase(s, "power_special_election");
      requirePresident(s, playerId);
      requireTarget(s, action.playerId);
      s.returnSeatAfterSpecial = s.seats.indexOf(playerId);
      s.log.push({ type: "special_election", presidentId: playerId, targetId: action.playerId });
      beginNomination(s, action.playerId);
      return s;
    }
    case "execute": {
      requirePhase(s, "power_execute");
      requirePresident(s, playerId);
      requireTarget(s, action.playerId);
      s.alive[action.playerId] = false;
      s.log.push({ type: "executed", presidentId: playerId, targetId: action.playerId });
      if (s.roles[action.playerId] === "hitler") endGame(s, "liberal", "hitler_executed");
      else advancePresidency(s);
      return s;
    }
    case "playAgain": {
      requirePhase(s, "game_over");
      if (playerId !== s.hostId) throw new RuleError("Only the host can start a new game.");
      return createGame(
        s.seats.map((id) => ({ id, name: s.names[id] })),
        s.hostId,
        rng,
      );
    }
    default:
      throw new RuleError("Unknown move.");
  }
}
