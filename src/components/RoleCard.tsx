"use client";

import { useState } from "react";
import type { Send } from "@/client/useRoom";
import type { PlayerView } from "@/engine/types";
import { teamOfRole, theme } from "@/theme";
import { Emblem, Monogram } from "./Emblem";

/** What a player may know about themself and their team. Shared by the reveal and the hold-to-peek button. */
export function RoleFacts({ game }: { game: PlayerView }) {
  const team = teamOfRole(game.yourRole);
  const mates = Object.entries(game.knownRoles).filter(([id]) => id !== game.you);
  return (
    <div className={`role-facts ${team}`}>
      <span className="role-emblem">
        <Emblem team={team} size={56} />
      </span>
      <p className="role-name">{theme.role[game.yourRole]}</p>
      <p>Your team: {theme.team[team]}</p>
      {mates.length > 0 ? (
        <ul>
          {mates.map(([id, role]) => (
            <li key={id}>
              {game.names[id]} is {theme.roleInSentence[role]}
            </li>
          ))}
        </ul>
      ) : (
        <p className="muted">
          {game.yourRole === "hitler" ? "You do not know who your allies are." : "You know nobody else's role."}
        </p>
      )}
    </div>
  );
}

export function RoleReveal({ game, send }: { game: PlayerView; send: Send }) {
  const [flipped, setFlipped] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = game.ready[game.you];
  const waiting = game.seats.filter((id) => !game.ready[id]).map((id) => game.names[id]);

  return (
    <main className="page">
      <header className="hero">
        <h1 className="title-small">Your role</h1>
        <p className="muted">Keep your screen to yourself, then tap the card.</p>
      </header>

      <button
        className={`flip-card ${flipped ? "flipped" : ""}`}
        onClick={() => setFlipped((f) => !f)}
        aria-label={flipped ? "Hide your role" : "Reveal your role"}
      >
        <span className="flip-inner">
          <span className="flip-face flip-back">
            <span className="seal">
              <Monogram size={96} />
              {theme.title}
            </span>
            <span className="muted">Tap to reveal</span>
          </span>
          <span className="flip-face flip-front">{flipped && <RoleFacts game={game} />}</span>
        </span>
      </button>

      <section className="panel stack center">
        {ready ? (
          <p>You are ready.</p>
        ) : (
          <button
            className="btn primary"
            disabled={!flipped}
            onClick={async () => setError(await send({ type: "ready" }))}
          >
            Ready
          </button>
        )}
        <p className="muted">{waiting.length ? `Waiting for: ${waiting.join(", ")}` : "Everyone is ready."}</p>
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
