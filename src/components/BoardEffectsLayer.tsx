import { AnimatePresence, motion } from 'motion/react';
import { PLAYER_THEMES, type GridCoord, type PlayerColor } from '../board/boardConfig';
import { gridCoordToBoardPoint, type BoardPoint } from '../game/ludoEngine';

export interface DestinationHighlight {
  tokenId: string;
  color: PlayerColor;
  coord: GridCoord | null; // null = centre final home
  willCapture: boolean;
}

export interface BoardEffectBurst {
  id: number;
  kind: 'home-sparkle' | 'capture';
  point: BoardPoint;
  color: PlayerColor;
  label?: string;
}

interface BoardEffectsLayerProps {
  destinations: DestinationHighlight[];
  hoveredTokenId: string | null;
  effects: BoardEffectBurst[];
}

const SPARKLE_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315] as const;

/**
 * Renders legal destination target rings, capture impact bursts,
 * and final-home celebration sparkles synchronized with the board coordinate system.
 */
export function BoardEffectsLayer({
  destinations,
  hoveredTokenId,
  effects,
}: BoardEffectsLayerProps) {
  const visibleDestinations = hoveredTokenId
    ? destinations.filter((d) => d.tokenId === hoveredTokenId)
    : destinations;

  // Deduplicate identical destination cells when multiple tokens share a target
  const dedupedDestinations = visibleDestinations.filter((dest, idx, arr) => {
    const key = dest.coord ? `${dest.coord.row}-${dest.coord.col}` : 'center';
    return (
      arr.findIndex((item) => (item.coord ? `${item.coord.row}-${item.coord.col}` : 'center') === key) ===
      idx
    );
  });

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Legal destination cell highlights */}
      {dedupedDestinations.map((dest) => {
        const pt = dest.coord ? gridCoordToBoardPoint(dest.coord) : { xPct: 50, yPct: 50 };
        const theme = PLAYER_THEMES[dest.color];
        const isCenter = dest.coord === null;

        return (
          <div
            key={dest.coord ? `dest-${dest.coord.row}-${dest.coord.col}` : 'dest-center'}
            data-testid={
              dest.coord ? `dest-highlight-${dest.coord.row}-${dest.coord.col}` : 'dest-highlight-center'
            }
            style={{ left: `${pt.xPct}%`, top: `${pt.yPct}%` }}
            className={`absolute -translate-x-1/2 -translate-y-1/2 ${
              isCenter ? 'h-[14%] w-[14%]' : 'h-[6.5%] w-[6.5%]'
            } flex items-center justify-center`}
          >
            <div
              className="animate-ludo-dest-pulse h-full w-full rounded-full border-[2.5px]"
              style={{
                borderColor: dest.willCapture ? '#EF4444' : theme.fill,
                backgroundColor: dest.willCapture
                  ? 'rgba(239, 68, 68, 0.24)'
                  : `${theme.fill}33`,
                boxShadow: dest.willCapture
                  ? '0 0 12px rgba(239, 68, 68, 0.8)'
                  : `0 0 10px ${theme.fill}`,
              }}
            />
          </div>
        );
      })}

      {/* Capture impact & Final-Home sparkle bursts */}
      <AnimatePresence>
        {effects.map((effect) => {
          const theme = PLAYER_THEMES[effect.color];
          const isSparkle = effect.kind === 'home-sparkle';

          return (
            <motion.div
              key={effect.id}
              data-testid={`board-effect-${effect.kind}`}
              initial={{ opacity: 1 }}
              animate={{ opacity: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: isSparkle ? 1.15 : 0.9, ease: 'easeOut' }}
              style={{ left: `${effect.point.xPct}%`, top: `${effect.point.yPct}%` }}
              className="absolute z-50 -translate-x-1/2 -translate-y-1/2"
            >
              {/* Expanding shockwave ring */}
              <motion.div
                initial={{ scale: 0.3, opacity: 0.95 }}
                animate={{ scale: isSparkle ? 2.6 : 2.1, opacity: 0 }}
                transition={{ duration: isSparkle ? 0.95 : 0.65, ease: [0.16, 1, 0.3, 1] }}
                className="h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-3"
                style={{ borderColor: isSparkle ? '#FDE047' : theme.fill }}
              />

              {/* Radial sparkle / impact particles */}
              {SPARKLE_ANGLES.map((deg, i) => {
                const rad = (deg * Math.PI) / 180;
                const dist = isSparkle ? 38 + (i % 2) * 14 : 28 + (i % 2) * 10;
                const tx = Math.cos(rad) * dist;
                const ty = Math.sin(rad) * dist;
                return (
                  <motion.span
                    key={deg}
                    initial={{ x: 0, y: 0, scale: 1.15, opacity: 1 }}
                    animate={{ x: tx, y: ty, scale: 0.2, opacity: 0 }}
                    transition={{ duration: isSparkle ? 0.95 : 0.6, ease: [0.16, 1, 0.3, 1] }}
                    className="absolute top-0 left-0 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{
                      backgroundColor: i % 2 === 0 ? '#FEF08A' : theme.fill,
                      boxShadow: '0 0 8px rgba(254, 240, 138, 0.95)',
                    }}
                  />
                );
              })}

              {/* Floating feedback callout */}
              {effect.label && (
                <motion.div
                  initial={{ y: 4, scale: 0.75, opacity: 0 }}
                  animate={{ y: -28, scale: 1, opacity: [0, 1, 1, 0] }}
                  transition={{ duration: 0.95, times: [0, 0.18, 0.72, 1] }}
                  className="absolute top-0 left-0 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-950/90 px-2 py-0.5 text-[11px] font-bold tracking-wide text-[#FDE68A] shadow-lg ring-1 ring-[#FDE68A]/50"
                >
                  {effect.label}
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
