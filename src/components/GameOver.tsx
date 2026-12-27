"use client";

import { useState } from "react";
import type { Send } from "@/client/useRoom";
import type { PlayerView } from "@/engine/types";
import { teamOfRole, theme } from "@/theme";
import { Emblem } from "./Emblem";

export function GameOver({ game, send }: { game: PlayerView; send: Send }) {
  const [error, setError] = useState<string | null>(null);
  const result = game.result!;
  const youWon = teamOfRole(game.yourRole) === result.winner;
  return (
    <main className="page">
      <header className={`hero result ${result.winner}`}>
        <span className="result-emblem">
          <Emblem team={result.winner} size={72} />
        </span>
        <p className="muted">{youWon ? "Your team won" : "Your team lost"}</p>
        <h1>{theme.team[result.winner]} win</h1>
        <p>{theme.winReason[result.reason]}</p>
      </header>
      <section className="panel stack">
        <h2>Everyone&apos;s role</h2>
        <ul className="player-list">
          {game.seats.map((id) => {
            const role = game.knownRoles[id];
            return (
              <li key={id}>
                <span>
                  {game.names[id]}
                  {id === game.you && <span className="tag">you</span>}
                  {!game.alive[id] && <span className="tag">executed</span>}
                </span>
                <span className={`role-chip ${teamOfRole(role)}`}>{theme.role[role]}</span>
              </li>
            );
          })}
        </ul>
        {game.you === game.hostId ? (
          <button className="btn primary" onClick={async () => setError(await send({ type: "playAgain" }))}>
            Play again
          </button>
        ) : (
          <p className="muted">The host can start another game with the same players.</p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </section>
    </main>
  );
}
