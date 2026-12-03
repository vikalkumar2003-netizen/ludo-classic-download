import { motion } from 'motion/react';
import type { PlayerColor } from '../board/boardConfig';

interface Dice3DProps {
  color: PlayerColor;
  value: number;
  rollCount: number;
  isRolling: boolean;
}

/**
 * Target 3D Euler angles (degrees) bringing each numbered face squarely to the viewer.
 */
const FACE_ANGLES: Record<number, { x: number; y: number }> = {
  1: { x: 0, y: 0 },
  2: { x: 0, y: -90 },
  3: { x: -90, y: 0 },
  4: { x: 90, y: 0 },
  5: { x: 0, y: 90 },
  6: { x: 180, y: 0 },
};

/**
 * 3x3 grid slot positions (0..8) for crisp black pips on faces 1 through 6.
 */
const PIP_LAYOUTS: Record<number, readonly number[]> = {
  1: [4],
  2: [2, 6],
  3: [2, 4, 6],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
};

function DiceFace({ faceNumber, faceClass }: { faceNumber: number; faceClass: string }) {
  const activeSlots = PIP_LAYOUTS[faceNumber];
  return (
    <div className={`dice-face-sm ${faceClass}`}>
      {Array.from({ length: 9 }, (_, slot) => (
        <span
          key={slot}
          className={activeSlots.includes(slot) ? 'dice-pip-sm' : 'h-1.5 w-1.5 opacity-0'}
        />
      ))}
    </div>
  );
}

/**
 * Independent 3D white cube die with rounded corners, black dots (1-6),
 * multi-axis tumble, natural bounce-arc, and subtle grounded shadow.
 */
export function Dice3D({ color, value, rollCount, isRolling }: Dice3DProps) {
  const safeVal = Math.max(1, Math.min(6, value));
  const target = FACE_ANGLES[safeVal];

  // Monotonic spins per-player so only THIS player's cube animates when they roll
  const finalX = target.x + rollCount * 720;
  const finalY = target.y + rollCount * 720;

  return (
    <div className="relative flex items-center justify-center">
      {/* Grounded contact shadow */}
      <motion.div
        aria-hidden="true"
        animate={{
          scale: isRolling ? [1, 0.72, 1.08, 1] : 1,
          opacity: isRolling ? [0.46, 0.22, 0.52, 0.44] : 0.44,
        }}
        transition={{ duration: 0.62, ease: [0.16, 1, 0.3, 1] }}
        className="pointer-events-none absolute -bottom-1.5 h-2.5 w-10 rounded-full bg-black/70 blur-[3px]"
      />

      {/* Toss & natural bounce arc */}
      <motion.div
        animate={{
          y: isRolling ? [0, -13, 2, -4, 0] : 0,
          scale: isRolling ? [1, 1.12, 0.96, 1.03, 1] : 1,
        }}
        transition={{
          duration: 0.62,
          times: [0, 0.35, 0.72, 0.88, 1],
          ease: [0.16, 1, 0.3, 1],
        }}
        className="dice-scene-sm"
      >
        <motion.div
          data-testid={`dice-cube-${color}`}
          data-dice-value={safeVal}
          data-roll-count={rollCount}
          data-rolling={isRolling ? 'true' : 'false'}
          animate={{
            rotateX: finalX,
            rotateY: finalY,
          }}
          transition={{
            duration: rollCount === 0 ? 0 : 0.62,
            ease: [0.18, 0.88, 0.24, 1],
          }}
          className="dice-cube"
        >
          <DiceFace faceNumber={1} faceClass="dice-face-sm-1" />
          <DiceFace faceNumber={2} faceClass="dice-face-sm-2" />
          <DiceFace faceNumber={3} faceClass="dice-face-sm-3" />
          <DiceFace faceNumber={4} faceClass="dice-face-sm-4" />
          <DiceFace faceNumber={5} faceClass="dice-face-sm-5" />
          <DiceFace faceNumber={6} faceClass="dice-face-sm-6" />
        </motion.div>
      </motion.div>
    </div>
  );
}
