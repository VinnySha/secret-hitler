import "server-only";
import { sharedMemoryStore } from "./memoryStore";
import type { Store } from "./store";
import { createSupabaseStore } from "./supabaseStore";

let store: Store | null = null;

export function supabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
}

/**
 * Supabase when its environment variables are set. Otherwise an in-memory store,
 * which is only safe in a single local process, so it is refused on Vercel.
 */
export function getStore(): Store {
  if (store) return store;
  if (supabaseConfigured()) {
    store = createSupabaseStore(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
    );
  } else if (process.env.VERCEL) {
    throw new Error(
      "Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY. The in-memory store only works locally.",
    );
  } else {
    store = sharedMemoryStore();
  }
  return store;
}
