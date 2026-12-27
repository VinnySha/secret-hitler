import { deps, handle, readJson, readToken } from "@/server/http";
import { performAction } from "@/server/rooms";

export async function POST(request: Request, { params }: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const { code } = await params;
    return performAction(deps(), code, await readToken(code), await readJson(request));
  });
}
