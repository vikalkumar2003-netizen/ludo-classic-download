import { motion } from 'motion/react';
import { PLAYER_THEMES, type PlayerColor } from '../board/boardConfig';

interface LudoTokenProps {
  id: string;
  color: PlayerColor;
  spotIndex: number;
  xPct: number;
  yPct: number;
  scale: number;
  zIndex: number;
  isMovable: boolean;
  isAnimatingHop: boolean;
  isLeavingBase: boolean;
  isBeingCaptured: boolean;
  isShaking: boolean;
  isFinished: boolean;
  readOnly?: boolean;
  onSelect: (tokenId: string) => void;
  onHoverChange?: (tokenId: string | null) => void;
}

const PIN_PALETTES: Record<
  PlayerColor,
  {
    highlight: string;
    body: string;
    shade: string;
    outline: string;
    coreLight: string;
    coreDark: string;
    halo: string;
  }
> = {
  red: {
    highlight: '#FF6B66',
    body: '#E52421',
    shade: '#9B110E',
    outline: '#5C0B09',
    coreLight: '#FF8580',
    coreDark: '#B91C1C',
    halo: 'rgba(255, 91, 87, 0.92)',
  },
  green: {
    highlight: '#5CE085',
    body: '#1EA849',
    shade: '#0E662A',
    outline: '#093D19',
    coreLight: '#7AF09F',
    coreDark: '#15803D',
    halo: 'rgba(74, 222, 128, 0.92)',
  },
  yellow: {
    highlight: '#FFF07A',
    body: '#F7C600',
    shade: '#B88700',
    outline: '#694900',
    coreLight: '#FEF08A',
    coreDark: '#CA8A04',
    halo: 'rgba(253, 224, 71, 0.95)',
  },
  blue: {
    highlight: '#6CB1FF',
    body: '#1E75E6',
    shade: '#0F4596',
    outline: '#0A2959',
    coreLight: '#93C5FD',
    coreDark: '#1D4ED8',
    halo: 'rgba(96, 165, 250, 0.92)',
  },
};

/**
 * 3D map-pin / location-marker shaped Ludo token:
 * - Rounded circular upper head with crisp white inner circular ring & glossy 3D highlight
 * - Smoothly tapered lower body ending in a clearly visible pointed tip
 * - Pointed tip anchored directly at the centre of the movement cell or base circle
 * - Subtle dark outline, grounded shadow that softens while hopping, and selection halo
 */
export function LudoToken({
  id,
  color,
  spotIndex,
  xPct,
  yPct,
  scale,
  zIndex,
  isMovable,
  isAnimatingHop,
  isLeavingBase,
  isBeingCaptured,
  isShaking,
  isFinished,
  readOnly = false,
  onSelect,
  onHoverChange,
}: LudoTokenProps) {
  const palette = PIN_PALETTES[color];
  const theme = PLAYER_THEMES[color];
  const bodyGradId = `pin-body-${id}`;
  const coreGradId = `pin-core-${id}`;

  const isAirborne = isAnimatingHop || isLeavingBase;

  const hopY = isLeavingBase
    ? [0, -18, 0]
    : isAnimatingHop
      ? [0, -11, 0]
      : isMovable
        ? [0, -4, 0]
        : 0;

  return (
    <motion.button
      type="button"
      data-testid={`token-${id}`}
      data-token-shape="map-pin"
      data-color={color}
      data-movable={isMovable ? 'true' : 'false'}
      data-finished={isFinished ? 'true' : 'false'}
      aria-label={
        isMovable
          ? `Move ${theme.name} token ${spotIndex + 1}`
          : `${theme.name} token ${spotIndex + 1}`
      }
      disabled={readOnly}
      tabIndex={readOnly ? -1 : undefined}
      onClick={() => {
        if (!readOnly) onSelect(id);
      }}
      onMouseEnter={() => !readOnly && isMovable && onHoverChange?.(id)}
      onMouseLeave={() => !readOnly && onHoverChange?.(null)}
      onFocus={() => !readOnly && isMovable && onHoverChange?.(id)}
      onBlur={() => !readOnly && onHoverChange?.(null)}
      initial={false}
      animate={{
        left: `${xPct}%`,
        top: `${yPct}%`,
        scale: isBeingCaptured ? [scale, scale * 0.76, scale] : scale,
        opacity: isBeingCaptured ? [1, 0.72, 1] : 1,
      }}
      transition={{
        left: {
          duration: isBeingCaptured ? 0.42 : isLeavingBase ? 0.34 : 0.145,
          ease: [0.22, 1, 0.36, 1],
        },
        top: {
          duration: isBeingCaptured ? 0.42 : isLeavingBase ? 0.34 : 0.145,
          ease: [0.22, 1, 0.36, 1],
        },
        scale: { duration: 0.2 },
      }}
      style={{ zIndex }}
      className={`${readOnly ? 'pointer-events-none' : 'pointer-events-auto'} absolute h-[7.6%] w-[5.8%] -translate-x-1/2 -translate-y-[88%] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
        !readOnly && isMovable ? 'cursor-pointer' : 'cursor-default'
      } ${isShaking ? 'animate-ludo-shake' : ''}`}
    >
      {/* Pulsing selection halo ring grounded right under the map-pin's pointed tip */}
      {isMovable && (
        <span
          aria-hidden="true"
          className="animate-ludo-halo pointer-events-none absolute bottom-[2%] left-1/2 h-[44%] w-[96%] -translate-x-1/2 rounded-full border-2 border-white shadow-[0_0_12px_rgba(255,255,255,0.95)]"
          style={{ backgroundColor: palette.halo, opacity: 0.36 }}
        />
      )}

      {/* Grounded contact shadow beneath the pointed tip (expands & softens while hopping) */}
      <motion.span
        aria-hidden="true"
        animate={{
          scale: isAirborne ? [1, 0.65, 1] : isMovable ? [1, 0.82, 1] : 1,
          opacity: isAirborne ? [0.46, 0.22, 0.46] : 0.46,
        }}
        transition={
          isAirborne
            ? { duration: isLeavingBase ? 0.34 : 0.145, ease: 'easeOut' }
            : isMovable
              ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.14 }
        }
        className="pointer-events-none absolute bottom-[2%] left-1/2 h-[14%] w-[62%] -translate-x-1/2 rounded-full bg-slate-950/75 blur-[1.5px]"
      />

      {/* Raised 3D Map-Pin Silhouette */}
      <motion.span
        animate={{ y: hopY }}
        transition={
          isLeavingBase
            ? { duration: 0.34, ease: [0.22, 1, 0.36, 1] }
            : isAnimatingHop
              ? { duration: 0.145, ease: 'easeOut' }
              : isMovable
                ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                : { duration: 0.14 }
        }
        className="relative block h-full w-full"
      >
        <svg
          viewBox="0 0 40 52"
          aria-hidden="true"
          className="h-full w-full overflow-visible drop-shadow-[0_2px_2px_rgba(2,6,23,0.42)]"
        >
          <defs>
            <linearGradient id={bodyGradId} x1="18%" y1="8%" x2="84%" y2="88%">
              <stop offset="0%" stopColor={palette.highlight} />
              <stop offset="42%" stopColor={palette.body} />
              <stop offset="100%" stopColor={palette.shade} />
            </linearGradient>
            <radialGradient id={coreGradId} cx="36%" cy="30%" r="68%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.82" />
              <stop offset="28%" stopColor={palette.coreLight} />
              <stop offset="72%" stopColor={palette.body} />
              <stop offset="100%" stopColor={palette.coreDark} />
            </radialGradient>
          </defs>

          {/* Outer coloured location/map-pin body narrowing smoothly into a crisp pointed tip at (20, 47.2) */}
          <path
            d="M20 3.2 C10.8 3.2 4.2 9.8 4.2 18.8 C4.2 27.6 13.6 37.8 18.9 46.5 C19.4 47.3 20.6 47.3 21.1 46.5 C26.4 37.8 35.8 27.6 35.8 18.8 C35.8 9.8 29.2 3.2 20 3.2 Z"
            fill={`url(#${bodyGradId})`}
            stroke={palette.outline}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />

          {/* Subtle glossy rim sheen along the top-left curve of the pin */}
          <path
            d="M8.8 15.8 C9.8 9.9 14.3 6.2 20 6.2"
            fill="none"
            stroke="#FFFFFF"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeLinecap="round"
          />

          {/* Crisp white circular highlight ring around the upper circular section */}
          <circle
            cx="20"
            cy="18.6"
            r="9.8"
            fill="#FFFFFF"
            stroke="rgba(15, 23, 42, 0.16)"
            strokeWidth="0.7"
          />

          {/* Coloured glossy 3D inner medallion inside the white circular ring */}
          <circle
            cx="20"
            cy="18.6"
            r="6.6"
            fill={`url(#${coreGradId})`}
            stroke={palette.shade}
            strokeWidth="0.8"
          />

          {/* Polished specular 3D highlight dot on upper dome */}
          <ellipse
            cx="17.6"
            cy="16.0"
            rx="2.3"
            ry="1.35"
            transform="rotate(-28 17.6 16.0)"
            fill="#FFFFFF"
            fillOpacity="0.88"
          />
        </svg>
      </motion.span>
    </motion.button>
  );
}
