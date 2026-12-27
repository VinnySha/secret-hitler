import type { Store } from "./store";

/** Rooms untouched for this long are deleted. A game in progress is touched on every move, so it is never close. */
export const IDLE_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const WEDNESDAY = 3;

/**
 * The scheduled job. It runs every night so the hosted database always sees activity,
 * but it only deletes on Wednesdays, well away from weekend game nights.
 */
export async function runCleanup(store: Store, now: Date) {
  const rooms = await store.countRooms();
  if (now.getUTCDay() !== WEDNESDAY) return { rooms, deleted: 0, cleaned: false };
  const deleted = await store.deleteRoomsIdleSince(new Date(now.getTime() - IDLE_DAYS * DAY_MS));
  return { rooms, deleted, cleaned: true };
}
