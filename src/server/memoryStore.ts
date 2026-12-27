import type { Room, Store } from "./store";

/** In-process store for local play and tests. Lives on globalThis so dev reloads keep the rooms. */
export function createMemoryStore(rooms = new Map<string, Room>()): Store {
  return {
    async createRoom(code, host) {
      if (rooms.has(code)) return false;
      rooms.set(code, { code, status: "lobby", version: 1, state: null, players: [{ ...host }] });
      return true;
    },
    async loadRoom(code) {
      const room = rooms.get(code);
      return room ? structuredClone(room) : null;
    },
    async addPlayer(code, player) {
      rooms.get(code)?.players.push({ ...player });
    },
    async countRooms() {
      return rooms.size;
    },
    // In-memory rooms carry no timestamps and vanish when the process restarts, so there is nothing to clean.
    async deleteRoomsIdleSince() {
      return 0;
    },
    async removePlayer(code, playerId) {
      const room = rooms.get(code);
      if (room) room.players = room.players.filter((p) => p.id !== playerId);
    },
    async saveGame(code, expectedVersion, update) {
      const room = rooms.get(code);
      if (!room || room.version !== expectedVersion) return false;
      room.status = update.status;
      room.state = structuredClone(update.state);
      room.version = expectedVersion + 1;
      return true;
    },
  };
}

const globalRooms = globalThis as unknown as { __shadowCabinetRooms?: Map<string, Room> };

export function sharedMemoryStore(): Store {
  globalRooms.__shadowCabinetRooms ??= new Map();
  return createMemoryStore(globalRooms.__shadowCabinetRooms);
}
