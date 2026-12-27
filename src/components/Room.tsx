"use client";

import Link from "next/link";
import { useState } from "react";
import { useRoom } from "@/client/useRoom";
import { theme } from "@/theme";
import { GameOver } from "./GameOver";
import { saveName, useName } from "./Home";
import { Lobby } from "./Lobby";
import { RoleReveal } from "./RoleCard";
import { Spinner } from "./Spinner";
import { Table } from "./Table";

export function Room({ code, devToken }: { code: string; devToken?: string }) {
  const room = useRoom(code, devToken);
  return (
    <>
      {!room.online && room.view && (
        <p className="connection" role="status">
          Connection lost. Reconnecting…
        </p>
      )}
      <Screen code={code} {...room} />
    </>
  );
}

function Screen({ code, view, status, send, join }: { code: string } & ReturnType<typeof useRoom>) {

  if (status === "missing") {
    return (
      <Notice title="No room with that code">
        <p className="muted">Check the code with whoever made the room. Rooms close after a day.</p>
        <Link className="btn" href="/">Back to the start</Link>
      </Notice>
    );
  }
  if (status === "error") {
    return (
      <Notice title="Could not load the room">
        <p className="muted">Check your connection. This page keeps trying and will load as soon as it can.</p>
      </Notice>
    );
  }
  if (!view) return <Notice title="Loading…" />;

  if (!view.joined) {
    if (view.status !== "lobby") {
      return (
        <Notice title="This game has already started">
          <p className="muted">
            If you were playing, open the link in the same browser you joined with to get your seat back.
          </p>
          <Link className="btn" href="/">Back to the start</Link>
        </Notice>
      );
    }
    return <JoinForm code={code} join={join} />;
  }

  const game = view.game;
  if (!game) {
    if (view.status === "lobby") return <Lobby view={view} send={send} />;
    return (
      <Notice title="A game is in progress">
        <p className="muted">You are not seated in this game.</p>
      </Notice>
    );
  }
  if (game.phase === "role_reveal") return <RoleReveal game={game} send={send} />;
  if (game.phase === "pick_first_president") return <Spinner game={game} send={send} />;
  if (game.phase === "game_over") return <GameOver game={game} send={send} />;
  return <Table code={code} game={game} send={send} />;
}

function Notice({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <main className="page">
      <section className="panel stack center">
        <h1 className="title-small">{title}</h1>
        {children}
      </section>
    </main>
  );
}

function JoinForm({ code, join }: { code: string; join: (name: string) => Promise<string | null> }) {
  const [name, setName] = useName();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const problem = await join(name);
    if (!problem) saveName(name.trim());
    setError(problem);
    setBusy(false);
  }

  return (
    <main className="page">
      <header className="hero">
        <h1>{theme.title}</h1>
        <p className="muted">
          Joining room <strong className="code">{code}</strong>
        </p>
      </header>
      <form className="panel stack" onSubmit={submit}>
        <label className="field">
          <span>Your name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoFocus />
        </label>
        <button className="btn primary" disabled={!name.trim() || busy}>Join the room</button>
        {error && <p className="error" role="alert">{error}</p>}
      </form>
    </main>
  );
}
