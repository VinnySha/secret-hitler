import "server-only";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { broadcastVersion } from "./broadcast";
import { getStore } from "./db";
import { COOKIE_MAX_AGE, cookieName, DEV_TOKEN_HEADER } from "./identity";
import { ApiError, normalizeCode, type Deps } from "./rooms";

export function deps(): Deps {
  return { store: getStore(), broadcast: broadcastVersion };
}

export const isDev = process.env.NODE_ENV !== "production";

/** The caller's token for a room: the httpOnly cookie, or the dev-seats header outside production. */
export async function readToken(code: string): Promise<string | undefined> {
  if (isDev) {
    const devToken = (await headers()).get(DEV_TOKEN_HEADER);
    if (devToken) return devToken;
  }
  return (await cookies()).get(cookieName(normalizeCode(code)))?.value;
}

export async function setTokenCookie(code: string, token: string) {
  (await cookies()).set(cookieName(code), token, {
    httpOnly: true,
    sameSite: "lax",
    secure: !isDev,
    path: "/",
    maxAge: COOKIE_MAX_AGE,
  });
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

/** Runs a handler and turns ApiError into a JSON error response. */
export async function handle(fn: () => Promise<unknown>): Promise<NextResponse> {
  try {
    return NextResponse.json(await fn(), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof ApiError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error(err);
    return NextResponse.json({ error: "The server had a problem. Wait a moment and try again." }, { status: 500 });
  }
}
