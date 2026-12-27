import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { GameState } from "@/engine/types";
import type { PlayerRow, Room, RoomStatus, Store } from "./store";

interface GameRecord {
  id: string;
  code: string;
  status: RoomStatus;
  version: number;
  state: GameState | null;
}
interface PlayerRecord {
  id: string;
  name: string;
  token_hash: string;
  is_host: boolean;
  joined_at: string;
}

function toRecord(gameId: string, p: PlayerRow) {
  return {
    id: p.id,
    game_id: gameId,
    name: p.name,
    token_hash: p.tokenHash,
    is_host: p.isHost,
    joined_at: new Date(p.joinedAt).toISOString(),
  };
}

/** Supabase store using the secret key. Server only: the key bypasses row-level security. */
export function createSupabaseStore(url: string, serviceRoleKey: string): Store {
  const db: SupabaseClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  async function gameId(code: string): Promise<string | null> {
    const { data, error } = await db.from("games").select("id").eq("code", code).maybeSingle();
    if (error) throw new Error(error.message);
    return data?.id ?? null;
  }

  return {
    async createRoom(code, host) {
      const { data, error } = await db
        .from("games")
        .insert({ code, status: "lobby", version: 1, state: null })
        .select("id")
        .single();
      if (error) {
        if (error.code === "23505") return false; // code already taken
        throw new Error(error.message);
      }
      const { error: playerError } = await db.from("players").insert(toRecord(data.id, host));
      if (playerError) throw new Error(playerError.message);
      return true;
    },

    async loadRoom(code) {
      const { data: game, error } = await db
        .from("games")
        .select("id, code, status, version, state")
        .eq("code", code)
        .maybeSingle<GameRecord>();
      if (error) throw new Error(error.message);
      if (!game) return null;
      const { data: players, error: playersError } = await db
        .from("players")
        .select("id, name, token_hash, is_host, joined_at")
        .eq("game_id", game.id)
        .order("joined_at", { ascending: true })
        .returns<PlayerRecord[]>();
      if (playersError) throw new Error(playersError.message);
      const room: Room = {
        code: game.code,
        status: game.status,
        version: game.version,
        state: game.state,
        players: (players ?? []).map((p) => ({
          id: p.id,
          name: p.name,
          tokenHash: p.token_hash,
          isHost: p.is_host,
          joinedAt: Date.parse(p.joined_at),
        })),
      };
      return room;
    },

    async addPlayer(code, player) {
      const id = await gameId(code);
      if (!id) throw new Error("Room not found.");
      const { error } = await db.from("players").insert(toRecord(id, player));
      if (error) throw new Error(error.message);
    },

    async removePlayer(code, playerId) {
      const id = await gameId(code);
      if (!id) return;
      const { error } = await db.from("players").delete().eq("game_id", id).eq("id", playerId);
      if (error) throw new Error(error.message);
    },

    async countRooms() {
      const { count, error } = await db.from("games").select("id", { count: "exact", head: true });
      if (error) throw new Error(error.message);
      return count ?? 0;
    },

    async deleteRoomsIdleSince(cutoff) {
      // Players go with their room through the foreign key's "on delete cascade".
      const { data, error } = await db.from("games").delete().lt("updated_at", cutoff.toISOString()).select("id");
      if (error) throw new Error(error.message);
      return data?.length ?? 0;
    },

    async saveGame(code, expectedVersion, update) {
      const { data, error } = await db
        .from("games")
        .update({
          status: update.status,
          state: update.state,
          version: expectedVersion + 1,
          updated_at: new Date().toISOString(),
        })
        .eq("code", code)
        .eq("version", expectedVersion)
        .select("id");
      if (error) throw new Error(error.message);
      return (data?.length ?? 0) === 1;
    },
  };
}
