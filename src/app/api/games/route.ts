import { deps, handle, readJson, setTokenCookie } from "@/server/http";
import { createRoom } from "@/server/rooms";

export async function POST(request: Request) {
  return handle(async () => {
    const body = await readJson(request);
    const { code, token } = await createRoom(deps(), body.name);
    await setTokenCookie(code, token);
    return { code };
  });
}
