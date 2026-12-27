import { createHash, randomBytes } from "node:crypto";

export function newToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function cookieName(code: string): string {
  return `sc_${code}`;
}

export const COOKIE_MAX_AGE = 60 * 60 * 24; // rooms live for 24 hours

/** Header the dev seats page uses to act as a chosen seat. Ignored in production. */
export const DEV_TOKEN_HEADER = "x-dev-token";
