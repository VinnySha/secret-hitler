"use client";

import { useCallback, useEffect, useState } from "react";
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

async function errorFrom(res: Response): Promise<string> {
  try {
    return (await res.json()).error ?? "Something went wrong.";
  } catch {
    return "Something went wrong.";
  }
}

export function useRoom(code: string, devToken?: string) {
  const [view, setView] = useState<RoomView | null>(null);
  const [status, setStatus] = useState<RoomStatus>("loading");

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`/api/games/${code}/view`, { headers: headersFor(devToken), cache: "no-store" });
      if (res.status === 404) return setStatus("missing");
      if (!res.ok) throw new Error();
      const next: RoomView = await res.json();
      // Skip the update when nothing changed, so the screen does not re-render every poll.
      setView((prev) => (prev && prev.version === next.version && prev.joined === next.joined ? prev : next));
      setStatus("ready");
    } catch {
      setStatus((s) => (s === "loading" ? "error" : s));
    }
  }, [code, devToken]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const timer = setInterval(refresh, POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && refresh();
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // Supabase Realtime: the server pings the room's channel with the new version number.
  useEffect(() => {
    if (!realtime) return;
    let cancelled = false;
    let cleanup = () => {};
    import("@supabase/supabase-js").then(({ createClient }) => {
      if (cancelled) return;
      const client = createClient(supabaseUrl!, supabaseAnonKey!);
      const channel = client.channel(`game:${code}`).on("broadcast", { event: "version" }, refresh).subscribe();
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
        });
        if (!res.ok) return errorFrom(res);
        await refresh();
        return null;
      } catch {
        return "Could not reach the server. Check your connection.";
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
        });
        if (!res.ok) return errorFrom(res);
        await refresh();
        return null;
      } catch {
        return "Could not reach the server. Check your connection.";
      }
    },
    [code, devToken, refresh],
  );

  return { view, status, send, join };
}

export type Send = (action: RoomAction) => Promise<string | null>;
