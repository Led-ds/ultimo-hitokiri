import './style.css';
import { COMBAT_CONFIG } from './combat/config';
import { GameLoop } from './core/gameLoop';
import { SceneManager } from './core/scene';
import { Camera2D } from './rendering/camera';
import { ViewportController } from './rendering/viewport';
import { CombatLabScene } from './scenes/combatLabScene';
import { DebugPanel } from './ui/debugPanel';

const appEl = document.getElementById('app');
const rotEl = document.getElementById('rot');
const stageEl = document.getElementById('stage');
const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;
const uiRoot = document.getElementById('uiRoot');

if (appEl && rotEl && stageEl && canvas && uiRoot) {
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const camera = new Camera2D();
    const viewport = new ViewportController(appEl, rotEl, stageEl, canvas, camera);
    viewport.attach();

    const scenes = new SceneManager();
    const labScene = new CombatLabScene();
    scenes.setScene(labScene);

    let activeParryWindowMs = COMBAT_CONFIG.parryPresets[COMBAT_CONFIG.defaultParryPreset];
    let paused = false;

    const debugPanel = new DebugPanel(uiRoot, {
      onParryPresetChange: (preset) => {
        activeParryWindowMs = COMBAT_CONFIG.parryPresets[preset];
      },
      onAutoRotateToggle: (enabled) => {
        viewport.setAutoRotate(enabled);
      },
    });

    const loop = new GameLoop({
      onFixedUpdate: (dtMs) => {
        scenes.updateFixed(dtMs);
        camera.updateEffects(dtMs);
      },
      onRender: (fps) => {
        const dpr = viewport.devicePixelRatio;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        scenes.render(ctx, camera);
        ctx.restore();

        debugPanel.update({
          fps,
          renState: 'IDLE',
          renPosture: 0,
          guardPosture: 0,
          parryWindowMs: activeParryWindowMs,
          paused,
        });
      },
      onVisibilityPauseChange: (isPaused) => {
        paused = isPaused;
      },
    });

    loop.start();
  }
}
