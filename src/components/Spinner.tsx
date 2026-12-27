"use client";

import { useEffect, useState } from "react";
import type { Send } from "@/client/useRoom";
import type { PlayerView } from "@/engine/types";
import { theme } from "@/theme";

/** The server already picked the first President; this only animates landing on them. */
export function Spinner({ game, send }: { game: PlayerView; send: Send }) {
  const n = game.seats.length;
  const target = game.seats.indexOf(game.presidentId!);
  const totalSteps = n * 3 + target;
  const [step, setStep] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const landed = step >= totalSteps;

  useEffect(() => {
    if (landed) return;
    const remaining = totalSteps - step;
    const delay = remaining > 8 ? 70 : 70 + (9 - remaining) * 55; // slow down near the end
    const timer = setTimeout(() => setStep((s) => s + 1), delay);
    return () => clearTimeout(timer);
  }, [step, landed, totalSteps]);

  const current = step % n;
  const isHost = game.you === game.hostId;

  return (
    <main className="page">
      <header className="hero">
        <h1 className="title-small">Choosing the first {theme.president}</h1>
      </header>
      <ul className="spinner">
        {game.seats.map((id, i) => (
          <li key={id} className={i === current ? (landed ? "lit landed" : "lit") : ""}>
            {game.names[id]}
          </li>
        ))}
      </ul>
      <section className="panel stack center" aria-live="polite">
        {landed ? (
          <>
            <p>
              <strong>{game.names[game.presidentId!]}</strong> is the first {theme.president}.
            </p>
            {isHost ? (
              <button className="btn primary" onClick={async () => setError(await send({ type: "continue" }))}>
                Continue
              </button>
            ) : (
              <p className="muted">Waiting for the host to continue.</p>
            )}
          </>
        ) : (
          <p className="muted">Spinning…</p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
