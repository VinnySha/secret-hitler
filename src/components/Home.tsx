"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStored } from "@/client/useStored";
import { theme } from "@/theme";

const NAME_KEY = "shadow-cabinet-name";

/** The name this browser used last time, and a setter for the field. */
export function useName(): [string, (name: string) => void] {
  const stored = useStored("local", NAME_KEY);
  const [typed, setTyped] = useState<string | null>(null);
  return [typed ?? stored, setTyped];
}

export function saveName(name: string) {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {}
}

export function Home() {
  const router = useRouter();
  const [name, setName] = useName();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(url: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const data = await res.json();
      if (!res.ok) return setError(data.error ?? "Something went wrong.");
      saveName(name.trim());
      router.push(`/g/${data.code}`);
    } catch {
      setError("Could not reach the server. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  const hasName = name.trim().length > 0;
  const hasCode = code.trim().length === 5;

  return (
    <main className="page">
      <header className="hero">
        <h1>{theme.title}</h1>
        <p className="muted">{theme.tagline}</p>
      </header>

      <section className="panel stack">
        <label className="field">
          <span>Your name</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={20}
            autoComplete="nickname"
            placeholder="What the table calls you"
          />
        </label>
        <button className="btn primary" disabled={!hasName || busy} onClick={() => post("/api/games")}>
          Create a room
        </button>
      </section>

      <section className="panel stack">
        <label className="field">
          <span>Room code</span>
          <input
            className="code-input"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z]/g, "").slice(0, 5))}
            autoCapitalize="characters"
            autoComplete="off"
            placeholder="ABCDE"
          />
        </label>
        <button
          className="btn"
          disabled={!hasName || !hasCode || busy}
          onClick={() => post(`/api/games/${code}/join`)}
        >
          Join the room
        </button>
      </section>

      {error && <p className="error" role="alert">{error}</p>}
    </main>
  );
}
