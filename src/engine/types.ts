export type Team = "liberal" | "fascist";
export type Role = "liberal" | "fascist" | "hitler";
export type Policy = "liberal" | "fascist";
export type Power = "investigate" | "special_election" | "peek" | "execute";

export type Phase =
  | "role_reveal"
  | "pick_first_president"
  | "nomination"
  | "voting"
  | "president_discard"
  | "chancellor_enact"
  | "veto_requested"
  | "power_peek"
  | "power_investigate"
  | "power_special_election"
  | "power_execute"
  | "game_over";

export type PrivateNote =
  | { kind: "peek"; cards: Policy[] }
  | { kind: "investigation"; targetId: string; party: Team };

export type PublicEvent =
  | { type: "first_president"; presidentId: string }
  | { type: "nominated"; presidentId: string; chancellorId: string }
  | {
      type: "vote_result";
      presidentId: string;
      chancellorId: string;
      votes: Record<string, boolean>;
      passed: boolean;
    }
  | { type: "policy_enacted"; policy: Policy; forced: boolean }
  | { type: "veto_requested"; chancellorId: string }
  | { type: "veto_agreed"; presidentId: string }
  | { type: "veto_refused"; presidentId: string }
  | { type: "reshuffled" }
  | { type: "peeked"; presidentId: string }
  | { type: "investigated"; presidentId: string; targetId: string }
  | { type: "special_election"; presidentId: string; targetId: string }
  | { type: "executed"; presidentId: string; targetId: string };

export type WinReason =
  | "liberal_policies"
  | "hitler_executed"
  | "fascist_policies"
  | "hitler_elected";

export interface GameState {
  phase: Phase;
  hostId: string;
  seats: string[]; // player ids in turn order
  names: Record<string, string>;
  roles: Record<string, Role>; // secret
  alive: Record<string, boolean>;
  ready: Record<string, boolean>; // role reveal acknowledgements

  drawPile: Policy[]; // secret, index 0 is the top
  discardPile: Policy[]; // secret
  liberalEnacted: number;
  fascistEnacted: number;
  electionTracker: number; // 0 to 3
  vetoUnlocked: boolean;

  presidentId: string | null; // current candidate or sitting President
  chancellorId: string | null; // nominee or sitting Chancellor
  lastElected: { presidentId: string; chancellorId: string } | null;
  returnSeatAfterSpecial: number | null; // seat to resume from after a special election

  votes: Record<string, boolean>; // secret until every living player has voted
  presidentHand: Policy[]; // secret, 3 cards
  chancellorHand: Policy[]; // secret, 2 cards
  vetoRefused: boolean; // true once the President refuses this session
  powerResolved: boolean; // investigate: target chosen, waiting for Done

  investigated: string[]; // players already investigated
  privateNotes: Record<string, PrivateNote[]>; // per player: peek and investigation results
  confirmedNotHitler: string[];

  log: PublicEvent[];
  result: { winner: Team; reason: WinReason } | null;
}

export type Action =
  | { type: "ready" }
  | { type: "continue" }
  | { type: "nominate"; playerId: string }
  | { type: "vote"; yes: boolean }
  | { type: "discard"; index: number }
  | { type: "enact"; index: number }
  | { type: "requestVeto" }
  | { type: "answerVeto"; agree: boolean }
  | { type: "done" }
  | { type: "investigate"; playerId: string }
  | { type: "chooseNextPresident"; playerId: string }
  | { type: "execute"; playerId: string }
  | { type: "playAgain" };

/** Everything one player is allowed to see. Built by viewFor, never by deleting from GameState. */
export interface PlayerView {
  you: string;
  hostId: string;
  phase: Phase;
  seats: string[];
  names: Record<string, string>;
  alive: Record<string, boolean>;
  ready: Record<string, boolean>;

  liberalEnacted: number;
  fascistEnacted: number;
  electionTracker: number;
  vetoUnlocked: boolean;
  drawCount: number;
  discardCount: number;
  powers: (Power | null)[]; // power on each of the 6 Fascist slots

  presidentId: string | null;
  chancellorId: string | null;
  lastElected: { presidentId: string; chancellorId: string } | null;
  eligibleChancellors: string[];
  confirmedNotHitler: string[];
  investigated: string[];

  voted: string[]; // who has voted so far, during the vote
  yourVote: boolean | null;

  yourRole: Role;
  knownRoles: Record<string, Role>; // teammates you may know; everyone at game over
  hand: Policy[] | null; // only for the player currently holding cards
  canRequestVeto: boolean;
  powerResolved: boolean;
  privateNotes: PrivateNote[];
  actions: Action[]; // moves this player may make right now

  log: PublicEvent[];
  result: { winner: Team; reason: WinReason } | null;
}

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleError";
  }
}
