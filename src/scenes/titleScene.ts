import type { Scene } from '../core/scene';
import {
  BRIDGE_WORLD_WIDTH,
  BridgeEnvironment,
  getBridgeSurfaceY,
} from '../rendering/bridgeEnvironment';
import type { Camera2D } from '../rendering/camera';
import { drawSumieCharacter, REN_POSES } from '../rendering/sumieCharacter';

// Cena de fundo da Tela Inicial: ponte de madeira sob chuva com Ren pintado em guarda.
export class TitleScene implements Scene {
  private readonly camera: Camera2D;
  private readonly environment = new BridgeEnvironment();
  private timeMs = 0;

  constructor(camera: Camera2D) {
    this.camera = camera;
  }

  onEnter(): void {
    this.camera.setWorldWidth(BRIDGE_WORLD_WIDTH);
    this.camera.setZoomTarget(1, 0);
    this.camera.snapTo(1180, getBridgeSurfaceY(1180) - 68);
    this.environment.setWindStrength(1.05);
  }

  setReducedEffects(reduced: boolean): void {
    this.environment.setReducedEffects(reduced);
  }

  updateFixed(dtMs: number): void {
    this.timeMs += dtMs;
    this.environment.update(dtMs, this.camera.x);
    // Deriva bem sutil na ponte para dar vida à tela inicial
    const focusX = 1180 + Math.sin(this.timeMs * 0.00035) * 28;
    this.camera.follow(focusX, getBridgeSurfaceY(focusX) - 68, 0.05);
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    this.environment.renderBackground(ctx, camera);

    // Ren pintado à esquerda do centro, olhando para a ponte sob a chuva
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    const renX = 1015;
    const renY = getBridgeSurfaceY(renX);
    const breath = Math.sin(this.timeMs * 0.003) * 1.4;
    drawSumieCharacter(ctx, {
      x: renX,
      y: renY,
      facing: 1,
      pose: { ...REN_POSES.guard, hipDrop: REN_POSES.guard.hipDrop + breath },
      kind: 'ren',
      visualStyle: 'painted',
    });

    ctx.restore();

    this.environment.renderForegroundRain(ctx, camera);
  }
}
