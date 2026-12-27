# Shadow Cabinet: game rules and build plan

Dec 26, 2026 · @Vineet Sharma

## Overview

Shadow Cabinet (working title) is a private, real-time hidden-role web game for 5 to 10 players, tuned for 6. Everyone plays on their own phone or laptop while talking on a video call. The mechanics are the standard rules of the social-deduction game the group already plays. The name, visual design and all in-app text are original, so nothing is copied from the published game’s board, cards or rulebook.

This document is the spec for the build. Section 2 is the complete rule set the engine must enforce. Sections 3 to 7 cover screens, architecture, data, engine design and deployment. Section 8 is the build order.

| Decision | Choice |
| --- | --- |
| Players | 5 to 10, default 6 |
| Roles at 6 | 4 Liberals, 1 Fascist, 1 Hitler |
| Policy deck | 6 Liberal, 11 Fascist |
| Liberal win | 5 Liberal policies, or Hitler is executed |
| Fascist win | 6 Fascist policies, or Hitler is elected Chancellor after 3 Fascist policies |
| Powers | Standard board for the player count (at 6: peek, execute, execute plus veto) |
| Election tracker | On: 3 failed governments in a row enacts the top card |
| Reshuffle | Fewer than 3 cards left: shuffle leftovers and discards together |
| Discussion | On the video call, no in-app chat in version 1 |
| Hosting | Next.js on Vercel Hobby, Supabase free tier for state and realtime |
| Accounts | None. Join with a room code and a name |

## Game rules

The engine enforces every rule in this section. Nothing here is left to the honor system except what players say out loud.

### Roles

| Players | Liberals | Fascists | Hitler | Hitler knows the Fascists |
| --- | --- | --- | --- | --- |
| 5 | 3 | 1 | 1 | Yes |
| 6 | 4 | 1 | 1 | Yes |
| 7 | 4 | 2 | 1 | No |
| 8 | 5 | 2 | 1 | No |
| 9 | 5 | 3 | 1 | No |
| 10 | 6 | 3 | 1 | No |

- Roles are dealt at random by the server when the host starts the game.
- Liberals see only their own role.
- Fascists always see every other Fascist and who Hitler is.
- Hitler sees the Fascist at 5 or 6 players, and sees nobody at 7 or more.
- Hitler is on the Fascist team. Any loyalty check on Hitler shows Fascist, never Hitler.

### Deck

- 17 policy cards: 6 Liberal and 11 Fascist, shuffled face down into a draw pile.
- Discarded cards go face down into a discard pile. Enacted cards stay on the board and never return.
- Reshuffle: after any policy is enacted or vetoed, if the draw pile holds fewer than 3 cards, shuffle the draw pile and discard pile together into a new draw pile. This happens before any power resolves.
- Draw and discard pile sizes are public. Their contents are not.

### Round flow

1. **Presidency.** The presidency moves one seat clockwise each round, skipping dead players. The first President is picked at random.
2. **Nomination.** The President nominates any eligible living player as Chancellor.
3. **Vote.** Every living player, including the two candidates, votes yes or no in secret. Votes are revealed together once all are in. The government is elected only if yes votes are strictly more than half of living players. A tie fails.
4. **If the vote fails.** The election tracker goes up by 1 and the presidency moves to the next seat. The failed President does not nominate again.
5. **If the vote passes.** The pair becomes the sitting government. If 3 or more Fascist policies are on the board and the new Chancellor is Hitler, the Fascists win immediately. Otherwise the table learns that this Chancellor is not Hitler.
6. **Legislative session.** The President draws the top 3 cards, privately discards 1, and passes 2 to the Chancellor. The Chancellor privately discards 1 and enacts the other. Neither discard is ever shown. Players may lie about what they saw.
7. **Executive action.** If the enacted card is a Fascist policy that grants a power, the President must use it before the next round. Then the election tracker resets to 0 and the next round begins.

### Chancellor eligibility

- The last elected President and the last elected Chancellor cannot be nominated as Chancellor.
- When 5 or fewer players are alive, only the last elected Chancellor is blocked.
- Limits come from the last government that was elected, not the last one nominated.
- Limits apply only to the Chancellor seat. Anyone alive can be President.
- Dead players and the President themself cannot be nominated.

### Election tracker

- One counter for the whole table, from 0 to 3. It counts failed governments in a row across different Presidents.
- It goes up by 1 on a failed vote and on an agreed veto.
- At 3, the top card of the draw pile is enacted at once. Its power, if any, is skipped. Term limits are cleared, so anyone can be the next Chancellor. The tracker returns to 0.
- A forced policy counts toward win totals and toward unlocking the Hitler rule and veto.
- The tracker returns to 0 whenever any policy is enacted.

### Presidential powers

Powers trigger only when a government enacts the Fascist policy in that slot. Each is used once, by the President who enacted it.

| Fascist policy | 5 or 6 players | 7 or 8 players | 9 or 10 players |
| --- | --- | --- | --- |
| 1st | None | None | Investigate |
| 2nd | None | Investigate | Investigate |
| 3rd | Peek | Special election | Special election |
| 4th | Execute | Execute | Execute |
| 5th | Execute, veto unlocks | Execute, veto unlocks | Execute, veto unlocks |
| 6th | Fascists win | Fascists win | Fascists win |

- **Peek.** The President privately sees the top 3 cards of the draw pile, in order. The cards stay where they are.
- **Investigate.** The President picks another living player and privately learns their party, Liberal or Fascist. No player can be investigated twice in one game.
- **Special election.** The President picks any other living player to be the next President. After that one round, the presidency returns to the seat after the President who called it. Chancellor term limits still apply.
- **Execute.** The President picks another living player, who is removed from the game. If that player is Hitler, the Liberals win at once. Otherwise the dead player’s role stays hidden. Dead players cannot vote, hold office or be targeted.

### Veto

- Unlocked for the rest of the game once 5 Fascist policies are on the board.
- After receiving 2 cards, the Chancellor may propose a veto instead of enacting.
- If the President agrees, both cards are discarded, no policy is enacted, and the election tracker goes up by 1.
- If the President refuses, the Chancellor must enact one of the 2 cards.

### Winning

| Team | Wins when |
| --- | --- |
| Liberals | 5 Liberal policies are enacted, or Hitler is executed |
| Fascists | 6 Fascist policies are enacted, or Hitler is elected Chancellor with 3 or more Fascist policies on the board |

The game ends the moment any condition is met, including on a forced policy. All roles are then revealed.

## Player experience

The app is one page per room that changes with the game phase. It must work on a phone held in one hand, with large tap targets and no hover-only controls.

### Visual direction

All art, colors, icons, card designs and wording are made for this project. Team labels, role names and the title live in one theme file so they can be renamed without touching game logic.

### Screens

| Screen | What the player sees and does |
| --- | --- |
| Home | Create a room or enter a room code and a display name |
| Lobby | Room code and share link, list of joined players, host-only Start button (enabled at 5 to 10 players, with a note when the count is not 6), host can remove a player |
| Role reveal | A face-down card the player taps to flip. Shows role, team and any teammates they are allowed to know. Each player taps Ready |
| First President | A spinner cycles through player names and lands on the first President. The server picks the result; the spin is only animation |
| Table | The main game view, described below |
| Game over | Winning team, the reason, every player’s role, and a Play again button that deals new roles to the same room |

### Table view

Always visible:

- Seats in turn order with names, President and Chancellor badges, dead markers and a marker on players who are blocked from Chancellor this round.
- Liberal track with 5 slots and Fascist track with 6 slots. Fascist slots show the power icon for the current player count.
- Election tracker, draw pile count and discard pile count.
- A short public log: who nominated whom, how each player voted, which policy was enacted, who was executed.
- A role button. Press and hold shows the player’s role and known teammates; releasing hides it again. Nothing secret is on screen by default, so an accidental screen share leaks nothing.

The action panel at the bottom changes by phase:

| Phase | Acting player sees | Everyone else sees |
| --- | --- | --- |
| Nomination | President: list of eligible players to tap | Waiting for the President |
| Vote | Yes and No buttons | Who has voted, not how, until all votes are in |
| President’s cards | 3 cards, tap one to discard | President is choosing |
| Chancellor’s cards | 2 cards, tap one to enact. Veto button once unlocked | Chancellor is choosing |
| Veto request | President: Agree or Refuse | Veto requested |
| Peek | President: the top 3 cards, then Done | President is looking at the deck |
| Investigate | President: pick a player, then see their party | Who is being investigated, not the result |
| Special election | President: pick the next President | Waiting for the President |
| Execute | President: pick a player, then confirm | Waiting for the President |

### Behavior

- No timers. The table talks on the call and moves at its own pace.
- Refreshing the page or reopening the link returns the player to their seat mid-game.
- Dead players keep the public table view only.
- The app never shows discarded cards, a non-Hitler dead player’s role, or an investigation result to anyone but the President who ran it.

## Architecture

The server is the only thing that knows the full game state. Browsers send moves, get told when something changed, and fetch a view filtered for their own seat.

| Piece | Job |
| --- | --- |
| Next.js (App Router, TypeScript) on Vercel Hobby | Pages, plus route handlers that run as serverless functions |
| Game engine (plain TypeScript, no framework) | Validates and applies every move. Shared by the server and the tests |
| Supabase Postgres | Stores each room and its full state, including roles and deck order |
| Supabase Realtime | Tells every browser in a room that the state changed |

### How a move travels

1. The browser sends `POST /api/games/{code}/action` with the move. The player’s token rides along in a cookie.
2. The function loads the room, identifies the player from the token, and asks the engine whether the move is legal for that player in the current phase.
3. The engine returns the new state. The function saves it only if the room’s version number is unchanged, then increments the version.
4. The function sends a Realtime broadcast on channel `game:{code}` containing only the new version number.
5. Each browser hears the broadcast and calls `GET /api/games/{code}/view`. The server returns the state filtered for that player.

### Why it is built this way

- **Serverless functions cannot hold a connection open.** Vercel functions answer one request and stop, so the live channel has to come from elsewhere. Browsers connect straight to Supabase Realtime for it.
- **Secrets never reach a browser that should not have them.** Browsers never read the database. Row-level security is on for every table with no policies for the public key, so only the server’s secret key can read or write. The broadcast carries a version number and nothing else.
- **One place for the rules.** Every move goes through the same engine function, so there is no client-side rule to bypass.

### Details

- **Identity.** No accounts. Joining a room creates a random token, set as an httpOnly cookie. The database stores only its hash. The same cookie restores the seat after a refresh.
- **Randomness.** Role dealing, shuffles and the first President use the server’s cryptographic random source. The client never supplies random values.
- **Simultaneous moves.** Six people can vote in the same second. A save that finds the version changed reloads the room and retries, up to 3 times.
- **Missed messages.** Each browser also re-fetches its view every 5 seconds and whenever the tab regains focus, and skips the update if the version is unchanged.
- **Room codes.** 5 uppercase letters, avoiding look-alike characters. Rooms older than 24 hours can be deleted by a cleanup query.

During the build, check the current Supabase docs for the server-side broadcast call and free-tier limits, and the Vercel docs for Hobby function limits. Both change over time.

## Data model

Two tables hold everything. The full game state is one JSON document per room, because browsers never query the tables and the engine always needs the whole state.

| Table | Columns | Notes |
| --- | --- | --- |
| `games` | `id` uuid, `code` text unique, `status` text, `version` int, `state` jsonb, `created_at`, `updated_at` | `status` is lobby, active or finished. `state` includes secrets |
| `players` | `id` uuid, `game_id` uuid, `name` text, `seat` int, `token_hash` text, `is_host` bool, `joined_at` | One row per person in a room. `seat` is assigned at random when the game starts |

Row-level security is enabled on both tables with no policies, so the public key can read nothing.

### State shape

```ts
type Team = 'liberal' | 'fascist';
type Role = 'liberal' | 'fascist' | 'hitler';
type Policy = 'liberal' | 'fascist';

type Phase =
  | 'role_reveal' | 'pick_first_president'
  | 'nomination' | 'voting'
  | 'president_discard' | 'chancellor_enact' | 'veto_requested'
  | 'power_peek' | 'power_investigate' | 'power_special_election' | 'power_execute'
  | 'game_over';

interface GameState {
  phase: Phase;
  seats: string[];                      // player ids in turn order
  roles: Record<string, Role>;          // secret
  alive: Record<string, boolean>;
  ready: Record<string, boolean>;       // role reveal acknowledgements

  drawPile: Policy[];                   // secret, index 0 is the top
  discardPile: Policy[];                // secret
  liberalEnacted: number;
  fascistEnacted: number;
  electionTracker: number;              // 0 to 3
  vetoUnlocked: boolean;

  presidentId: string | null;           // current candidate or sitting President
  chancellorId: string | null;          // nominee or sitting Chancellor
  lastElected: { presidentId: string; chancellorId: string } | null;
  returnSeatAfterSpecial: number | null; // seat to resume from after a special election

  votes: Record<string, boolean>;       // secret until every living player has voted
  presidentHand: Policy[];              // secret, 3 cards
  chancellorHand: Policy[];             // secret, 2 cards
  vetoRefused: boolean;                 // true once the President refuses this session

  investigated: string[];               // players already investigated
  privateNotes: Record<string, PrivateNote[]>; // per player: peek and investigation results
  confirmedNotHitler: string[];

  log: PublicEvent[];
  result: { winner: Team; reason: string } | null;
}
```

Invariant the tests must hold at every step: `drawPile + discardPile + presidentHand + chancellorHand + enacted` always totals 6 Liberal and 11 Fascist cards.

## Game engine

The engine is two pure functions with no database, network or framework code, so the whole rule set can be tested in milliseconds.

```ts
applyAction(state: GameState, playerId: string, action: Action, rng: Rng): GameState  // throws RuleError if illegal
viewFor(state: GameState, playerId: string): PlayerView                               // strips everything this player may not see
```

### Phases and actions

| Phase | Who acts | Action | Leads to |
| --- | --- | --- | --- |
| `role_reveal` | Every player | `ready` | `pick_first_president` once all are ready |
| `pick_first_president` | Server | Random seat chosen when the phase starts; clients animate, host taps Continue | `nomination` |
| `nomination` | President | `nominate(playerId)` | `voting` |
| `voting` | Every living player | `vote(yes or no)` | Fail: tracker up, next President, or forced policy at 3. Pass: Hitler check, then `president_discard` |
| `president_discard` | President | `discard(index)` | `chancellor_enact` |
| `chancellor_enact` | Chancellor | `enact(index)` or `requestVeto` | Enact: win check, reshuffle check, then a power phase or `nomination`. Veto: `veto_requested` |
| `veto_requested` | President | `answerVeto(agree or refuse)` | Agree: discard both, tracker up, `nomination` or forced policy. Refuse: back to `chancellor_enact` with veto disabled |
| `power_peek` | President | `done` | `nomination` |
| `power_investigate` | President | `investigate(playerId)`, then `done` | `nomination` |
| `power_special_election` | President | `chooseNextPresident(playerId)` | `nomination` with that player as President |
| `power_execute` | President | `execute(playerId)` | `game_over` if Hitler, else `nomination` |
| `game_over` | Host | `playAgain` | `role_reveal` with new roles and a fresh deck |

Lobby actions (`createGame`, `joinGame`, `removePlayer`, `startGame`) run in the route handlers before a `GameState` exists.

### Order of checks after a policy is enacted

1. Add the card to its track.
2. Check the win totals: 5 Liberal or 6 Fascist ends the game.
3. Unlock veto if this was the 5th Fascist policy.
4. Reset the election tracker to 0.
5. Reshuffle if the draw pile has fewer than 3 cards.
6. If a government enacted a Fascist policy with a power, enter that power phase. A forced policy skips this step and clears term limits.
7. Otherwise advance the presidency and enter `nomination`.

### What each player’s view contains

| Information | Who receives it |
| --- | --- |
| Seats, names, alive or dead, badges, tracks, tracker, pile counts, log | Everyone |
| Own role | That player |
| Teammates’ roles | Fascists always. Hitler only at 5 or 6 players |
| Who has voted | Everyone, during the vote |
| How each player voted | Everyone, after the last vote is in |
| President’s 3 cards | The President, during `president_discard` |
| Chancellor’s 2 cards | The Chancellor, during `chancellor_enact` and `veto_requested` |
| Peek result, investigation result | The President who used the power, kept in their private notes |
| Draw pile order, discard pile contents | Nobody |
| All roles | Everyone, at `game_over` |

`viewFor` builds the view by copying allowed fields into a new object. It never starts from the full state and deletes fields, so a field added later is hidden by default.

## Project structure, testing and deployment

### Structure

```
src/
  engine/              pure game logic, no imports from Next.js or Supabase
    types.ts           GameState, Action, PlayerView
    setup.ts           role table, deck, power table by player count
    apply.ts           applyAction
    view.ts            viewFor
    rng.ts             seedable random source for tests, crypto source for production
    __tests__/
  server/
    db.ts              Supabase client using the secret key, server only
    rooms.ts           load, save with version check, retry
    identity.ts        token cookie, hashing
    broadcast.ts       send the version ping
  app/
    page.tsx                         home: create or join
    g/[code]/page.tsx                the room
    api/games/route.ts               POST create
    api/games/[code]/join/route.ts   POST join
    api/games/[code]/action/route.ts POST move
    api/games/[code]/view/route.ts   GET filtered view
  components/          Lobby, RoleCard, Spinner, Table, Tracks, ActionPanel, GameOver
  theme.ts             title, team and role labels, colors
supabase/migrations/   SQL for the two tables and row-level security
```

### Testing

- **Rule tests (Vitest).** One test per rule in section 2, driven with a seeded random source so decks and roles are fixed.
- **Scripted games.** Full games played move by move for 5, 6, 7 and 9 players, covering each win condition, a forced policy, a veto, a special election and a reshuffle.
- **Random games.** Thousands of games where every move is a random legal one. Each step checks the card-count invariant, that exactly one phase actor exists, and that the game always ends.
- **View tests.** For every phase, assert that `viewFor` for a Liberal contains no other player’s role, no deck contents and no hand that is not theirs.
- **Dev seats page.** A development-only page that shows all 6 seats side by side in one browser, so one person can play a whole game alone.

### Deployment

1. Create a Supabase project on the free tier and run the migration.
2. Create the GitHub repo and import it into Vercel on the Hobby plan.
3. Set environment variables in Vercel: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` (browser, used only for the Realtime channel) and `SUPABASE_SERVICE_ROLE_KEY` (server only, never prefixed with `NEXT_PUBLIC_`).
4. Deploy and play a full game on the `vercel.app` address.
5. Add the subdomain in the Vercel project’s domain settings, then create the CNAME record Vercel shows at the domain’s DNS provider.

Things to know about the free tiers:

- Vercel Hobby is for personal, non-commercial projects, which fits a family game.
- Supabase may pause a free project after a stretch with no activity. Open the dashboard before game night and restore it if needed.

## Build order

Each step ends with something that runs, so problems show up early. Build the engine before any screen.

1. **Repo setup.** Next.js with TypeScript, Vitest, linting, and this document saved as `PLAN.md`.
2. **Engine setup.** Types, role table, deck, power table, seedable random source. Tests for dealing roles at every player count.
3. **Engine round flow.** Nomination, eligibility, voting, election tracker, forced policy, legislative session, reshuffle. Rule tests for each.
4. **Engine powers and endings.** Peek, investigate, special election, execute, veto, all four win conditions. Scripted and random game tests pass.
5. **Views.** `viewFor` and its leak tests.
6. **Database and API.** Migration, room load and save with version check, identity cookie, the four routes. Test with scripted HTTP calls.
7. **Lobby.** Create, join, player list, start. Realtime ping and the polling fallback working across two browsers.
8. **Table screens.** Role reveal, spinner, table view, action panel for every phase, game over, play again. Use the dev seats page to play full games.
9. **Polish.** Original card and board art, animations, phone layout pass, reconnect handling, error messages.
10. **Deploy.** Vercel, environment variables, subdomain, then a real game with all six players.

### Open decisions

- [ ] Final name for the game and the subdomain
- [ ] Visual theme and color palette
- [ ] Seat order: random at start (planned) or the order players joined
- [ ] Whether dead players may see all roles while they watch (planned: no, since they are still on the call)
- [ ] What happens if a player drops for good mid-game (planned: host can end the game; no bots or seat takeover in version 1)
