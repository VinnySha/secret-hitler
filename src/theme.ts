import type { Policy, Power, Role, Team, WinReason } from "@/engine/types";

// Every player-facing name lives here, so the game can be renamed without touching game logic.
// The engine's internal ids ("liberal", "fascist", "hitler") never appear on screen.
export const theme = {
  title: "Shadow Cabinet",
  tagline: "A hidden-role game for 5 to 10 players, played together on a call.",

  team: { liberal: "Loyalists", fascist: "Conspirators" } satisfies Record<Team, string>,
  party: { liberal: "Loyalist", fascist: "Conspirator" } satisfies Record<Team, string>,
  role: {
    liberal: "Loyalist",
    fascist: "Conspirator",
    hitler: "The Mastermind",
  } satisfies Record<Role, string>,
  policy: { liberal: "Loyalist", fascist: "Conspirator" } satisfies Record<Policy, string>,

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

  winReason: {
    liberal_policies: "Five Loyalist policies were enacted.",
    hitler_executed: "The Mastermind was executed.",
    fascist_policies: "Six Conspirator policies were enacted.",
    hitler_elected: "The Mastermind was elected Chancellor.",
  } satisfies Record<WinReason, string>,
} as const;

export function teamOfRole(role: Role): Team {
  return role === "liberal" ? "liberal" : "fascist";
}
