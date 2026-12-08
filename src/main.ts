import './style.css';
import { AnonymousAnalytics } from './app/analytics';
import { PwaManager } from './app/pwaManager';
import { SaveManager } from './app/saveManager';
import { type AppSettings } from './app/settingsStore';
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
import { TitleScene } from './scenes/titleScene';
import { VerticalSliceScene } from './scenes/verticalSliceScene';
import { AppMenus } from './ui/appMenus';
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
    const query = new URLSearchParams(window.location.search);
    const stageParam = query.get('stage');
    const debugEnabled = query.get('debug') === '1';

    const saveManager = new SaveManager();
    let settings: AppSettings = { ...saveManager.data.settings };

    const camera = new Camera2D();
    const viewport = new ViewportController(appEl, rotEl, stageEl, canvas, camera);
    viewport.setAutoRotate(settings.autoRotateLandscape);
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

    const isFinePointer =
      typeof window.matchMedia === 'function' && window.matchMedia('(pointer: fine)').matches;

    const scenes = new SceneManager();
    const soundEngine = new SoundEngine();
    const filmOverlay = new FilmGrainOverlay();
    const analytics = new AnonymousAnalytics();
    analytics.track('app_open');

    const pwaManager = new PwaManager(uiRoot, {
      onInstalled: () => {
        analytics.track('app_installed');
      },
    });
    pwaManager.init();
    const titleScene = new TitleScene(camera);

    const feedbackOverlay = new FeedbackOverlay(uiRoot, {
      onReplay: () => {
        startVerticalSlice();
      },
    });

    const openFeedbackWithHideControls = (
      snapshot: Parameters<FeedbackOverlay['open']>[0],
    ): void => {
      input.setContext('menu_or_card');
      pauseBtn.hidden = true;
      analytics.track('feedback_opened');
      feedbackOverlay.open(snapshot);
    };

    const verticalSliceScene = new VerticalSliceScene(
      input,
      camera,
      uiRoot,
      soundEngine,
      openFeedbackWithHideControls,
      (snapshot) => {
        analytics.track('slice_finished');
        saveManager.recordVerticalSliceCompletion(
          snapshot.finalChoice,
          snapshot.totalDurationMs,
          snapshot.duelFalseStart ? null : snapshot.duelReactionMs,
        );
        appMenus.setHasProgress(saveManager.hasProgress);
        // Convite de instalação somente após terminar a fatia vertical (nunca antes de jogar)
        if (!stageParam) {
          window.setTimeout(() => {
            if (!feedbackOverlay.isOpen && currentSceneId === 'slice' && verticalSliceScene.stage === 'CARD_END') {
              pwaManager.showInstallPromptAfterFinish();
            }
          }, 2600);
        }
      },
      () => {
        analytics.track('duel_reached');
      },
    );
    const labScene = new CombatLabScene(input, camera);
    const poseGalleryScene = new PoseGalleryScene();

    let currentSceneId: 'title' | 'slice' | 'lab' | 'gallery' = 'title';
    let visibilityPaused = false;
    let userPaused = false;
    let lastMeasuredFps = 60;
    let pcHintRemainingMs = isFinePointer ? 8000 : 0;

    // Destravamento de áudio no primeiro toque/tecla (iPhone + navegadores modernos)
    const unlockOnce = (): void => {
      soundEngine.unlock();
    };
    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    // Botão discreto de Pausa no canto superior direito durante a luta
    const pauseBtn = document.createElement('button');
    pauseBtn.type = 'button';
    pauseBtn.className = 'pause-trigger';
    pauseBtn.textContent = 'II';
    pauseBtn.setAttribute('aria-label', 'Pausar jogo');
    pauseBtn.hidden = true;
    uiRoot.appendChild(pauseBtn);

    // Botão compacto para ligar/desligar som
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

    // Dica discreta de teclas no canto no PC (8 s no começo da luta e durante a pausa)
    const pcHintEl = document.createElement('div');
    pcHintEl.className = 'pc-keys-hint';
    pcHintEl.textContent =
      'A/D ou ←/→: andar · Esq/J: ataque (segurar: pesado) · Dir/K: aparo/defesa · Espaço/Shift/L: esquiva · Esc/P: pausa';
    pcHintEl.hidden = true;
    uiRoot.appendChild(pcHintEl);

    const applySettings = (next: AppSettings, persist = true): void => {
      settings = next;
      if (persist) {
        saveManager.updateSettings(next);
      }

      soundEngine.setMusicVolume(next.musicVolume);
      soundEngine.setSfxVolume(next.sfxVolume);

      const reduced = next.filmEffects === 'reduced';
      filmOverlay.setReducedEffects(reduced);
      verticalSliceScene.setReducedEffects(reduced);
      titleScene.setReducedEffects(reduced);

      const parryMs = COMBAT_CONFIG.parryPresets[next.parryPreset];
      labScene.setParryWindowMs(parryMs);
      verticalSliceScene.setParryWindowMs(parryMs);

      input.touch.setMode(next.touchControlsMode);
      viewport.setAutoRotate(next.autoRotateLandscape);
      viewport.setTouchControlsVisible(input.touch.isVisible);
    };

    const setPaused = (next: boolean): void => {
      userPaused = next;
      soundEngine.setPagePaused(visibilityPaused || userPaused);
      if (userPaused) {
        input.setContext('menu_or_card');
        appMenus.openPause();
        if (isFinePointer && !input.touch.isVisible) {
          pcHintEl.hidden = false;
        }
      } else {
        appMenus.close();
        if (currentSceneId === 'slice') {
          const isCombat =
            verticalSliceScene.stage === 'BRIDGE_GUARDS' ||
            verticalSliceScene.stage === 'REFLEX_DUEL' ||
            verticalSliceScene.stage === 'BOSS_FIGHT';
          input.setContext(isCombat ? 'combat' : 'menu_or_card');
        } else if (currentSceneId === 'lab') {
          input.setContext('combat');
        }
        if (pcHintRemainingMs <= 0) {
          pcHintEl.hidden = true;
        }
      }
    };

    const openTitleScreen = (): void => {
      userPaused = false;
      soundEngine.setPagePaused(visibilityPaused);
      currentSceneId = 'title';
      scenes.setScene(titleScene);
      input.setContext('menu_or_card');
      pauseBtn.hidden = true;
      pcHintEl.hidden = true;
      soundEngine.onAmbienceChange('bridge');
      appMenus.setHasProgress(saveManager.hasProgress);
      appMenus.openTitle();
    };

    const startVerticalSlice = (): void => {
      userPaused = false;
      soundEngine.setPagePaused(visibilityPaused);
      appMenus.close();
      analytics.track('play_start');
      currentSceneId = 'slice';
      scenes.setScene(verticalSliceScene);
      pauseBtn.hidden = false;
      if (isFinePointer) {
        pcHintRemainingMs = 8000;
        pcHintEl.hidden = input.touch.isVisible;
      }
    };

    const appMenus = new AppMenus(uiRoot, settings, saveManager.hasProgress, {
      onPlay: () => {
        soundEngine.unlock();
        startVerticalSlice();
      },
      onResume: () => setPaused(false),
      onRestart: () => {
        userPaused = false;
        soundEngine.setPagePaused(visibilityPaused);
        appMenus.close();
        if (currentSceneId === 'slice') {
          verticalSliceScene.restartFullSequence();
        }
      },
      onReturnToTitle: () => openTitleScreen(),
      onSettingsChange: (next) => applySettings(next),
      onCheckUpdate: () => pwaManager.checkForUpdates(),
      onExportSaveCode: () => saveManager.exportCode(),
      onImportSaveCode: (code) => {
        const res = saveManager.importCode(code);
        if (res.ok) {
          applySettings(res.data.settings, false);
          appMenus.setSettings(res.data.settings);
          appMenus.setHasProgress(saveManager.hasProgress);
        }
        return { ok: res.ok, message: res.message };
      },
    });

    // Sincroniza de forma assíncrona com o espelho em IndexedDB (escolhe a cópia mais recente)
    void saveManager.syncFromLatest().then((latest) => {
      applySettings(latest.settings, false);
      appMenus.setSettings(latest.settings);
      appMenus.setHasProgress(saveManager.hasProgress);
    });

    pauseBtn.addEventListener('click', () => {
      if (currentSceneId === 'slice' || currentSceneId === 'lab') {
        setPaused(!userPaused);
      }
    });

    window.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.target instanceof HTMLTextAreaElement) return;
      if (isPauseToggleKey(e.code) && !feedbackOverlay.isOpen) {
        if (currentSceneId === 'slice' || currentSceneId === 'lab') {
          e.preventDefault();
          setPaused(!userPaused);
        } else if (appMenus.currentView === 'settings' || appMenus.currentView === 'about') {
          e.preventDefault();
          appMenus.openTitle();
        }
      }
    });

    // Painel DEP aparece SOMENTE quando ?debug=1 estiver na URL
    let debugPanel: DebugPanel | null = null;
    if (debugEnabled) {
      uiRoot.classList.add('has-debug');
      debugPanel = new DebugPanel(uiRoot, {
        sceneOptions: [
          { id: 'title', label: 'Menu inicial' },
          { id: 'slice', label: 'Fatia vertical (M0.1)' },
          { id: 'lab', label: 'Laboratório M0' },
          { id: 'gallery', label: 'Galeria de Poses' },
        ],
        initialSceneId: currentSceneId,
        onSceneChange: (sceneId) => {
          if (sceneId === 'title') {
            openTitleScreen();
          } else if (sceneId === 'gallery') {
            appMenus.close();
            currentSceneId = 'gallery';
            scenes.setScene(poseGalleryScene);
            input.setContext('menu_or_card');
            pauseBtn.hidden = true;
          } else if (sceneId === 'lab') {
            appMenus.close();
            currentSceneId = 'lab';
            scenes.setScene(labScene);
            input.setContext('combat');
            pauseBtn.hidden = false;
          } else {
            startVerticalSlice();
          }
        },
        onParryPresetChange: (preset) => {
          applySettings({ ...settings, parryPreset: preset });
          appMenus.setSettings(settings);
        },
        onAutoRotateToggle: (enabled) => {
          applySettings({ ...settings, autoRotateLandscape: enabled });
          appMenus.setSettings(settings);
        },
        onReducedEffectsToggle: (reduced) => {
          applySettings({ ...settings, filmEffects: reduced ? 'reduced' : 'normal' });
          appMenus.setSettings(settings);
        },
        onTouchModeToggle: () => {
          const nextMode = input.touch.isEnabled ? 'never' : 'always';
          applySettings({ ...settings, touchControlsMode: nextMode });
          appMenus.setSettings(settings);
        },
      });
    }

    // Aplica ajustes salvos antes de abrir a cena inicial
    applySettings(settings);

    // Roteamento inicial por query string (?stage=...) ou Menu Inicial por padrão
    if (stageParam === 'gallery') {
      currentSceneId = 'gallery';
      scenes.setScene(poseGalleryScene);
      input.setContext('menu_or_card');
    } else if (stageParam === 'lab') {
      currentSceneId = 'lab';
      scenes.setScene(labScene);
      input.setContext('combat');
      pauseBtn.hidden = false;
    } else if (
      stageParam === 'duel' ||
      stageParam === 'speech' ||
      stageParam === 'choice' ||
      stageParam === 'end'
    ) {
      currentSceneId = 'slice';
      scenes.setScene(verticalSliceScene);
      pauseBtn.hidden = stageParam === 'end' || stageParam === 'choice';
    } else if (stageParam === 'feedback') {
      currentSceneId = 'title';
      scenes.setScene(titleScene);
      openFeedbackWithHideControls(createSampleTelemetry());
    } else if (stageParam === 'pause') {
      currentSceneId = 'slice';
      scenes.setScene(verticalSliceScene);
      pauseBtn.hidden = false;
      setPaused(true);
    } else if (stageParam === 'settings') {
      openTitleScreen();
      appMenus.openSettings('title');
    } else {
      openTitleScreen();
    }

    const loop = new GameLoop({
      onFixedUpdate: (dtMs) => {
        if (isFinePointer && pcHintRemainingMs > 0 && !userPaused && currentSceneId === 'slice') {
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
          pauseBtn.hidden =
            verticalSliceScene.stage === 'CARD_OPENING' ||
            verticalSliceScene.stage === 'CARD_END' ||
            verticalSliceScene.stage === 'CHOICE' ||
            verticalSliceScene.stage === 'OUTCOME_KILL' ||
            verticalSliceScene.stage === 'OUTCOME_SPARE';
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
        if (currentSceneId === 'slice' || currentSceneId === 'title') {
          filmOverlay.render(ctx, camera.viewWidth, camera.viewHeight + Math.max(0, camera.bottomPad));
        }
        ctx.restore();

        debugPanel?.update({
          fps,
          renState:
            currentSceneId === 'gallery'
              ? 'GALERIA'
              : currentSceneId === 'title'
                ? 'MENU INICIAL'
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
          parryWindowMs: COMBAT_CONFIG.parryPresets[settings.parryPreset],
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
