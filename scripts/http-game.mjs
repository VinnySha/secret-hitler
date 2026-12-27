// Plays a whole game over HTTP against a running server, one cookie jar per player.
// Usage: node scripts/http-game.mjs [baseUrl] [players]
const base = process.argv[2] ?? "http://localhost:3000";
const count = Number(process.argv[3] ?? 6);

function client() {
  let cookie = "";
  return async (method, path, body) => {
    const res = await fetch(base + path, {
      method,
      headers: { "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    const set = res.headers.getSetCookie?.() ?? [];
    if (set.length) cookie = set.map((c) => c.split(";")[0]).join("; ");
    return { status: res.status, data: await res.json(), setCookie: set };
  };
}

function check(ok, message) {
  if (!ok) throw new Error("FAILED: " + message);
  console.log("ok  " + message);
}

const players = Array.from({ length: count }, client);
const created = await players[0]("POST", "/api/games", { name: "Host" });
check(created.status === 200 && /^[A-Z]{5}$/.test(created.data.code), "create room");
check(/HttpOnly/i.test(created.setCookie[0] ?? ""), "token cookie is httpOnly");
const code = created.data.code;

for (let i = 1; i < count; i++) {
  const joined = await players[i]("POST", `/api/games/${code}/join`, { name: `Guest ${i}` });
  check(joined.status === 200, `guest ${i} joins`);
}
const stranger = client();
const outside = await stranger("GET", `/api/games/${code}/view`);
check(outside.data.joined === false && outside.data.game === null, "a stranger sees no game");
check((await stranger("GET", "/api/games/ZZZZZ/view")).status === 404, "unknown room is 404");
check((await players[1]("POST", `/api/games/${code}/action`, { type: "start" })).status === 403, "a guest cannot start");
check((await players[0]("POST", `/api/games/${code}/action`, { type: "start" })).status === 200, "host starts");
check((await stranger("POST", `/api/games/${code}/action`, { type: "ready" })).status === 401, "a stranger cannot act");

let moves = 0;
for (;;) {
  const views = await Promise.all(players.map((p) => p("GET", `/api/games/${code}/view`)));
  const games = views.map((v) => v.data.game);
  for (const g of games) {
    const text = JSON.stringify({ ...g, log: [] });
    if (/"(roles|drawPile|discardPile|presidentHand|chancellorHand|votes)"/.test(text)) {
      throw new Error("FAILED: a secret field reached a browser");
    }
    if (g.phase !== "game_over" && g.yourRole === "liberal" && Object.keys(g.knownRoles).length) {
      throw new Error("FAILED: a Liberal was told someone's role");
    }
  }
  if (games[0].phase === "game_over") {
    check(Object.keys(games[1].knownRoles).length === count, "all roles revealed at game over");
    console.log(`\nGame over after ${moves} moves: ${games[0].result.winner} win (${games[0].result.reason})`);
    break;
  }
  const movers = games.map((g, i) => ({ i, actions: g.actions })).filter((m) => m.actions.length);
  // everyone who can move does so at once, to exercise simultaneous saves
  const chosen = movers.map((m) => m.actions[Math.floor(Math.random() * m.actions.length)]);
  const results = await Promise.all(
    movers.map((m, k) => players[m.i]("POST", `/api/games/${code}/action`, chosen[k])),
  );
  // Every browser sends "continue" after the spin and the server accepts only the first.
  const failed = results.filter((r, k) => r.status !== 200 && chosen[k].type !== "continue");
  if (failed.length) throw new Error(`FAILED: move rejected: ${JSON.stringify(failed[0].data)}`);
  moves += results.length;
}
const again = await players[0]("POST", `/api/games/${code}/action`, { type: "playAgain" });
check(again.status === 200, "host starts a new game in the same room");
const fresh = await players[2]("GET", `/api/games/${code}/view`);
check(fresh.data.game.phase === "role_reveal" && fresh.data.status === "active", "new roles are dealt");
