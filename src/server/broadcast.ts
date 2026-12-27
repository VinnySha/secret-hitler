import "server-only";

/**
 * Tells every browser in a room that the state changed. The message carries the new
 * version number and nothing else. Without Supabase configured this is a no-op and
 * browsers rely on polling.
 */
export async function broadcastVersion(code: string, version: number): Promise<void> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return;
  const topic = encodeURIComponent(`game:${code}`);
  try {
    await fetch(`${url}/realtime/v1/api/broadcast/${topic}/events/version`, {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" }, // as in the Supabase broadcast docs
      body: JSON.stringify({ version }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // A missed ping is fine: every browser also polls.
  }
}
