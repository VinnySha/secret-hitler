"use client";

import { useState } from "react";
import type { PlayerView, Policy } from "@/engine/types";
import { theme } from "@/theme";

export function PolicyCard({
  policy,
  selected,
  onClick,
}: {
  policy: Policy;
  selected?: boolean;
  onClick?: () => void;
}) {
  const label = `${theme.policy[policy]} policy`;
  if (!onClick) {
    return (
      <span className={`policy ${policy}`} aria-label={label}>
        {theme.policy[policy]}
      </span>
    );
  }
  return (
    <button className={`policy ${policy} ${selected ? "selected" : ""}`} onClick={onClick} aria-pressed={selected}>
      {theme.policy[policy]}
    </button>
  );
}

const ORDINALS = ["1st", "2nd", "3rd", "4th", "5th", "6th"];

interface Help {
  title: string;
  text: string;
}

function fascistHelp(game: PlayerView, i: number): Help | null {
  const power = game.powers[i];
  if (i === 5) return { title: `6th ${theme.policy.fascist} policy`, text: theme.fascistWinHelp };
  if (!power) return null;
  return {
    title: `${ORDINALS[i]} ${theme.policy.fascist} policy: ${theme.power[power]}${i === 4 ? " + veto" : ""}`,
    text: i === 4 ? `${theme.powerHelp[power]} ${theme.vetoHelp}` : theme.powerHelp[power],
  };
}

export function Tracks({ game }: { game: PlayerView }) {
  // The explanation shows on hover or keyboard focus, and a tap pins it open (phones have no hover).
  const [hovered, setHovered] = useState<string | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const shown = pinned ?? hovered;

  const slot = (key: string, filled: boolean, help: Help | null, content: React.ReactNode) => (
    <li key={key} className={filled ? "filled" : ""}>
      {help ? (
        <button
          className="slot"
          aria-label={`${help.title}. ${help.text}`}
          aria-expanded={shown === key}
          onMouseEnter={() => setHovered(key)}
          onMouseLeave={() => setHovered(null)}
          onFocus={() => setHovered(key)}
          onBlur={() => {
            setHovered(null);
            setPinned(null);
          }}
          onClick={() => {
            setPinned(pinned === key ? null : key);
            if (pinned === key) setHovered(null);
          }}
        >
          {content}
        </button>
      ) : (
        content
      )}
    </li>
  );

  const helpBox = (prefix: string, help: Help | null) =>
    help &&
    shown?.startsWith(prefix) && (
      <p className="slot-help" role="tooltip">
        <strong>{help.title}.</strong> {help.text}
      </p>
    );

  const liberalWin: Help = { title: `5th ${theme.policy.liberal} policy`, text: theme.liberalWinHelp };
  const shownFascist = shown?.startsWith("f") ? fascistHelp(game, Number(shown.slice(1))) : null;

  return (
    <section className="tracks" aria-label="Board">
      <div className="track liberal">
        <span className="track-label">{theme.team.liberal}</span>
        <ol>
          {Array.from({ length: 5 }, (_, i) =>
            slot(
              `l${i}`,
              i < game.liberalEnacted,
              i === 4 ? liberalWin : null,
              i === 4 && (
                <>
                  <span className="slot-icon">★</span>
                  <span className="slot-text">Win</span>
                </>
              ),
            ),
          )}
        </ol>
        {helpBox("l", liberalWin)}
      </div>
      <div className="track fascist">
        <span className="track-label">{theme.team.fascist}</span>
        <div className="cryptic-bar">
          <span className={game.fascistEnacted >= 3 ? "active" : ""}>{theme.crypticRule}</span>
        </div>
        <ol>
          {game.powers.map((power, i) =>
            slot(
              `f${i}`,
              i < game.fascistEnacted,
              fascistHelp(game, i),
              <>
                {power && <span className="slot-icon">{theme.powerIcon[power]}</span>}
                {i === 5 && <span className="slot-icon">★</span>}
                <span className="slot-text">
                  {i === 5 ? "Win" : power ? theme.power[power] : ""}
                  {i === 4 ? " + veto" : ""}
                </span>
              </>,
            ),
          )}
        </ol>
        {helpBox("f", shownFascist)}
      </div>
      <div className="counters">
        <span title="Failed governments in a row. At 3 the top card is enacted.">
          Failed votes{" "}
          <span className="pips" aria-label={`${game.electionTracker} of 3`}>
            {[0, 1, 2].map((i) => (
              <i key={i} className={i < game.electionTracker ? "on" : ""} />
            ))}
          </span>
        </span>
        <span>Draw pile {game.drawCount}</span>
        <span>Discards {game.discardCount}</span>
        {game.vetoUnlocked && <span className="tag gold">Veto unlocked</span>}
      </div>
    </section>
  );
}
