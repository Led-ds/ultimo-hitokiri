import './style.css';
import { SoundEngine } from './audio/soundEngine';
import { COMBAT_CONFIG } from './combat/config';
import { GameLoop } from './core/gameLoop';
import { SceneManager } from './core/scene';
import { createSampleTelemetry } from './feedback/playtestTelemetry';
import { InputManager } from './input/inputManager';
import { isPauseToggleKey } from './input/pcControls';
import { Camera2D } from './rendering/camera';
import { FilmGrainOverlay } from './rendering/filmGrainOverlay';
import { ViewportController } from './rendering/viewport';
import { CombatLabScene } from './scenes/combatLabScene';
import { PoseGalleryScene } from './scenes/poseGalleryScene';
import { VerticalSliceScene } from './scenes/verticalSliceScene';
import { DebugPanel } from './ui/debugPanel';
import { FeedbackOverlay } from './ui/feedbackOverlay';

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

    const input = new InputManager(
      uiRoot,
      {
        toLocalDelta: (dx, dy) => viewport.toLocalDelta(dx, dy),
        onVisibilityChange: (visible) => viewport.setTouchControlsVisible(visible),
      },
      canvas,
    );
    input.attach();

    // No computador (pointer: fine), esconde controles de toque e mostra dica discreta de teclas
    const isFinePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;
    if (isFinePointer && input.touch.isVisible) {
      input.touch.setVisible(false);
    }
    viewport.setTouchControlsVisible(input.touch.isVisible);

    const scenes = new SceneManager();
    const soundEngine = new SoundEngine();
    const filmOverlay = new FilmGrainOverlay();
    const feedbackOverlay = new FeedbackOverlay(uiRoot, {
      onReplay: () => {
        verticalSliceScene.restartFullSequence();
      },
    });
    const openFeedbackWithHideControls = (
      snapshot: Parameters<FeedbackOverlay['open']>[0],
    ): void => {
      input.setContext('menu_or_card');
      feedbackOverlay.open(snapshot);
    };
    const verticalSliceScene = new VerticalSliceScene(
      input,
      camera,
      uiRoot,
      soundEngine,
      openFeedbackWithHideControls,
    );
    const labScene = new CombatLabScene(input, camera);
    const poseGalleryScene = new PoseGalleryScene();

    // Suporte aos atalhos ?stage=gallery, ?stage=lab e ?stage=feedback na URL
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
    if (currentSceneId === 'gallery') {
      input.setContext('menu_or_card');
    } else if (currentSceneId === 'lab') {
      input.setContext('combat');
    }

    if (initialStageParam === 'feedback') {
      openFeedbackWithHideControls(createSampleTelemetry());
    }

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
    let visibilityPaused = false;
    let userPaused = false;
    let lastMeasuredFps = 60;
    let pcHintRemainingMs = isFinePointer ? 8000 : 0;

    // Dica discreta de teclas no canto no PC (8 s no começo e durante a pausa)
    const pcHintEl = document.createElement('div');
    pcHintEl.className = 'pc-keys-hint';
    pcHintEl.textContent =
      'A/D ou ←/→: andar · Esq/J: ataque (segurar: pesado) · Dir/K: aparo/defesa · Espaço/Shift/L: esquiva · Esc/P: pausa';
    pcHintEl.hidden = !isFinePointer || input.touch.isVisible;
    uiRoot.appendChild(pcHintEl);

    // Overlay de pausa (Esc ou P)
    const pauseOverlay = document.createElement('div');
    pauseOverlay.className = 'pause-overlay';
    pauseOverlay.hidden = true;
    const pauseTitle = document.createElement('h2');
    pauseTitle.className = 'pause-title';
    pauseTitle.textContent = 'PAUSADO';
    const resumeBtn = document.createElement('button');
    resumeBtn.type = 'button';
    resumeBtn.className = 'story-btn';
    resumeBtn.textContent = 'Continuar (Esc / P)';
    pauseOverlay.append(pauseTitle, resumeBtn);
    uiRoot.appendChild(pauseOverlay);

    const setUserPaused = (next: boolean): void => {
      userPaused = next;
      pauseOverlay.hidden = !userPaused;
      soundEngine.setPagePaused(visibilityPaused || userPaused);
      if (isFinePointer && !input.touch.isVisible) {
        pcHintEl.hidden = !userPaused && pcHintRemainingMs <= 0;
      }
    };

    resumeBtn.addEventListener('click', () => setUserPaused(false));
    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (isPauseToggleKey(e.code)) {
        e.preventDefault();
        setUserPaused(!userPaused);
      }
    });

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
          input.setContext('menu_or_card');
        } else if (sceneId === 'lab') {
          scenes.setScene(labScene);
          input.setContext('combat');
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
        if (isFinePointer && pcHintRemainingMs > 0 && !userPaused) {
          pcHintRemainingMs = Math.max(0, pcHintRemainingMs - dtMs);
          if (pcHintRemainingMs <= 0 && !userPaused) {
            pcHintEl.hidden = true;
          }
        }
        if (userPaused || feedbackOverlay.isOpen) return;

        input.step(dtMs);
        scenes.updateFixed(dtMs);
        camera.updateEffects(dtMs);
        soundEngine.update(dtMs);
        if (currentSceneId === 'slice') {
          verticalSliceScene.telemetry.setInputMode(
            input.touch.isVisible ? 'Toque' : 'Teclado e mouse',
          );
          verticalSliceScene.telemetry.updateScreenSize(window.innerWidth, window.innerHeight);
          verticalSliceScene.telemetry.sampleFps(dtMs, lastMeasuredFps);
        }
        filmOverlay.update(
          dtMs,
          currentSceneId === 'slice' && verticalSliceScene.isCinematicLetterbox,
        );
      },
      onRender: (fps) => {
        lastMeasuredFps = fps;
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
          paused: visibilityPaused || userPaused,
        });
      },
      onVisibilityPauseChange: (isPaused) => {
        visibilityPaused = isPaused;
        soundEngine.setPagePaused(visibilityPaused || userPaused);
      },
    });

    loop.start();
  }
}
