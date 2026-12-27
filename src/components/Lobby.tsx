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
    </main>
  );
}
