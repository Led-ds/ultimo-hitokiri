import {
  computePaintedSwordWorld,
  drawPaintedCharacter,
  PAINTED_SVG_SCALE,
  REN_PARTS,
} from './paintedRig';
import type { CharacterPose, SwordTipWorld } from './sumieCharacter';

// Fachada de compatibilidade: delega 100% para o rig genérico em paintedRig.ts.
export const REN_SVG_SCALE = PAINTED_SVG_SCALE;
export const REN_PAINTED_PARTS = REN_PARTS.partsMeta;

export interface DrawRenPaintedOptions {
  readonly x: number;
  readonly y: number;
  readonly facing: 1 | -1;
  readonly pose: CharacterPose;
  readonly alpha?: number;
  readonly highlightDanger?: boolean;
  readonly parryGlow?: boolean;
}

export function computeRenSwordWorld(opts: DrawRenPaintedOptions): SwordTipWorld {
  return computePaintedSwordWorld({ ...opts, kind: 'ren' });
}

export function drawRenPainted(
  ctx: CanvasRenderingContext2D,
  opts: DrawRenPaintedOptions,
): SwordTipWorld {
  return drawPaintedCharacter(ctx, { ...opts, kind: 'ren' });
}
