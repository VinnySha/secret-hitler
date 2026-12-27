"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown when a screen crashes. The game itself is safe on the server, so reloading the screen recovers it. */
export default function ErrorScreen({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="page">
      <section className="panel stack center">
        <h1 className="title-small">This screen hit a problem</h1>
        <p className="muted">Your game is still running and your seat is safe. Reload the screen to carry on.</p>
        <button className="btn primary" onClick={() => retry()}>
          Reload the screen
        </button>
        <Link className="btn ghost" href="/">
          Back to the start
        </Link>
      </section>
    </main>
  );
}
