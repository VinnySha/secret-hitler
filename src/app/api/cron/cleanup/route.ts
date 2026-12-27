import { timingSafeEqual } from "node:crypto";
import { runCleanup } from "@/server/cleanup";
import { deps, handle } from "@/server/http";
import { ApiError } from "@/server/rooms";

/** True only when the request carries the cron secret. With no secret configured, nothing is allowed. */
function authorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const wanted = Buffer.from(`Bearer ${secret}`);
  return given.length === wanted.length && timingSafeEqual(given, wanted);
}

/** Called once a night by Vercel Cron (see vercel.json), which sends CRON_SECRET as a bearer token. */
export async function GET(request: Request) {
  return handle(async () => {
    if (!authorized(request)) throw new ApiError(401, "Not allowed.");
    return runCleanup(deps().store, new Date());
  });
}
