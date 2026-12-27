"use client";

import { useState } from "react";
import type { Send } from "@/client/useRoom";
import type { Action, PlayerView } from "@/engine/types";
import { theme } from "@/theme";
import { Envelope } from "./Emblem";
import { PolicyCard } from "./Tracks";

// How long the cards take to leave the hand before the move is sent.
const PACK_MS = 1500;
const PLAY_MS = 750;

export function ActionPanel({ game, send }: { game: PlayerView; send: Send }) {
  // Like the choice below, an error is tied to its phase so it clears when the game moves on.
  const [problem, setProblem] = useState<{ phase: string; text: string } | null>(null);
  const error = problem?.phase === game.phase ? problem.text : null;
  const [busy, setBusy] = useState(false);
  // A two-step choice (pick, then confirm). Keyed by phase so it resets when the phase changes.
  const [choice, setChoice] = useState<{ phase: string; value: string | number } | null>(null);
  const picked = choice?.phase === game.phase ? choice.value : null;
  const pick = (value: string | number) => setChoice({ phase: game.phase, value });

  // The card that was just chosen, while the hand animates away. Keyed by phase like the choice.
  const [sendOff, setSendOff] = useState<{ phase: string; index: number } | null>(null);
  const leaving = sendOff?.phase === game.phase ? sendOff.index : null;

  /** Plays the hand-off animation, then sends the move. If the move fails the cards come back. */
  async function sendCards(index: number, action: Action, ms: number) {
    if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setBusy(true);
      setSendOff({ phase: game.phase, index });
      await new Promise((resolve) => setTimeout(resolve, ms));
    }
    await act(action);
    setSendOff(null);
  }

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

  // Every player choice is two steps: tap a name, then confirm. Nothing is sent until the confirm.
  const playerList = (hint: string, toAction: (id: string) => Action, confirm: string, danger = false) => (
    <>
      <div className="choices">
        {targets.map((id) => (
          <button
            key={id}
            className={`btn choice ${picked === id ? "selected" : ""}`}
            disabled={busy}
            aria-pressed={picked === id}
            onClick={() => pick(id)}
          >
            {name(id)}
          </button>
        ))}
      </div>
      <button
        className={`btn ${danger ? "danger" : "primary"}`}
        disabled={busy || typeof picked !== "string"}
        onClick={() => act(toAction(picked as string))}
      >
        {typeof picked === "string" ? `${confirm} ${name(picked)}` : "Choose a player"}
      </button>
      <p className="muted">{hint}</p>
    </>
  );

  // "pack": the President discards one card and the rest leave in an envelope.
  // "enact": the Chancellor's cards arrive in an envelope and the chosen one is played.
  const hand = (verb: string, toAction: (index: number) => Action, mode: "pack" | "enact") => {
    const cards = game.hand!;
    const slotClass = (i: number) => {
      if (leaving === null) return "";
      if (mode === "pack") return i === leaving ? "tossed" : "packed";
      return i === leaving ? "played" : "tossed";
    };
    return (
      <>
        <div className={`hand ${mode === "enact" ? "delivered" : ""}`}>
          {cards.map((card, i) => (
            <span
              key={i}
              className={`card-slot ${slotClass(i)}`}
              // how far this card sits from the middle of the hand, where the envelope is
              style={{ "--dx": `${((cards.length - 1) / 2 - i) * 6.2}rem` } as React.CSSProperties}
            >
              <PolicyCard policy={card} selected={picked === i} onClick={() => leaving === null && pick(i)} />
            </span>
          ))}
          {mode === "pack" && leaving !== null && (
            <span className="envelope-wrap sending">
              <Envelope />
            </span>
          )}
          {mode === "enact" && leaving === null && (
            <span className="envelope-wrap arriving">
              <Envelope />
            </span>
          )}
        </div>
        <button
          className="btn primary"
          disabled={busy || typeof picked !== "number"}
          onClick={() => sendCards(picked as number, toAction(picked as number), mode === "pack" ? PACK_MS : PLAY_MS)}
        >
          {verb}
        </button>
      </>
    );
  };

  let body: React.ReactNode;
  switch (game.phase) {
    case "nomination":
      body = isPresident ? (
        <>
          <h2>You are {theme.president}. Nominate a {theme.chancellor}.</h2>
          {playerList("Tap a player, then confirm.", (id) => ({ type: "nominate", playerId: id }), "Nominate")}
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
            <>
              <div className={`vote ${picked === "yes" || picked === "no" ? "has-pick" : ""}`}>
                <button
                  className={`btn yes ${picked === "yes" ? "selected" : ""}`}
                  disabled={busy}
                  aria-pressed={picked === "yes"}
                  onClick={() => pick("yes")}
                >
                  Yes
                </button>
                <button
                  className={`btn no ${picked === "no" ? "selected" : ""}`}
                  disabled={busy}
                  aria-pressed={picked === "no"}
                  onClick={() => pick("no")}
                >
                  No
                </button>
              </div>
              <button
                className="btn primary"
                disabled={busy || (picked !== "yes" && picked !== "no")}
                onClick={() => act({ type: "vote", yes: picked === "yes" })}
              >
                {picked === "yes" ? "Confirm vote: Yes" : picked === "no" ? "Confirm vote: No" : "Choose Yes or No"}
              </button>
            </>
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
          {hand("Discard the selected card", (index) => ({ type: "discard", index }), "pack")}
        </>
      ) : (
        <p>{president} is choosing which card to discard.</p>
      );
      break;

    case "chancellor_enact":
      body = game.hand ? (
        <>
          <h2>Choose one policy to enact. The other is discarded.</h2>
          {hand("Enact the selected policy", (index) => ({ type: "enact", index }), "enact")}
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
            {playerList("You will see which party they belong to.", (id) => ({ type: "investigate", playerId: id }), "Investigate")}
          </>
        );
      }
      break;
    }

    case "power_special_election":
      body = isPresident ? (
        <>
          <h2>Choose the next {theme.president}</h2>
          {playerList(
            "After their round, the presidency returns to the seat after yours.",
            (id) => ({ type: "chooseNextPresident", playerId: id }),
            "Make President:",
          )}
        </>
      ) : (
        <p>{president} is choosing the next {theme.president}.</p>
      );
      break;

    case "power_execute":
      body = isPresident ? (
        <>
          <h2>Choose a player to execute</h2>
          {playerList("This cannot be undone.", (id) => ({ type: "execute", playerId: id }), "Execute", true)}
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
