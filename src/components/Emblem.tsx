import type { Team } from "@/engine/types";

/**
 * Original marks for the two sides: a torch for the Liberals and a serpent's eye for the Fascists.
 * Drawn with the current text colour so they work on cards, the board and plain backgrounds.
 */
export function Emblem({ team, size = 24 }: { team: Team; size?: number }) {
  return (
    <svg className="emblem" viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      {team === "liberal" ? (
        <g fill="currentColor">
          <path d="M12 1.5c2.6 3 4.2 5.2 4.2 7.6a4.2 4.2 0 0 1-8.4 0c0-1.5.7-2.8 1.7-4 .3 1 .8 1.7 1.5 2.1-.2-2 .1-3.9 1-5.7Z" />
          <path d="M8.6 14.6h6.8l-.5 1.9H9.1Z" />
          <path d="M9.5 17.6h5l-1 4.9h-3Z" />
        </g>
      ) : (
        <g fill="none" stroke="currentColor" strokeLinejoin="round">
          <path d="M12 2 22 12 12 22 2 12Z" strokeWidth="1.6" />
          <path
            d="M5.5 12c3.2-4 9.8-4 13 0-3.2 4-9.8 4-13 0Zm5.7-2.4h1.6v4.8h-1.6Z"
            fill="currentColor"
            fillRule="evenodd"
            stroke="none"
          />
        </g>
      )}
    </svg>
  );
}

/** The two-C monogram from the site icon, used as the seal on card backs. */
export function Monogram({ size = 64 }: { size?: number }) {
  return (
    <svg className="monogram" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <circle cx="32" cy="32" r="29" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="32" cy="32" r="25" fill="none" stroke="currentColor" strokeWidth="0.75" strokeDasharray="1.5 3" />
      <g fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">
        <path d="M30.2 26.3 A8 8 0 1 0 30.2 37.7" />
        <path d="M47.2 26.3 A8 8 0 1 0 47.2 37.7" />
      </g>
    </svg>
  );
}

/** The envelope that carries policy cards from the President to the Chancellor. The flap is animated in CSS. */
export function Envelope() {
  return (
    <svg className="envelope" viewBox="0 0 120 84" width="120" height="84" aria-hidden="true">
      <rect x="2" y="12" width="116" height="70" rx="7" fill="#e8dcc0" stroke="#b79a55" strokeWidth="2" />
      <path d="M3 80 46 46M117 80 74 46" fill="none" stroke="#b79a55" strokeWidth="2" />
      <path className="envelope-flap" d="M3 13h114L60 56Z" fill="#f3e9d0" stroke="#b79a55" strokeWidth="2" strokeLinejoin="round" />
      <circle className="envelope-seal" cx="60" cy="50" r="8" fill="#b8402e" stroke="#7d2a1e" strokeWidth="1.5" />
    </svg>
  );
}
