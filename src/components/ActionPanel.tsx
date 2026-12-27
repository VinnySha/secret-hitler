"use client";

import { useState } from "react";
import type { Send } from "@/client/useRoom";
import type { Action, PlayerView } from "@/engine/types";
import { theme } from "@/theme";
import { PolicyCard } from "./Tracks";

export function ActionPanel({ game, send }: { game: PlayerView; send: Send }) {
  // Like the choice below, an error is tied to its phase so it clears when the game moves on.
  const [problem, setProblem] = useState<{ phase: string; text: string } | null>(null);
  const error = problem?.phase === game.phase ? problem.text : null;
  const [busy, setBusy] = useState(false);
  // A two-step choice (pick, then confirm). Keyed by phase so it resets when the phase changes.
  const [choice, setChoice] = useState<{ phase: string; value: string | number } | null>(null);
  const picked = choice?.phase === game.phase ? choice.value : null;
  const pick = (value: string | number) => setChoice({ phase: game.phase, value });

  async function act(action: Action) {
    setBusy(true);
    const phase = game.phase;
    const text = await send(action);
    setProblem(text ? { phase, text } : null);
    setChoice(null);
    setBusy(false);
  }

  const name = (id: string | null) => (id ? game.names[id] : "");
  const president = name(game.presidentId);
  const chancellor = name(game.chancellorId);
  const isPresident = game.you === game.presidentId;
  const isChancellor = game.you === game.chancellorId;
  const alive = game.alive[game.you];
  const targets = game.actions.flatMap((a) => ("playerId" in a ? [a.playerId] : []));

  const playerList = (verb: string, toAction: (id: string) => Action, confirm?: string) => (
    <>
      <div className="choices">
        {targets.map((id) => (
          <button
            key={id}
            className={`btn choice ${picked === id ? "selected" : ""}`}
            disabled={busy}
            onClick={() => (confirm ? pick(id) : act(toAction(id)))}
          >
            {name(id)}
          </button>
        ))}
      </div>
      {confirm && typeof picked === "string" && (
        <button className="btn danger" disabled={busy} onClick={() => act(toAction(picked))}>
          {confirm} {name(picked)}
        </button>
      )}
      <p className="muted">{verb}</p>
    </>
  );

  const hand = (verb: string, toAction: (index: number) => Action) => (
    <>
      <div className="hand">
        {game.hand!.map((card, i) => (
          <PolicyCard key={i} policy={card} selected={picked === i} onClick={() => pick(i)} />
        ))}
      </div>
      <button
        className="btn primary"
        disabled={busy || typeof picked !== "number"}
        onClick={() => act(toAction(picked as number))}
      >
        {verb}
      </button>
    </>
  );

  let body: React.ReactNode;
  switch (game.phase) {
    case "nomination":
      body = isPresident ? (
        <>
          <h2>You are {theme.president}. Nominate a {theme.chancellor}.</h2>
          {playerList("Tap a player to nominate them.", (id) => ({ type: "nominate", playerId: id }))}
        </>
      ) : (
        <p>Waiting for {president} to nominate a {theme.chancellor}.</p>
      );
      break;

    case "voting": {
      const pending = game.seats.filter((id) => game.alive[id] && !game.voted.includes(id)).map(name);
      body = (
        <>
          <h2>
            {president} as {theme.president}, {chancellor} as {theme.chancellor}?
          </h2>
          {alive && game.yourVote === null ? (
            <div className="vote">
              <button className="btn yes" disabled={busy} onClick={() => act({ type: "vote", yes: true })}>
                Yes
              </button>
              <button className="btn no" disabled={busy} onClick={() => act({ type: "vote", yes: false })}>
                No
              </button>
            </div>
          ) : (
            alive && <p>You voted {game.yourVote ? "Yes" : "No"}.</p>
          )}
          <p className="muted">{pending.length ? `Still to vote: ${pending.join(", ")}` : "All votes are in."}</p>
        </>
      );
      break;
    }

    case "president_discard":
      body = game.hand ? (
        <>
          <h2>Choose one card to discard. The other two go to {chancellor}.</h2>
          {hand("Discard the selected card", (index) => ({ type: "discard", index }))}
        </>
      ) : (
        <p>{president} is choosing which card to discard.</p>
      );
      break;

    case "chancellor_enact":
      body = game.hand ? (
        <>
          <h2>Choose one policy to enact. The other is discarded.</h2>
          {hand("Enact the selected policy", (index) => ({ type: "enact", index }))}
          {game.canRequestVeto && (
            <button className="btn ghost" disabled={busy} onClick={() => act({ type: "requestVeto" })}>
              Ask {president} for a veto
            </button>
          )}
        </>
      ) : (
        <p>{chancellor} is choosing which policy to enact.</p>
      );
      break;

    case "veto_requested":
      body = isPresident ? (
        <>
          <h2>{chancellor} wants to veto both cards. Do you agree?</h2>
          <div className="vote">
            <button className="btn yes" disabled={busy} onClick={() => act({ type: "answerVeto", agree: true })}>
              Agree
            </button>
            <button className="btn no" disabled={busy} onClick={() => act({ type: "answerVeto", agree: false })}>
              Refuse
            </button>
          </div>
          <p className="muted">If you agree, both cards are discarded and the failed-vote counter goes up.</p>
        </>
      ) : (
        <p>
          {isChancellor ? "You asked for a veto." : `${chancellor} asked for a veto.`} Waiting for {president}.
        </p>
      );
      break;

    case "power_peek": {
      const note = game.privateNotes.findLast((n) => n.kind === "peek");
      body =
        isPresident && note ? (
          <>
            <h2>The next three cards, top first</h2>
            <div className="hand">
              {note.cards.map((card, i) => (
                <PolicyCard key={i} policy={card} />
              ))}
            </div>
            <button className="btn primary" disabled={busy} onClick={() => act({ type: "done" })}>
              Done
            </button>
          </>
        ) : (
          <p>{president} is looking at the top three cards of the deck.</p>
        );
      break;
    }

    case "power_investigate": {
      const note = game.privateNotes.findLast((n) => n.kind === "investigation");
      const target = name(game.investigated.at(-1) ?? null);
      if (!isPresident) {
        body = game.powerResolved ? (
          <p>{president} investigated {target}.</p>
        ) : (
          <p>{president} is choosing a player to investigate.</p>
        );
      } else if (game.powerResolved && note) {
        body = (
          <>
            <h2>
              {name(note.targetId)} is a {theme.party[note.party]}.
            </h2>
            <p className="muted">Only you can see this. You may tell the table anything you like.</p>
            <button className="btn primary" disabled={busy} onClick={() => act({ type: "done" })}>
              Done
            </button>
          </>
        );
      } else {
        body = (
          <>
            <h2>Investigate a player</h2>
            {playerList("You will see which party they belong to.", (id) => ({ type: "investigate", playerId: id }))}
          </>
        );
      }
      break;
    }

    case "power_special_election":
      body = isPresident ? (
        <>
          <h2>Choose the next {theme.president}</h2>
          {playerList("After their round, the presidency returns to the seat after yours.", (id) => ({
            type: "chooseNextPresident",
            playerId: id,
          }))}
        </>
      ) : (
        <p>{president} is choosing the next {theme.president}.</p>
      );
      break;

    case "power_execute":
      body = isPresident ? (
        <>
          <h2>Choose a player to execute</h2>
          {playerList("This cannot be undone.", (id) => ({ type: "execute", playerId: id }), "Execute")}
        </>
      ) : (
        <p>{president} is choosing a player to execute.</p>
      );
      break;

    default:
      body = null;
  }

  return (
    // Keyed by phase so each new prompt eases in.
    <div key={game.phase} className="action-body">
      {body}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}
