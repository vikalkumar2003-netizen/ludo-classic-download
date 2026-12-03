import { useMemo } from 'react';
import type { PlayerColor } from '../board/boardConfig';
import {
  FINISH_PROGRESS,
  getTokenBoardPoint,
  type BoardPoint,
  type TokenState,
} from '../game/ludoEngine';
import { LudoToken } from './LudoToken';

interface TokenLayerProps {
  tokens: TokenState[];
  activeColor: PlayerColor;
  legalTokenIds: ReadonlySet<string>;
  animatedOverrides: Record<string, BoardPoint>;
  hoppingTokenId: string | null;
  leavingBaseTokenId: string | null;
  capturedTokenIds: ReadonlySet<string>;
  shakingTokenId: string | null;
  readOnly?: boolean;
  onSelectToken: (tokenId: string) => void;
  onHoverToken: (tokenId: string | null) => void;
}

const CLUSTER_OFFSETS: Record<number, ReadonlyArray<{ dx: number; dy: number }>> = {
  1: [{ dx: 0, dy: 0 }],
  2: [
    { dx: -1.35, dy: 0 },
    { dx: 1.35, dy: 0 },
  ],
  3: [
    { dx: 0, dy: -1.15 },
    { dx: -1.3, dy: 0.95 },
    { dx: 1.3, dy: 0.95 },
  ],
  4: [
    { dx: -1.25, dy: -1.0 },
    { dx: 1.25, dy: -1.0 },
    { dx: -1.25, dy: 1.0 },
    { dx: 1.25, dy: 1.0 },
  ],
};

/**
 * Computes exact rendered positions for all participating tokens,
 * neatly fanning multiple tokens that share the same track square.
 */
export function TokenLayer({
  tokens,
  activeColor,
  legalTokenIds,
  animatedOverrides,
  hoppingTokenId,
  leavingBaseTokenId,
  capturedTokenIds,
  shakingTokenId,
  readOnly = false,
  onSelectToken,
  onHoverToken,
}: TokenLayerProps) {
  const positionedTokens = useMemo(() => {
    const finishedCountByColor: Record<PlayerColor, number> = {
      red: 0,
      green: 0,
      yellow: 0,
      blue: 0,
    };

    const rawPoints = tokens.map((token) => {
      const override = animatedOverrides[token.id];
      if (override) {
        return { token, point: override, groupKey: `anim-${token.id}` };
      }

      if (token.progress === FINISH_PROGRESS) {
        const idx = finishedCountByColor[token.color];
        finishedCountByColor[token.color] = idx + 1;
        return {
          token,
          point: getTokenBoardPoint(token, idx),
          groupKey: `finished-${token.id}`,
        };
      }

      const point = getTokenBoardPoint(token, 0);
      const groupKey =
        token.progress === -1
          ? `base-${token.id}`
          : `cell-${point.xPct.toFixed(2)}-${point.yPct.toFixed(2)}`;

      return { token, point, groupKey };
    });

    const groups = new Map<string, typeof rawPoints>();
    for (const item of rawPoints) {
      const list = groups.get(item.groupKey) ?? [];
      list.push(item);
      groups.set(item.groupKey, list);
    }

    return rawPoints.map((item) => {
      const siblings = groups.get(item.groupKey)!;
      const count = siblings.length;
      const rank = siblings.findIndex((s) => s.token.id === item.token.id);
      const offsets = CLUSTER_OFFSETS[Math.min(count, 4)] ?? CLUSTER_OFFSETS[4];
      const offset = offsets[rank % offsets.length];

      const isMovable = legalTokenIds.has(item.token.id);
      const isFinished = item.token.progress === FINISH_PROGRESS;
      const isAnimating =
        hoppingTokenId === item.token.id ||
        leavingBaseTokenId === item.token.id ||
        capturedTokenIds.has(item.token.id);

      let scale = 1;
      if (isFinished) {
        scale = 0.72;
      } else if (count >= 3) {
        scale = 0.78;
      } else if (count === 2) {
        scale = 0.86;
      } else if (item.token.progress === -1) {
        scale = 0.96;
      }

      let zIndex = 20 + rank;
      if (item.token.color === activeColor) zIndex += 10;
      if (isMovable) zIndex += 25;
      if (isAnimating) zIndex += 40;

      return {
        token: item.token,
        xPct: item.point.xPct + offset.dx,
        yPct: item.point.yPct + offset.dy,
        scale,
        zIndex,
        isMovable,
        isFinished,
      };
    });
  }, [
    tokens,
    animatedOverrides,
    legalTokenIds,
    activeColor,
    hoppingTokenId,
    leavingBaseTokenId,
    capturedTokenIds,
  ]);

  return (
    <>
      {positionedTokens.map(({ token, xPct, yPct, scale, zIndex, isMovable, isFinished }) => (
        <LudoToken
          key={token.id}
          id={token.id}
          color={token.color}
          spotIndex={token.spotIndex}
          xPct={xPct}
          yPct={yPct}
          scale={scale}
          zIndex={zIndex}
          isMovable={isMovable}
          isAnimatingHop={hoppingTokenId === token.id}
          isLeavingBase={leavingBaseTokenId === token.id}
          isBeingCaptured={capturedTokenIds.has(token.id)}
          isShaking={shakingTokenId === token.id}
          isFinished={isFinished}
          readOnly={readOnly}
          onSelect={onSelectToken}
          onHoverChange={onHoverToken}
        />
      ))}
    </>
  );
}
