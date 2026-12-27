import { NextResponse } from "next/server";
import { deps, handle, isDev, readJson } from "@/server/http";
import { createRoom, joinRoom, performAction } from "@/server/rooms";

const NAMES = ["Ada", "Bram", "Cleo", "Dev", "Esme", "Finn", "Gus", "Hana", "Ivo", "Juno"];

/** Development only: makes a started room and returns a token per seat for the dev seats page. */
export async function POST(request: Request) {
  if (!isDev) return NextResponse.json({ error: "Not found." }, { status: 404 });
  return handle(async () => {
    const body = await readJson(request);
    const count = Math.min(10, Math.max(5, Number(body.players) || 6));
    const d = deps();
    const host = await createRoom(d, NAMES[0]);
    const seats = [{ name: NAMES[0], token: host.token }];
    for (let i = 1; i < count; i++) {
      const joined = await joinRoom(d, host.code, NAMES[i]);
      seats.push({ name: NAMES[i], token: joined.token });
    }
    await performAction(d, host.code, host.token, { type: "start" });
    return { code: host.code, seats };
  });
}
