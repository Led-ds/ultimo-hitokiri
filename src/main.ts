import './style.css';
import { COMBAT_CONFIG } from './combat/config';
import { GameLoop } from './core/gameLoop';
import { SceneManager } from './core/scene';
import { InputManager } from './input/inputManager';
import { Camera2D } from './rendering/camera';
import { ViewportController } from './rendering/viewport';
import { CombatLabScene } from './scenes/combatLabScene';
import { PoseGalleryScene } from './scenes/poseGalleryScene';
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

    const input = new InputManager(uiRoot, {
      toLocalDelta: (dx, dy) => viewport.toLocalDelta(dx, dy),
      onVisibilityChange: (visible) => viewport.setTouchControlsVisible(visible),
    });
    input.attach();
    viewport.setTouchControlsVisible(input.touch.isVisible);

    const scenes = new SceneManager();
    const labScene = new CombatLabScene(input, camera);
    const poseGalleryScene = new PoseGalleryScene();
    let currentSceneId = 'lab';
    scenes.setScene(labScene);

    let activeParryWindowMs = COMBAT_CONFIG.parryPresets[COMBAT_CONFIG.defaultParryPreset];
    let paused = false;

    const debugPanel = new DebugPanel(uiRoot, {
      sceneOptions: [
        { id: 'lab', label: 'Laboratório M0' },
        { id: 'gallery', label: 'Galeria de Poses' },
      ],
      initialSceneId: currentSceneId,
      onSceneChange: (sceneId) => {
        currentSceneId = sceneId;
        if (sceneId === 'gallery') {
          scenes.setScene(poseGalleryScene);
        } else {
          scenes.setScene(labScene);
        }
      },
      onParryPresetChange: (preset) => {
        activeParryWindowMs = COMBAT_CONFIG.parryPresets[preset];
        labScene.setParryWindowMs(activeParryWindowMs);
      },
      onAutoRotateToggle: (enabled) => {
        viewport.setAutoRotate(enabled);
      },
      onTouchModeToggle: () => {
        input.touch.toggleVisible();
      },
    });

    const loop = new GameLoop({
      onFixedUpdate: (dtMs) => {
        input.step(dtMs);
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
          renState:
            currentSceneId === 'gallery'
              ? 'GALERIA'
              : labScene.world.ren.fsm.state === 'ATTACK_LIGHT'
                ? `ATTACK_LIGHT (${labScene.world.ren.fsm.lightComboStep})`
                : labScene.world.ren.fsm.state,
          renPosture: labScene.world.ren.fsm.posture.current,
          guardPosture: labScene.world.guard.posture.current,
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
