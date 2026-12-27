import type { Policy, Power, Role, Team, WinReason } from "@/engine/types";

// Every player-facing name lives here, so the game can be renamed without touching game logic.
export const theme = {
  title: "Cryptic Cuzzy",
  tagline: "A hidden-role game for 5 to 10 players, played together on a call.",

  team: { liberal: "Liberals", fascist: "Fascists" } satisfies Record<Team, string>,
  party: { liberal: "Liberal", fascist: "Fascist" } satisfies Record<Team, string>,
  /** Role names as a card title. */
  role: {
    liberal: "Liberal",
    fascist: "Fascist",
    hitler: "The Cryptic",
  } satisfies Record<Role, string>,
  /** Role names inside a sentence: "Dev is …". */
  roleInSentence: {
    liberal: "a Liberal",
    fascist: "a Fascist",
    hitler: "the Cryptic",
  } satisfies Record<Role, string>,
  policy: { liberal: "Liberal", fascist: "Fascist" } satisfies Record<Policy, string>,

  president: "President",
  chancellor: "Chancellor",

  power: {
    peek: "Peek",
    investigate: "Investigate",
    special_election: "Special election",
    execute: "Execution",
  } satisfies Record<Power, string>,
  powerIcon: {
    peek: "◉",
    investigate: "⌕",
    special_election: "⇄",
    execute: "✕",
  } satisfies Record<Power, string>,
  powerHelp: {
    peek: "The President who enacts this policy privately looks at the top three cards of the draw pile. The cards stay where they are.",
    investigate:
      "The President who enacts this policy picks another player and privately learns their party: Liberal or Fascist. The Cryptic shows as Fascist. Nobody can be investigated twice.",
    special_election:
      "The President who enacts this policy picks any other player to be the next President. After that one round, the presidency returns to the seat after the President who called it.",
    execute:
      "The President who enacts this policy must execute another player, who is out of the game. If that player is the Cryptic, the Liberals win at once. Otherwise their role stays hidden.",
  } satisfies Record<Power, string>,
  vetoHelp:
    "Veto also unlocks for the rest of the game: the Chancellor may ask to throw away both cards. If the President agrees, nothing is enacted and the failed-vote counter goes up by one.",
  fascistWinHelp: "The sixth Fascist policy wins the game for the Fascists.",
  liberalWinHelp: "The fifth Liberal policy wins the game for the Liberals.",
  crypticRule: "If the Cryptic is elected Chancellor, the Fascists win",

  winReason: {
    liberal_policies: "Five Liberal policies were enacted.",
    hitler_executed: "The Cryptic was executed.",
    fascist_policies: "Six Fascist policies were enacted.",
    hitler_elected: "The Cryptic was elected Chancellor.",
  } satisfies Record<WinReason, string>,
} as const;

export function teamOfRole(role: Role): Team {
  return role === "liberal" ? "liberal" : "fascist";
}
