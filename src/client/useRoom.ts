"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RoomAction, RoomView } from "@/server/rooms";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const realtime = Boolean(supabaseUrl && supabaseAnonKey);
// With Realtime the poll is only a safety net. Without it (local play) the poll is the channel.
const POLL_MS = realtime ? 5000 : 1200;

export type RoomStatus = "loading" | "ready" | "missing" | "error";

function headersFor(devToken?: string): HeadersInit {
  return { "Content-Type": "application/json", ...(devToken ? { "x-dev-token": devToken } : {}) };
}

const TIMEOUT_MS = 8000;
// After this many failed refreshes in a row the screen says the connection is lost.
const FAILURES_BEFORE_OFFLINE = 2;
const RETRY_MS = 1500;

const UNREACHABLE = "Could not reach the server, so nothing was sent. Check your connection and try again.";
const SERVER_TROUBLE = "The server had a problem. Wait a moment and try again.";

async function errorFrom(res: Response): Promise<string> {
  if (res.status === 401) {
    return "This browser is not seated in this room. Open the link in the browser you joined with.";
  }
  if (res.status >= 500) return SERVER_TROUBLE;
  try {
    return (await res.json()).error ?? SERVER_TROUBLE;
  } catch {
    return SERVER_TROUBLE;
  }
}

export function useRoom(code: string, devToken?: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<RoomStatus>("loading");
  // False while refreshes keep failing. The last view stays on screen under a banner.
  const [online, setOnline] = useState(true);
  const failures = useRef(0);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/${code}/view`, {
        headers: headersFor(devToken),
        cache: "no-store",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 404) return setStatus("missing");
      if (!res.ok) throw new Error();
      const next: RoomView = await res.json();
      // Skip the update when nothing changed, so the screen does not re-render every poll.
      setView((prev) => (prev && prev.version === next.version && prev.joined === next.joined ? prev : next));
      setStatus("ready");
      failures.current = 0;
      setOnline(true);
    } catch {
      failures.current += 1;
      if (failures.current >= FAILURES_BEFORE_OFFLINE) setOnline(false);
      setStatus((s) => (s === "loading" ? "error" : s));
    }
  }, [code, devToken]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    const onOffline = () => setOnline(false);
    window.addEventListener("focus", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", onOffline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", onOffline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // While the connection is down, try again more often than the normal poll.
  useEffect(() => {
    if (online) return;
    const timer = setInterval(refresh, RETRY_MS);
    return () => clearInterval(timer);
  }, [online, refresh]);

  // Supabase Realtime: the server pings the room's channel with the new version number.
  useEffect(() => {
    if (!realtime) return;
    let cancelled = false;
    let cleanup = () => {};
    import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(supabaseUrl!, supabaseAnonKey!);
      const channel = client
        .channel(`game:${code}`)
        .on("broadcast", { event: "version" }, refresh)
        // Fires again each time the channel rejoins, so anything missed while away is fetched.
        .subscribe((state) => state === "SUBSCRIBED" && refresh());
      cleanup = () => void client.removeChannel(channel);
    });
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [code, refresh]);

  /** Sends a move. Resolves to an error message, or null when it worked. */
  const send = useCallback(
    async (action: RoomAction): Promise<string | null> => {
      try {
        const res = await fetch(`/api/games/${code}/action`, {
          method: "POST",
          headers: headersFor(devToken),
          body: JSON.stringify(action),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        // Refresh either way: after a rejected move the screen is usually out of date.
        const problem = res.ok ? null : await errorFrom(res);
        await refresh();
        return problem;
      } catch {
        return UNREACHABLE;
      }
    },
    [code, devToken, refresh],
  );

  const join = useCallback(
    async (name: string): Promise<string | null> => {
      try {
        const res = await fetch(`/api/games/${code}/join`, {
          method: "POST",
          headers: headersFor(devToken),
          body: JSON.stringify({ name }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (!res.ok) return errorFrom(res);
        await refresh();
        return null;
      } catch {
        return UNREACHABLE;
      }
    },
    [code, devToken, refresh],
  );

  return { view, status, online, send, join };
}

export type Send = (action: RoomAction) => Promise<string | null>;
