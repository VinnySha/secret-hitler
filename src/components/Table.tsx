"use client";

import { useEffect, useRef, useState } from "react";
import type { Send } from "@/client/useRoom";
import type { PlayerView, PublicEvent } from "@/engine/types";
import { theme } from "@/theme";
import { ActionPanel } from "./ActionPanel";
import { RoleFacts } from "./RoleCard";
import { RulesButton } from "./Rules";
import { PolicyCard, Tracks } from "./Tracks";

function describe(event: PublicEvent, name: (id: string) => string): string {
  switch (event.type) {
    case "first_president":
      return `${name(event.presidentId)} is the first ${theme.president}.`;
    case "nominated":
      return `${name(event.presidentId)} nominated ${name(event.chancellorId)} as ${theme.chancellor}.`;
    case "vote_result": {
      const yes = Object.keys(event.votes).filter((id) => event.votes[id]).map(name);
      const no = Object.keys(event.votes).filter((id) => !event.votes[id]).map(name);
      return `Vote ${event.passed ? "passed" : "failed"}. Yes: ${yes.join(", ") || "nobody"}. No: ${no.join(", ") || "nobody"}.`;
    }
    case "policy_enacted":
      return event.forced
        ? `Three failed governments: the top card, a ${theme.policy[event.policy]} policy, was enacted.`
        : `A ${theme.policy[event.policy]} policy was enacted.`;
    case "veto_requested":
      return `${name(event.chancellorId)} asked for a veto.`;
    case "veto_agreed":
      return `${name(event.presidentId)} agreed to the veto. Both cards were discarded.`;
    case "veto_refused":
      return `${name(event.presidentId)} refused the veto.`;
    case "reshuffled":
      return "The discards were shuffled back into the draw pile.";
    case "peeked":
      return `${name(event.presidentId)} looked at the top three cards.`;
    case "investigated":
      return `${name(event.presidentId)} investigated ${name(event.targetId)}.`;
    case "special_election":
      return `${name(event.presidentId)} called a special election: ${name(event.targetId)} is the next ${theme.president}.`;
    case "executed":
      return `${name(event.presidentId)} executed ${name(event.targetId)}.`;
  }
}

/** How each player voted in the most recent vote, shown until the next nomination. */
function lastVotes(game: PlayerView): Record<string, boolean> | null {
  if (game.phase === "voting") return null;
  for (let i = game.log.length - 1; i >= 0; i--) {
    const e = game.log[i];
    if (e.type === "vote_result") return e.votes;
    if (e.type === "nominated") return null;
  }
  return null;
}

function Seats({ game }: { game: PlayerView }) {
  const votes = lastVotes(game);
  const blocked = (id: string) => {
    if (!game.alive[id] || id === game.presidentId || !game.lastElected) return false;
    if (game.phase === "nomination") return !game.eligibleChancellors.includes(id);
    return false;
  };
  return (
    <ul className="seats" aria-label="Seats in turn order">
      {game.seats.map((id, index) => {
        const dead = !game.alive[id];
        return (
          <li
            key={id}
            className={`seat ${dead ? "dead" : ""} ${id === game.you ? "me" : ""}`}
            style={{ "--i": index } as React.CSSProperties}
          >
            <span className="seat-name">{game.names[id]}</span>
            <span className="seat-tags">
              {id === game.presidentId && <span className="badge president">{theme.president}</span>}
              {id === game.chancellorId && (
                <span className="badge chancellor">
                  {game.phase === "voting" ? "Nominee" : theme.chancellor}
                </span>
              )}
              {dead && <span className="tag">executed</span>}
              {blocked(id) && <span className="tag" title="Cannot be Chancellor this round">term-limited</span>}
              {game.phase === "voting" && !dead && (
                <span className="tag">{game.voted.includes(id) ? "voted" : "…"}</span>
              )}
              {votes && id in votes && <span className={`tag ${votes[id] ? "yes" : "no"}`}>{votes[id] ? "Yes" : "No"}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Press and hold to see your role. Nothing secret is on screen otherwise. */
function RoleButton({ game }: { game: PlayerView }) {
  const [held, setHeld] = useState(false);
  const show = () => setHeld(true);
  const hide = () => setHeld(false);
  const name = (id: string) => game.names[id];
  return (
    <>
      <button
        className="btn role-button"
        onPointerDown={show}
        onPointerUp={hide}
        onPointerLeave={hide}
        onPointerCancel={hide}
        onKeyDown={(e) => (e.key === " " || e.key === "Enter") && show()}
        onKeyUp={hide}
        onBlur={hide}
        onContextMenu={(e) => e.preventDefault()}
      >
        Hold to see your role
      </button>
      {held && (
        <div className="role-overlay" role="dialog" aria-label="Your role">
          <RoleFacts game={game} />
          {game.privateNotes.length > 0 && (
            <div className="notes">
              <p className="muted">What you have learned</p>
              {game.privateNotes.map((note, i) =>
                note.kind === "peek" ? (
                  <p key={i} className="note-cards">
                    Peek: {note.cards.map((c, j) => <PolicyCard key={j} policy={c} />)}
                  </p>
                ) : (
                  <p key={i}>
                    {name(note.targetId)} is a {theme.party[note.party]}.
                  </p>
                ),
              )}
            </div>
          )}
        </div>
      )}
    </>
  );
}

export function Table({ code, game, send }: { code: string; game: PlayerView; send: Send }) {
  const name = (id: string) => game.names[id];
  const dead = !game.alive[game.you];
  const recent = game.log.slice(-12).reverse();
  const [showLog, setShowLog] = useState(true);
  const latest = game.log.at(-1);

  // On a phone the board and seats fill the first screen, so bring the prompt into view when it is your move.
  const actionRef = useRef<HTMLElement>(null);
  const yourMove = game.actions.length > 0;
  useEffect(() => {
    if (yourMove) actionRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [yourMove, game.phase]);

  return (
    <main className="page table">
      {/* Announces each new event for a few seconds. The key restarts the animation; the log keeps the record. */}
      {latest && (
        <p key={game.log.length} className={`toast ${latest.type === "policy_enacted" ? latest.policy : ""}`} role="status">
          {describe(latest, name)}
        </p>
      )}
      <header className="table-head">
        <span className="title-tiny">{theme.title}</span>
        <RulesButton game={game} />
        <span className="muted">
          Room <span className="code">{code}</span>
        </span>
      </header>

      <Tracks game={game} />
      <Seats game={game} />

      <section ref={actionRef} className={`panel action ${yourMove ? "your-move" : ""}`} aria-live="polite">
        {dead && <p className="muted">You were executed. You can watch, but not vote or speak for the table.</p>}
        <ActionPanel game={game} send={send} />
      </section>

      {!dead && <RoleButton game={game} />}

      <section className="panel log">
        <div className="log-head">
          <h2 id="log-title">Event log</h2>
          <button
            className="btn small ghost"
            aria-expanded={showLog}
            aria-controls="log-list"
            onClick={() => setShowLog((v) => !v)}
          >
            {showLog ? "Hide" : "Show"}
          </button>
        </div>
        {showLog &&
          (recent.length === 0 ? (
            <p id="log-list" className="muted">Nothing yet.</p>
          ) : (
            <ol id="log-list" aria-labelledby="log-title">
              {recent.map((event, i) => (
                <li key={game.log.length - i}>{describe(event, name)}</li>
              ))}
            </ol>
          ))}
      </section>
    </main>
  );
}
