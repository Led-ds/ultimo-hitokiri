import type { Camera2D } from '../rendering/camera';

// Contrato mínimo de cena para manter a arquitetura desacoplada.
export interface Scene {
  onEnter?(): void;
  onExit?(): void;
  updateFixed(dtMs: number): void;
  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void;
}

export class SceneManager {
  private currentScene: Scene | null = null;

  get current(): Scene | null {
    return this.currentScene;
  }

  setScene(next: Scene): void {
    if (this.currentScene?.onExit) {
      this.currentScene.onExit();
    }
    this.currentScene = next;
    if (this.currentScene.onEnter) {
      this.currentScene.onEnter();
    }
  }

  updateFixed(dtMs: number): void {
    this.currentScene?.updateFixed(dtMs);
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    this.currentScene?.render(ctx, camera);
  }
}
