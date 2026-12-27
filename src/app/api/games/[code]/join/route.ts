import { deps, handle, readJson, readToken, setTokenCookie } from "@/server/http";
import { joinRoom } from "@/server/rooms";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const { code: rawCode } = await params;
    const body = await readJson(request);
    const { code, token } = await joinRoom(deps(), rawCode, body.name, await readToken(rawCode));
    await setTokenCookie(code, token);
    return { code };
  });
}
