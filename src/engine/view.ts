import { eligibleChancellors, legalActions } from "./apply";
import { powerBoard, ROLE_TABLE } from "./setup";
import type { GameState, PlayerView, Policy, Role } from "./types";
import { RuleError } from "./types";

function knownRolesFor(s: GameState, playerId: string): Record<string, Role> {
  if (s.phase === "game_over") return { ...s.roles };
  const mine = s.roles[playerId];
  const known: Record<string, Role> = {};
  if (mine === "liberal") return known;
  const hitlerSeesTeam = ROLE_TABLE[s.seats.length].hitlerKnowsFascists;
  for (const id of s.seats) {
    if (id === playerId) continue;
    const role = s.roles[id];
    if (mine === "fascist" && role !== "liberal") known[id] = role;
    if (mine === "hitler" && hitlerSeesTeam && role === "fascist") known[id] = role;
  }
  return known;
}

function handFor(s: GameState, playerId: string): Policy[] | null {
  if (s.phase === "president_discard" && playerId === s.presidentId) return [...s.presidentHand];
  if (
    (s.phase === "chancellor_enact" || s.phase === "veto_requested") &&
    playerId === s.chancellorId
  ) {
    return [...s.chancellorHand];
  }
  return null;
}

/**
 * Everything `playerId` may see. Built by copying allowed fields into a new object,
 * so a field added to GameState later is hidden until it is listed here.
 */
export function viewFor(s: GameState, playerId: string): PlayerView {
  if (!s.seats.includes(playerId)) throw new RuleError("You are not in this game.");
  const voting = s.phase === "voting";
  const actions = legalActions(s, playerId);
  return {
    you: playerId,
    hostId: s.hostId,
    phase: s.phase,
    seats: [...s.seats],
    names: { ...s.names },
    alive: { ...s.alive },
    ready: { ...s.ready },

    liberalEnacted: s.liberalEnacted,
    fascistEnacted: s.fascistEnacted,
    electionTracker: s.electionTracker,
    vetoUnlocked: s.vetoUnlocked,
    drawCount: s.drawPile.length,
    discardCount: s.discardPile.length,
    powers: [...powerBoard(s.seats.length)],

    presidentId: s.presidentId,
    chancellorId: s.chancellorId,
    lastElected: s.lastElected ? { ...s.lastElected } : null,
    eligibleChancellors: s.phase === "nomination" ? eligibleChancellors(s) : [],
    confirmedNotHitler: [...s.confirmedNotHitler],
    investigated: [...s.investigated],

    voted: voting ? Object.keys(s.votes) : [],
    yourVote: voting && playerId in s.votes ? s.votes[playerId] : null,

    yourRole: s.roles[playerId],
    knownRoles: knownRolesFor(s, playerId),
    hand: handFor(s, playerId),
    canRequestVeto: actions.some((a) => a.type === "requestVeto"),
    powerResolved: s.powerResolved,
    privateNotes: structuredClone(s.privateNotes[playerId] ?? []),
    actions,

    log: structuredClone(s.log),
    result: s.result ? { ...s.result } : null,
  };
}
