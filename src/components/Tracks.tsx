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

export function Tracks({ game }: { game: PlayerView }) {
  return (
    <section className="tracks" aria-label="Board">
      <div className="track liberal">
        <span className="track-label">{theme.team.liberal}</span>
        <ol>
          {Array.from({ length: 5 }, (_, i) => (
            <li key={i} className={i < game.liberalEnacted ? "filled" : ""}>
              {i === 4 && (
                <>
                  <span className="slot-icon">★</span>
                  <span className="slot-text">Win</span>
                </>
              )}
            </li>
          ))}
        </ol>
      </div>
      <div className="track fascist">
        <span className="track-label">{theme.team.fascist}</span>
        <div className="cryptic-bar">
          <span className={game.fascistEnacted >= 3 ? "active" : ""}>{theme.crypticRule}</span>
        </div>
        <ol>
          {game.powers.map((power, i) => (
            <li key={i} className={i < game.fascistEnacted ? "filled" : ""}>
              {power && <span className="slot-icon">{theme.powerIcon[power]}</span>}
              {i === 5 && <span className="slot-icon">★</span>}
              <span className="slot-text">
                {i === 5 ? "Win" : power ? theme.power[power] : ""}
                {i === 4 ? " + veto" : ""}
              </span>
            </li>
          ))}
        </ol>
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
