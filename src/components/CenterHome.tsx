import { PLAYER_THEMES } from '../board/boardConfig';

interface CenterHomeProps {
  gridPositionClass: string;
}

/**
 * 3x3 centre finish area divided into four symmetrical coloured triangles:
 * - Left: Red (meets Red home lane)
 * - Top: Green (meets Green home lane)
 * - Right: Yellow (meets Yellow home lane)
 * - Bottom: Blue (meets Blue home lane)
 */
export function CenterHome({ gridPositionClass }: CenterHomeProps) {
  return (
    <div
      data-testid="center-home"
      aria-label="Centre home finish triangles"
      className={`${gridPositionClass} relative overflow-hidden bg-[#FCFDFE]`}
    >
      <svg
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="block h-full w-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="center-highlight" cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0.06" />
          </radialGradient>
        </defs>

        {/* Top triangle: Green */}
        <polygon
          data-testid="center-triangle-green"
          points="0,0 100,0 50,50"
          fill={PLAYER_THEMES.green.fill}
        />

        {/* Right triangle: Yellow */}
        <polygon
          data-testid="center-triangle-yellow"
          points="100,0 100,100 50,50"
          fill={PLAYER_THEMES.yellow.fill}
        />

        {/* Bottom triangle: Blue */}
        <polygon
          data-testid="center-triangle-blue"
          points="100,100 0,100 50,50"
          fill={PLAYER_THEMES.blue.fill}
        />

        {/* Left triangle: Red */}
        <polygon
          data-testid="center-triangle-red"
          points="0,100 0,0 50,50"
          fill={PLAYER_THEMES.red.fill}
        />

        {/* Subtle unified satin sheen */}
        <rect x="0" y="0" width="100" height="100" fill="url(#center-highlight)" />

        {/* Crisp diagonal dividers */}
        <line x1="0" y1="0" x2="100" y2="100" stroke="#243044" strokeWidth="1.4" />
        <line x1="100" y1="0" x2="0" y2="100" stroke="#243044" strokeWidth="1.4" />

        {/* Classic subtle golden centre crown/star medallion at the vertex */}
        <circle
          cx="50"
          cy="50"
          r="11.5"
          fill="#FFFDF5"
          stroke="#243044"
          strokeWidth="1.35"
        />
        <circle
          cx="50"
          cy="50"
          r="9"
          fill="#F5C542"
          stroke="#B57C24"
          strokeWidth="0.9"
        />
        <path
          d="M50 43.8l1.65 3.35 3.7.54-2.68 2.61.63 3.69L50 52.25l-3.3 1.74.63-3.69-2.68-2.61 3.7-.54L50 43.8z"
          fill="#FFFBEB"
          stroke="#92580E"
          strokeWidth="0.7"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}
