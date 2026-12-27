import { describe, expect, it } from "vitest";
import { seededRng } from "@/engine/rng";
import { hashToken } from "../identity";
import { createMemoryStore } from "../memoryStore";
import { createRoom, getView, joinRoom, performAction, type Deps } from "../rooms";

function setup(seed = 1) {
  const pings: number[] = [];
  const store = createMemoryStore();
  const deps: Deps = { store, rng: seededRng(seed), broadcast: async (_c, v) => void pings.push(v) };
  return { deps, store, pings };
}

async function lobby(deps: Deps, players: number) {
  const host = await createRoom(deps, "Host");
  const tokens = [host.token];
  for (let i = 1; i < players; i++) tokens.push((await joinRoom(deps, host.code, `Guest ${i}`)).token);
  return { code: host.code, tokens };
}

describe("rooms", () => {
  it("creates a room with a 5-letter code and stores only the token hash", async () => {
    const { deps, store } = setup();
    const { code, token } = await createRoom(deps, "  Ada  ");
    expect(code).toMatch(/^[ABCDEFGHJKMNPQRSTUVWXYZ]{5}$/);
    const room = (await store.loadRoom(code))!;
    expect(room.players[0]).toMatchObject({ name: "Ada", isHost: true, tokenHash: hashToken(token) });
    expect(JSON.stringify(room)).not.toContain(token);
  });

  it("joins by code in any case, and the same token gets the same seat back", async () => {
    const { deps } = setup();
    const { code } = await createRoom(deps, "Ada");
    const first = await joinRoom(deps, code.toLowerCase(), "Bram");
    const again = await joinRoom(deps, code, "Someone else", first.token);
    expect(again.playerId).toBe(first.playerId);
    const view = await getView(deps, code, first.token);
    expect(view.players.map((p) => p.name)).toEqual(["Ada", "Bram"]);
    expect(view.you).toMatchObject({ name: "Bram", isHost: false });
  });

  it("rejects bad names, duplicate names, unknown rooms and an 11th player", async () => {
    const { deps } = setup();
    const { code } = await createRoom(deps, "Ada");
    await expect(joinRoom(deps, code, "")).rejects.toThrow();
    await expect(joinRoom(deps, code, "ada")).rejects.toThrow();
    await expect(joinRoom(deps, code, "x".repeat(21))).rejects.toThrow();
    await expect(joinRoom(deps, "ZZZZZ", "Bram")).rejects.toMatchObject({ status: 404 });
    for (let i = 1; i < 10; i++) await joinRoom(deps, code, `Guest ${i}`);
    await expect(joinRoom(deps, code, "Late")).rejects.toMatchObject({ status: 409 });
  });

  it("someone without a token sees that the room exists and nothing else", async () => {
    const { deps } = setup();
    const { code, tokens } = await lobby(deps, 5);
    await performAction(deps, code, tokens[0], { type: "start" });
    for (const token of [undefined, "wrong"]) {
      const view = await getView(deps, code, token);
      expect(view).toMatchObject({ joined: false, you: null, players: [], game: null, status: "active" });
    }
    await expect(performAction(deps, code, "wrong", { type: "ready" })).rejects.toMatchObject({ status: 401 });
  });

  it("only the host starts, and only with 5 to 10 players", async () => {
    const { deps } = setup();
    const { code, tokens } = await lobby(deps, 4);
    await expect(performAction(deps, code, tokens[0], { type: "start" })).rejects.toMatchObject({ status: 409 });
    tokens.push((await joinRoom(deps, code, "Fifth")).token);
    await expect(performAction(deps, code, tokens[1], { type: "start" })).rejects.toMatchObject({ status: 403 });
    await performAction(deps, code, tokens[0], { type: "start" });
    const view = await getView(deps, code, tokens[2]);
    expect(view.status).toBe("active");
    expect(view.game?.phase).toBe("role_reveal");
    await expect(joinRoom(deps, code, "Late")).rejects.toMatchObject({ status: 409 });
    await expect(performAction(deps, code, tokens[0], { type: "start" })).rejects.toMatchObject({ status: 409 });
  });

  it("the host can remove a player in the lobby", async () => {
    const { deps } = setup();
    const { code, tokens } = await lobby(deps, 3);
    const guest = (await getView(deps, code, tokens[1])).you!;
    await expect(performAction(deps, code, tokens[1], { type: "remove", playerId: guest.id })).rejects.toMatchObject({ status: 403 });
    await performAction(deps, code, tokens[0], { type: "remove", playerId: guest.id });
    expect((await getView(deps, code, tokens[1])).joined).toBe(false);
    expect((await getView(deps, code, tokens[0])).players).toHaveLength(2);
  });

  it("bumps the version and pings on every change", async () => {
    const { deps, pings } = setup();
    const { code, tokens } = await lobby(deps, 5);
    const before = (await getView(deps, code, tokens[0])).version;
    const { version } = await performAction(deps, code, tokens[0], { type: "start" });
    expect(version).toBe(before + 1);
    expect(pings.at(-1)).toBe(version);
    await performAction(deps, code, tokens[1], { type: "ready" });
    expect((await getView(deps, code, tokens[0])).version).toBe(version + 1);
  });

  it("turns an illegal move into a 400 and leaves the room unchanged", async () => {
    const { deps } = setup();
    const { code, tokens } = await lobby(deps, 5);
    await performAction(deps, code, tokens[0], { type: "start" });
    const before = await getView(deps, code, tokens[0]);
    await expect(performAction(deps, code, tokens[0], { type: "vote", yes: true })).rejects.toMatchObject({ status: 400 });
    await expect(performAction(deps, code, tokens[0], { type: "nonsense" })).rejects.toMatchObject({ status: 400 });
    await expect(performAction(deps, code, tokens[0], null)).rejects.toMatchObject({ status: 400 });
    expect(await getView(deps, code, tokens[0])).toEqual(before);
  });

  it("retries when another save lands first, so simultaneous moves all count", async () => {
    const { deps } = setup();
    const { code, tokens } = await lobby(deps, 10);
    await performAction(deps, code, tokens[0], { type: "start" });
    // all ten players tap Ready in the same instant: every save but one collides each round
    await Promise.all(tokens.map((t) => performAction(deps, code, t, { type: "ready" })));
    const view = await getView(deps, code, tokens[0]);
    expect(view.game?.phase).toBe("pick_first_president");
    expect(Object.values(view.game!.ready).every(Boolean)).toBe(true);
  });

  it("plays a whole game through the room layer and reveals roles only at the end", async () => {
    const { deps } = setup(7);
    const { code, tokens } = await lobby(deps, 6);
    await performAction(deps, code, tokens[0], { type: "start" });
    const rng = seededRng(42);
    for (let step = 0; step < 5000; step++) {
      const views = await Promise.all(tokens.map((t) => getView(deps, code, t)));
      if (views[0].status === "finished") {
        for (const v of views) expect(Object.keys(v.game!.knownRoles)).toHaveLength(6);
        return;
      }
      for (const v of views) {
        if (v.game!.yourRole === "liberal") expect(v.game!.knownRoles).toEqual({});
      }
      const movers = views.map((v, i) => ({ i, actions: v.game!.actions })).filter((m) => m.actions.length);
      const m = movers[rng.int(movers.length)];
      await performAction(deps, code, tokens[m.i], m.actions[rng.int(m.actions.length)]);
    }
    throw new Error("game did not finish");
  });
});
