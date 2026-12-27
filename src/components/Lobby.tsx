"use client";

import { useState } from "react";
import type { Send } from "@/client/useRoom";
import type { RoomView } from "@/server/rooms";
import { theme } from "@/theme";

export function Lobby({ view, send }: { view: RoomView; send: Send }) {
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const isHost = view.you?.isHost ?? false;
  const count = view.players.length;
  const canStart = count >= 5 && count <= 10;

  async function copy() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/g/${view.code}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("Could not copy. Share the room code instead.");
    }
  }

  let note = "";
  if (count < 5) note = `Waiting for players: ${5 - count} more needed to start.`;
  else if (count !== 6) note = `${count} players. The game is tuned for 6, but 5 to 10 works.`;
  else note = "6 players: ready to start.";

  return (
    <main className="page">
      <header className="hero">
        <h1>{theme.title}</h1>
        <p className="muted">Room code</p>
        <p className="code big">{view.code}</p>
        <button className="btn small" onClick={copy}>{copied ? "Link copied" : "Copy invite link"}</button>
      </header>

      <section className="panel stack">
        <h2>Players ({count})</h2>
        <ul className="player-list">
          {view.players.map((p) => (
            <li key={p.id}>
              <span>
                {p.name}
                {p.id === view.you?.id && <span className="tag">you</span>}
                {p.isHost && <span className="tag gold">host</span>}
              </span>
              {isHost && !p.isHost && (
                <button
                  className="btn small ghost"
                  onClick={async () => setError(await send({ type: "remove", playerId: p.id }))}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
        <p className="muted">{note}</p>
        {isHost ? (
          <button
            className="btn primary"
            disabled={!canStart}
            onClick={async () => setError(await send({ type: "start" }))}
          >
            Start the game
          </button>
        ) : (
          <p className="muted">Waiting for the host to start.</p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>

      <a
        className="repo-link"
        href="https://github.com/VinnySha/secret-hitler"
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
