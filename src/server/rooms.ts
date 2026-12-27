import { applyAction } from "@/engine/apply";
import { cryptoRng, type Rng } from "@/engine/rng";
import { createGame, MAX_PLAYERS, MIN_PLAYERS } from "@/engine/setup";
import type { Action, GameState, PlayerView } from "@/engine/types";
import { RuleError } from "@/engine/types";
import { viewFor } from "@/engine/view";
import { hashToken, newToken } from "./identity";
import type { PlayerRow, Room, RoomStatus, Store } from "./store";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface RoomView {
  joined: boolean;
  code: string;
  status: RoomStatus;
  version: number;
  you: { id: string; name: string; isHost: boolean } | null;
  players: { id: string; name: string; isHost: boolean }[];
  game: PlayerView | null;
}

export interface Deps {
  store: Store;
  rng?: Rng;
  broadcast?: (code: string, version: number) => Promise<void>;
  randomId?: () => string;
}

const CODE_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ"; // no I, L or O
const CODE_LENGTH = 5;
// The original plan was 3, but 6 players voting in the same instant can need up to 6 attempts
// (each round of collisions lets exactly one save through), so allow more and back off.
const MAX_RETRIES = 12;
const MAX_NAME = 20;

export function normalizeCode(code: string): string {
  return code.trim().toUpperCase();
}

function newCode(rng: Rng): string {
  let code = "";
  for (let i = 0; i < CODE_LENGTH; i++) code += CODE_LETTERS[rng.int(CODE_LETTERS.length)];
  return code;
}

function cleanName(raw: unknown): string {
  if (typeof raw !== "string") throw new ApiError(400, "Enter a name.");
  const name = raw.replace(/\s+/g, " ").trim();
  if (!name) throw new ApiError(400, "Enter a name.");
  if (name.length > MAX_NAME) throw new ApiError(400, `Names can be up to ${MAX_NAME} characters.`);
  return name;
}

function statusOf(state: GameState | null): RoomStatus {
  if (!state) return "lobby";
  return state.phase === "game_over" ? "finished" : "active";
}

function findPlayer(room: Room, token: string | undefined): PlayerRow | null {
  if (!token) return null;
  const hash = hashToken(token);
  return room.players.find((p) => p.tokenHash === hash) ?? null;
}

async function mustLoad(store: Store, code: string): Promise<Room> {
  const room = await store.loadRoom(normalizeCode(code));
  if (!room) throw new ApiError(404, "No room with that code.");
  return room;
}

function makePlayer(deps: Deps, name: string, isHost: boolean) {
  const token = newToken();
  const player: PlayerRow = {
    id: (deps.randomId ?? (() => crypto.randomUUID()))(),
    name,
    tokenHash: hashToken(token),
    isHost,
    joinedAt: Date.now(),
  };
  return { token, player };
}

/**
 * Loads the room, lets `change` produce the next state, and saves only if nobody else
 * saved in between. On a conflict it waits a moment, reloads and tries again.
 */
async function updateRoom(
  deps: Deps,
  code: string,
  change: (room: Room) => Promise<GameState | null> | GameState | null,
): Promise<Room> {
  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    const room = await mustLoad(deps.store, code);
    const state = await change(room);
    const status = statusOf(state);
    if (await deps.store.saveGame(room.code, room.version, { status, state })) {
      const version = room.version + 1;
      await deps.broadcast?.(room.code, version);
      return { ...room, state, status, version };
    }
    await new Promise((resolve) => setTimeout(resolve, 5 + Math.random() * 25 * (attempt + 1)));
  }
  throw new ApiError(409, "Too many moves arrived at once. Try again.");
}

export async function createRoom(deps: Deps, rawName: unknown) {
  const name = cleanName(rawName);
  const rng = deps.rng ?? cryptoRng;
  const { token, player } = makePlayer(deps, name, true);
  for (let attempt = 0; attempt < 10; attempt++) {
    const code = newCode(rng);
    if (await deps.store.createRoom(code, player)) return { code, token, playerId: player.id };
  }
  throw new ApiError(500, "Could not create a room. Try again.");
}

export async function joinRoom(deps: Deps, rawCode: string, rawName: unknown, token?: string) {
  const room = await mustLoad(deps.store, rawCode);
  const existing = findPlayer(room, token);
  if (existing) return { code: room.code, token: token!, playerId: existing.id };

  const name = cleanName(rawName);
  if (room.status !== "lobby") throw new ApiError(409, "That game has already started, so nobody new can join.");
  if (room.players.length >= MAX_PLAYERS) throw new ApiError(409, "That room is full. A game takes up to 10 players.");
  if (room.players.some((p) => p.name.toLowerCase() === name.toLowerCase())) {
    throw new ApiError(409, "Someone in the room already has that name. Pick a different one.");
  }

  const created = makePlayer(deps, name, false);
  await deps.store.addPlayer(room.code, created.player);
  try {
    // Bump the version so the lobby refreshes. If the game started in the meantime, back out.
    await updateRoom(deps, room.code, (fresh) => {
      if (fresh.status !== "lobby") throw new ApiError(409, "That game has already started, so nobody new can join.");
      if (fresh.players.length > MAX_PLAYERS) throw new ApiError(409, "That room is full. A game takes up to 10 players.");
      return null;
    });
  } catch (err) {
    await deps.store.removePlayer(room.code, created.player.id);
    throw err;
  }
  return { code: room.code, token: created.token, playerId: created.player.id };
}

export type RoomAction = Action | { type: "start" } | { type: "remove"; playerId: string };

export async function performAction(
  deps: Deps,
  rawCode: string,
  token: string | undefined,
  action: unknown,
): Promise<{ version: number }> {
  if (!action || typeof action !== "object" || typeof (action as { type?: unknown }).type !== "string") {
    throw new ApiError(400, "Unknown move.");
  }
  const move = action as RoomAction;
  const rng = deps.rng ?? cryptoRng;

  const identify = (room: Room) => {
    const player = findPlayer(room, token);
    if (!player) throw new ApiError(401, "You are not in this room.");
    return player;
  };

  if (move.type === "remove") {
    const room = await mustLoad(deps.store, rawCode);
    const me = identify(room);
    if (!me.isHost) throw new ApiError(403, "Only the host can remove a player.");
    if (room.status !== "lobby") throw new ApiError(409, "Players can only be removed in the lobby.");
    if (move.playerId === me.id) throw new ApiError(400, "The host cannot be removed.");
    if (!room.players.some((p) => p.id === move.playerId)) throw new ApiError(404, "That player has already left the room.");
    await deps.store.removePlayer(room.code, move.playerId);
    const saved = await updateRoom(deps, room.code, (fresh) => fresh.state);
    return { version: saved.version };
  }

  try {
    const saved = await updateRoom(deps, rawCode, (room) => {
      const me = identify(room);
      if (move.type === "start") {
        if (!me.isHost) throw new ApiError(403, "Only the host can start the game.");
        if (room.state) throw new ApiError(409, "The game has already started.");
        if (room.players.length < MIN_PLAYERS || room.players.length > MAX_PLAYERS) {
          throw new ApiError(409, "A game needs 5 to 10 players.");
        }
        return createGame(
          room.players.map((p) => ({ id: p.id, name: p.name })),
          me.id,
          rng,
        );
      }
      if (!room.state) throw new ApiError(409, "The game has not started yet.");
      return applyAction(room.state, me.id, move, rng);
    });
    return { version: saved.version };
  } catch (err) {
    if (err instanceof RuleError) throw new ApiError(400, err.message);
    throw err;
  }
}

export async function getView(deps: Deps, rawCode: string, token: string | undefined): Promise<RoomView> {
  const room = await mustLoad(deps.store, rawCode);
  const me = findPlayer(room, token);
  const base = { code: room.code, status: room.status, version: room.version };
  if (!me) return { ...base, joined: false, you: null, players: [], game: null };
  const inGame = room.state?.seats.includes(me.id) ?? false;
  return {
    ...base,
    joined: true,
    you: { id: me.id, name: me.name, isHost: me.isHost },
    players: room.players.map((p) => ({ id: p.id, name: p.name, isHost: p.isHost })),
    game: room.state && inGame ? viewFor(room.state, me.id) : null,
  };
}
