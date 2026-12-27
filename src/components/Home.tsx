"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useStored } from "@/client/useStored";
import { theme } from "@/theme";

const NAME_KEY = "cryptic-cuzzy-name";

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
      if (!res.ok) return setError(data.error ?? "The server had a problem. Wait a moment and try again.");
      saveName(name.trim());
      router.push(`/g/${data.code}`);
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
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

      <a
        className="repo-link"
        href="https://github.com/VinnySha/cryptic-cuzzy"
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Source code on GitHub"
        title="Source code on GitHub"
      >
        <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true">
          <path
            fill="currentColor"
            d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.93-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.8.06 1.23.83 1.23.83.72 1.22 1.87.87 2.33.66.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"
          />
        </svg>
      </a>
    </main>
  );
}
