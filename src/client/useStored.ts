"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** Reads a browser storage value without a hydration mismatch: "" on the server, the stored value after. */
export function useStored(kind: "local" | "session", key: string): string {
  return useSyncExternalStore(
    subscribe,
    () => {
      try {
        return (kind === "local" ? localStorage : sessionStorage).getItem(key) ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );
}
