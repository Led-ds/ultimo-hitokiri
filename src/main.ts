import './style.css';
import { SoundEngine } from './audio/soundEngine';
import { COMBAT_CONFIG } from './combat/config';
import { GameLoop } from './core/gameLoop';
import { SceneManager } from './core/scene';
import { InputManager } from './input/inputManager';
import { Camera2D } from './rendering/camera';
import { FilmGrainOverlay } from './rendering/filmGrainOverlay';
import { ViewportController } from './rendering/viewport';
import { CombatLabScene } from './scenes/combatLabScene';
import { PoseGalleryScene } from './scenes/poseGalleryScene';
import { VerticalSliceScene } from './scenes/verticalSliceScene';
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
    const soundEngine = new SoundEngine();
    const filmOverlay = new FilmGrainOverlay();
    const verticalSliceScene = new VerticalSliceScene(input, camera, uiRoot, soundEngine);
    const labScene = new CombatLabScene(input, camera);
    const poseGalleryScene = new PoseGalleryScene();

    // Suporte ao atalho ?stage=gallery (e ?stage=lab) na URL
    const initialStageParam = new URLSearchParams(window.location.search).get('stage');
    let currentSceneId =
      initialStageParam === 'gallery' ? 'gallery' : initialStageParam === 'lab' ? 'lab' : 'slice';
    scenes.setScene(
      currentSceneId === 'gallery'
        ? poseGalleryScene
        : currentSceneId === 'lab'
          ? labScene
          : verticalSliceScene,
    );

    // Destravamento de áudio no primeiro toque/tecla (iPhone + navegadores modernos)
    const unlockOnce = (): void => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Botão compacto para ligar/desligar som ao lado de DEP
    const soundBtn = document.createElement('button');
    soundBtn.type = 'button';
    soundBtn.className = 'sound-toggle';
    soundBtn.textContent = 'SOM';
    soundBtn.setAttribute('aria-label', 'Ligar ou desligar som');
    soundBtn.addEventListener('click', () => {
      soundEngine.unlock();
      const isMuted = soundEngine.toggleMuted();
      soundBtn.textContent = isMuted ? 'MUDO' : 'SOM';
      soundBtn.classList.toggle('muted', isMuted);
    });
    uiRoot.appendChild(soundBtn);

    let activeParryWindowMs = COMBAT_CONFIG.parryPresets[COMBAT_CONFIG.defaultParryPreset];
    let paused = false;

    const debugPanel = new DebugPanel(uiRoot, {
      sceneOptions: [
        { id: 'slice', label: 'Fatia vertical (M0.1)' },
        { id: 'lab', label: 'Laboratório M0' },
        { id: 'gallery', label: 'Galeria de Poses' },
      ],
      initialSceneId: currentSceneId,
      onSceneChange: (sceneId) => {
        currentSceneId = sceneId;
        if (sceneId === 'gallery') {
          scenes.setScene(poseGalleryScene);
        } else if (sceneId === 'lab') {
          scenes.setScene(labScene);
        } else {
          scenes.setScene(verticalSliceScene);
        }
      },
      onParryPresetChange: (preset) => {
        activeParryWindowMs = COMBAT_CONFIG.parryPresets[preset];
        labScene.setParryWindowMs(activeParryWindowMs);
        verticalSliceScene.setParryWindowMs(activeParryWindowMs);
      },
      onAutoRotateToggle: (enabled) => {
        viewport.setAutoRotate(enabled);
      },
      onReducedEffectsToggle: (reduced) => {
        filmOverlay.setReducedEffects(reduced);
        verticalSliceScene.setReducedEffects(reduced);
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
        soundEngine.update(dtMs);
        filmOverlay.update(
          dtMs,
          currentSceneId === 'slice' && verticalSliceScene.isCinematicLetterbox,
        );
      },
      onRender: (fps) => {
        const dpr = viewport.devicePixelRatio;
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        scenes.render(ctx, camera);
        if (currentSceneId === 'slice') {
          filmOverlay.render(ctx, camera.viewWidth, camera.viewHeight + Math.max(0, camera.bottomPad));
        }
        ctx.restore();

        debugPanel.update({
          fps,
          renState:
            currentSceneId === 'gallery'
              ? 'GALERIA'
              : currentSceneId === 'slice'
                ? verticalSliceScene.debugStatusLabel
                : labScene.world.ren.fsm.state === 'ATTACK_LIGHT'
                  ? `ATTACK_LIGHT (${labScene.world.ren.fsm.lightComboStep})`
                  : labScene.world.ren.fsm.state,
          renPosture:
            currentSceneId === 'slice'
              ? verticalSliceScene.ren.fsm.posture.current
              : labScene.world.ren.fsm.posture.current,
          guardPosture:
            currentSceneId === 'slice'
              ? verticalSliceScene.enemyPostureForDebug
              : labScene.world.guard.posture.current,
          parryWindowMs: activeParryWindowMs,
          paused,
        });
      },
      onVisibilityPauseChange: (isPaused) => {
        paused = isPaused;
        soundEngine.setPagePaused(isPaused);
      },
    });

    loop.start();
  }
}
