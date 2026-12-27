"use client";

import { useMemo, useState } from "react";
import { useStored } from "@/client/useStored";

interface DevRoom {
  code: string;
  seats: { name: string; token: string }[];
}

const KEY = "shadow-cabinet-dev-room";

export function DevSeats() {
  const stored = useStored("session", KEY);
  const [created, setCreated] = useState<DevRoom | null>(null);
  const room = useMemo<DevRoom | null>(() => created ?? (stored ? JSON.parse(stored) : null), [created, stored]);
  const [players, setPlayers] = useState(6);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    const res = await fetch("/api/dev/room", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ players }),
    });
    const data = await res.json();
    if (!res.ok) return setError(data.error ?? "Could not create the room.");
    sessionStorage.setItem(KEY, JSON.stringify(data));
    setCreated(data);
  }

  return (
    <div className="dev">
      <header className="dev-bar">
        <strong>Dev seats</strong>
        <label>
          Players{" "}
          <select value={players} onChange={(e) => setPlayers(Number(e.target.value))}>
            {[5, 6, 7, 8, 9, 10].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <button className="btn small" onClick={create}>New game</button>
        {room && <span className="muted">Room {room.code}</span>}
        {error && <span className="error">{error}</span>}
      </header>
      {room ? (
        <div className="dev-grid">
          {room.seats.map((seat) => (
            <figure key={seat.token}>
              <figcaption>{seat.name}</figcaption>
              <iframe title={seat.name} src={`/g/${room.code}?devToken=${seat.token}`} />
            </figure>
          ))}
        </div>
      ) : (
        <p className="muted dev-empty">Press New game to deal a room with every seat on this page.</p>
      )}
    </div>
  );
}
