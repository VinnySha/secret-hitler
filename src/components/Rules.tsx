"use client";

import { useEffect, useRef, useState } from "react";
import type { PlayerView } from "@/engine/types";
import { theme } from "@/theme";

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th"];

function RulesText({ game }: { game: PlayerView }) {
  const players = game.seats.length;
  const powers = game.powers.flatMap((power, i) => (power ? [{ slot: i, power }] : []));
  return (
    <>
      <h3>Teams</h3>
      <p>
        Everyone is secretly a {theme.party.liberal} or a {theme.party.fascist}. One {theme.party.fascist} is{" "}
        {theme.roleInSentence.hitler}. {theme.team.liberal} know only their own role. {theme.team.fascist} know each
        other and who {theme.roleInSentence.hitler} is.{" "}
        {players <= 6
          ? `With ${players} players, ${theme.roleInSentence.hitler} also knows the other ${theme.party.fascist}.`
          : `With ${players} players, ${theme.roleInSentence.hitler} does not know who the ${theme.team.fascist} are.`}
      </p>

      <h3>How to win</h3>
      <ul>
        <li>
          <strong>{theme.team.liberal}:</strong> enact 5 {theme.policy.liberal} policies, or execute{" "}
          {theme.roleInSentence.hitler}.
        </li>
        <li>
          <strong>{theme.team.fascist}:</strong> enact 6 {theme.policy.fascist} policies, or get{" "}
          {theme.roleInSentence.hitler} elected {theme.chancellor} once 3 {theme.policy.fascist} policies are down.
        </li>
      </ul>

      <h3>Each round</h3>
      <ol>
        <li>The {theme.president} badge moves one seat each round. The {theme.president} nominates a {theme.chancellor}.</li>
        <li>
          Everyone alive votes Yes or No. The pair is elected only if Yes is more than half; a tie fails. Votes are
          shown once all are in.
        </li>
        <li>
          If elected, the {theme.president} draws 3 policies, discards 1 in secret, and passes 2 to the{" "}
          {theme.chancellor}, who discards 1 in secret and enacts the other.
        </li>
        <li>You may say anything about the cards you saw. Nobody can check.</li>
      </ol>

      <h3>Who can be {theme.chancellor}</h3>
      <p>
        The last elected {theme.president} and {theme.chancellor} cannot be nominated as {theme.chancellor}. With 5 or
        fewer players alive, only the last {theme.chancellor} is blocked. Anyone can be {theme.president}.
      </p>

      <h3>Failed votes</h3>
      <p>
        Each failed vote adds one to the counter. At 3, the top card of the draw pile is enacted with no power, term
        limits are cleared, and the counter resets. Enacting any policy also resets it.
      </p>

      <h3>Powers in this game ({players} players)</h3>
      <ul>
        {powers.map(({ slot, power }) => (
          <li key={slot}>
            <strong>
              {ORDINALS[slot]} {theme.policy.fascist} policy, {theme.power[power]}
              {slot === 4 ? " and veto" : ""}:
            </strong>{" "}
            {theme.powerHelp[power]}
            {slot === 4 ? ` ${theme.vetoHelp}` : ""}
          </li>
        ))}
      </ul>
      <p>A power is used by the {theme.president} who enacted that policy, before the next round.</p>

      <h3>The deck</h3>
      <p>
        17 policies: 6 {theme.policy.liberal} and 11 {theme.policy.fascist}. When fewer than 3 cards are left, the
        discards are shuffled back in.
      </p>
    </>
  );
}

/** A button that opens the rules in a dialog. */
export function RulesButton({ game }: { game: PlayerView }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  return (
    <>
      <button className="btn small" onClick={() => setOpen(true)}>
        Rules
      </button>
      <dialog
        ref={dialog}
        className="rules"
        aria-labelledby="rules-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
      >
        <div className="rules-body">
          <header className="rules-head">
            <h2 id="rules-title">How to play</h2>
            <button className="btn small" onClick={() => setOpen(false)}>
              Close
            </button>
          </header>
          {open && <RulesText game={game} />}
        </div>
      </dialog>
    </>
  );
}
