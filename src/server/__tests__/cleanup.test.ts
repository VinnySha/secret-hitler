import { describe, expect, it } from "vitest";
import { IDLE_DAYS, runCleanup } from "../cleanup";
import { createMemoryStore } from "../memoryStore";
import type { Store } from "../store";

function spyStore() {
  const cutoffs: Date[] = [];
  const store: Store = {
    ...createMemoryStore(),
    countRooms: async () => 5,
    deleteRoomsIdleSince: async (cutoff) => {
      cutoffs.push(cutoff);
      return 2;
    },
  };
  return { store, cutoffs };
}

describe("nightly cleanup", () => {
  it("deletes on Wednesday, only rooms idle for a week", async () => {
    const { store, cutoffs } = spyStore();
    const wednesday = new Date("2026-12-30T09:00:00Z");
    expect(await runCleanup(store, wednesday)).toEqual({ rooms: 5, deleted: 2, cleaned: true });
    expect(cutoffs).toEqual([new Date("2026-12-23T09:00:00Z")]);
    expect(IDLE_DAYS).toBe(7);
  });

  it("only reads on every other day of the week", async () => {
    for (const day of ["27", "28", "29", "31"]) {
      const { store, cutoffs } = spyStore();
      expect(await runCleanup(store, new Date(`2026-12-${day}T09:00:00Z`))).toEqual({ rooms: 5, deleted: 0, cleaned: false });
      expect(cutoffs).toEqual([]);
    }
  });
});
