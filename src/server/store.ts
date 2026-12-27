import type { GameState } from "@/engine/types";

export type RoomStatus = "lobby" | "active" | "finished";

export interface PlayerRow {
  id: string;
  name: string;
  tokenHash: string;
  isHost: boolean;
  joinedAt: number;
}

export interface Room {
  code: string;
  status: RoomStatus;
  version: number;
  state: GameState | null;
  players: PlayerRow[];
}

/** Where rooms live. Supabase in production, memory for local play and tests. */
export interface Store {
  /** False if the code is already taken. */
  createRoom(code: string, host: PlayerRow): Promise<boolean>;
  loadRoom(code: string): Promise<Room | null>;
  addPlayer(code: string, player: PlayerRow): Promise<void>;
  removePlayer(code: string, playerId: string): Promise<void>;
  /** Saves only if the room is still at `expectedVersion`, then sets version to expectedVersion + 1. */
  saveGame(
    code: string,
    expectedVersion: number,
    update: { status: RoomStatus; state: GameState | null },
  ): Promise<boolean>;
  /** How many rooms exist. Also the daily read that keeps a hosted database from going idle. */
  countRooms(): Promise<number>;
  /** Deletes rooms (and their players) not changed since `cutoff`. Returns how many were deleted. */
  deleteRoomsIdleSince(cutoff: Date): Promise<number>;
}
