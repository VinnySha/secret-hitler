import { deps, handle, readToken } from "@/server/http";
import { getView } from "@/server/rooms";

export async function GET(_request: Request, { params }: { params: Promise<{ code: string }> }) {
  return handle(async () => {
    const { code } = await params;
    return getView(deps(), code, await readToken(code));
  });
}
