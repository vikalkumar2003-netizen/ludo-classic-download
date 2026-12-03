import type { ArrowDirection } from '../board/boardConfig';

interface StarIconProps {
  variant: 'on-color' | 'on-white';
  strokeColor?: string;
}

/**
 * Classic 5-pointed traditional Indian Ludo safe-square star.
 */
export function StarIcon({ variant, strokeColor }: StarIconProps) {
  const isOnColor = variant === 'on-color';

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-[66%] w-[66%] drop-shadow-[0_1px_1px_rgba(15,23,42,0.18)]"
    >
      <path
        d="M12 2.25l2.88 5.84 6.45.94-4.66 4.54 1.1 6.42L12 16.96l-5.77 3.03 1.1-6.42L2.67 9.03l6.45-.94L12 2.25z"
        fill={isOnColor ? '#FFFFFF' : 'none'}
        stroke={isOnColor ? (strokeColor ?? 'rgba(15, 23, 42, 0.35)') : '#334155'}
        strokeWidth={isOnColor ? '1.35' : '1.75'}
        strokeLinejoin="round"
      />
      {!isOnColor && (
        <path
          d="M12 5.4l1.82 3.68 4.06.59-2.94 2.86.69 4.05L12 14.67l-3.63 1.91.69-4.05-2.94-2.86 4.06-.59L12 5.4z"
          fill="#CBD5E1"
          fillOpacity="0.45"
        />
      )}
    </svg>
  );
}

interface EntryArrowIconProps {
  direction: ArrowDirection;
  fill: string;
}

const ARROW_ROTATION_CLASS: Record<ArrowDirection, string> = {
  right: 'rotate-0',
  down: 'rotate-90',
  left: 'rotate-180',
  up: '-rotate-90',
};

/**
 * Directional chevron indicating entry from the outer loop into a coloured home lane.
 */
export function EntryArrowIcon({ direction, fill }: EntryArrowIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={`h-[56%] w-[56%] ${ARROW_ROTATION_CLASS[direction]}`}
    >
      <path
        d="M5 12h11.5m0 0-4.5-4.5m4.5 4.5-4.5 4.5"
        fill="none"
        stroke={fill}
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Compact four-colour diamond crest flanking the LUDO CLASSIC title lockup.
 */
export function FourColorDiamond() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4">
      <polygon points="12,1 23,12 12,12" fill="#1EA849" />
      <polygon points="12,1 12,12 1,12" fill="#E52421" />
      <polygon points="12,23 1,12 12,12" fill="#1E75E6" />
      <polygon points="12,23 23,12 12,12" fill="#F7C600" />
      <polygon
        points="12,1 23,12 12,23 1,12"
        fill="none"
        stroke="#FDE68A"
        strokeWidth="1.2"
      />
    </svg>
  );
}
