import { COMBAT_CONFIG } from '../combat/config';
import type { IncomingHitOutcome } from '../combat/renStateMachine';
import {
  ReflexDuel,
  saveSasakiChoice,
  type SasakiChoiceValue,
} from '../combat/reflexDuel';
import type { Scene } from '../core/scene';
import { GuardEntity } from '../entities/guard';
import { RenEntity } from '../entities/ren';
import { SASAKI_CONFIG, SasakiEntity, type SasakiPhase } from '../entities/sasaki';
import {
  PlaytestTelemetry,
  type FallLocation,
  type PlaytestSummarySnapshot,
} from '../feedback/playtestTelemetry';
import type { InputManager } from '../input/inputManager';
import { isConfirmKey } from '../input/pcControls';
import {
  BRIDGE_WORLD_WIDTH,
  BridgeEnvironment,
  getBridgeSurfaceY,
} from '../rendering/bridgeEnvironment';
import type { Camera2D } from '../rendering/camera';
import {
  sampleRenAnimatedPose,
  sampleSasakiAnimatedPose,
} from '../rendering/characterAnimator';
import { InkEffectsSystem } from '../rendering/inkEffects';
import {
  drawSumieCharacter,
  REN_POSES,
  sampleGuardPose,
} from '../rendering/sumieCharacter';

export type VerticalSliceStage =
  | 'CARD_OPENING'
  | 'BRIDGE_GUARDS'
  | 'CARD_MID'
  | 'REFLEX_DUEL'
  | 'BOSS_FIGHT'
  | 'SASAKI_SPEECH'
  | 'CHOICE'
  | 'OUTCOME_KILL'
  | 'OUTCOME_SPARE'
  | 'CARD_END';

export interface VerticalSliceAudioHooks {
  onFootstep?: () => void;
  onLightHit?: () => void;
  onHeavyHit?: () => void;
  onGuardedHit?: () => void;
  onPerfectParry?: () => void;
  onDuelSignal?: () => void;
  onFinisherSlash?: () => void;
  onAmbienceChange?: (mode: 'bridge' | 'duel' | 'boss_p1' | 'boss_p2' | 'quiet') => void;
}

interface FloatingCallout {
  text: string;
  x: number;
  y: number;
  remainingMs: number;
  danger: boolean;
}

const OPENING_CARD_TEXT = 'Kyoto, 1864. A cidade dormia. Ren, não.';
const MID_CARD_TEXT = 'Um nome no papel. Uma carta no bolso.';
const END_CARD_TEXT = 'O país mudava. Ren, ainda não.';
const SASAKI_FINAL_LINE = 'Eu protejo esta rua há dez anos. E você, protege o quê?';

const CARD_DURATION_MS = 3000;
const CARD_FADE_MS = 550;

// Cena completa da fatia vertical (M0.1): sequência de 3 a 5 minutos do começo ao fim.
export class VerticalSliceScene implements Scene {
  private readonly input: InputManager;
  private readonly camera: Camera2D;
  private readonly uiRoot: HTMLElement;
  private readonly audio: VerticalSliceAudioHooks;

  readonly environment = new BridgeEnvironment();
  private readonly inkFx = new InkEffectsSystem();
  readonly telemetry = new PlaytestTelemetry();
  readonly ren = new RenEntity(180);
  readonly sasaki = new SasakiEntity(1320, getBridgeSurfaceY(1320));
  readonly duel = new ReflexDuel();

  private guards: GuardEntity[] = [];
  private guardWaveSpawned = 1; // 1 = guarda 1, 2 = guarda 2
  private defeatedBridgeGuards = 0;

  stage: VerticalSliceStage = 'CARD_OPENING';
  private stageElapsedMs = 0;
  private visualTimeMs = 0;
  private totalRunElapsedMs = 0;
  private hitstopFrames = 0;
  private parryWindowMs: number = COMBAT_CONFIG.parryPresets[COMBAT_CONFIG.defaultParryPreset];

  private cinematicZoom = 1;
  private cinematicZoomMs = 0;
  private cinematicFocusX = 1220;
  private killSlashProgress = 0;
  private lastChoice: SasakiChoiceValue | null = null;
  private footstepTimerMs = 0;
  private duelCutWasDown = false;
  private duelOtherWasDown = false;
  private lastRenAttackHitSasakiId = -1;
  private readonly lastRenAttackHitGuardIds = new Map<GuardEntity, number>();
  private readonly lastGuardAttackAppliedIds = new Map<GuardEntity, number>();
  private lastRenStep: ReturnType<RenEntity['update']> | null = null;
  private fallRecordedForCurrentDeath = false;
  private lastEnemyHitTimeMs = -9999;
  private readonly onOpenFeedback?: (snapshot: PlaytestSummarySnapshot) => void;
  private readonly onSequenceComplete?: (snapshot: PlaytestSummarySnapshot) => void;
  private readonly onDuelReached?: () => void;

  private readonly callouts: FloatingCallout[] = [];

  // Overlay DOM para botões grandes de escolha, "Jogar de novo" e "Tentar de novo"
  private readonly overlayEl: HTMLDivElement;
  private readonly retryBtn: HTMLButtonElement;
  private readonly choiceBox: HTMLDivElement;
  private readonly replayBox: HTMLDivElement;
  private readonly replayDurationText: HTMLParagraphElement;

  private onKeyAdvance = (e: KeyboardEvent): void => {
    if (isConfirmKey(e.code) || e.code === 'KeyJ') {
      this.tryAdvanceInteractiveStage();
    }
  };

  private onPointerAdvance = (): void => {
    this.tryAdvanceInteractiveStage();
  };

  constructor(
    input: InputManager,
    camera: Camera2D,
    uiRoot: HTMLElement,
    audio: VerticalSliceAudioHooks = {},
    onOpenFeedback?: (snapshot: PlaytestSummarySnapshot) => void,
    onSequenceComplete?: (snapshot: PlaytestSummarySnapshot) => void,
    onDuelReached?: () => void,
  ) {
    this.input = input;
    this.camera = camera;
    this.uiRoot = uiRoot;
    this.audio = audio;
    this.onOpenFeedback = onOpenFeedback;
    this.onSequenceComplete = onSequenceComplete;
    this.onDuelReached = onDuelReached;

    // Overlay DOM limpo para interações de história (escolha, replay, retry)
    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'story-overlay';

    // Botão de tentar de novo se Ren cair em combate
    this.retryBtn = document.createElement('button');
    this.retryBtn.type = 'button';
    this.retryBtn.className = 'story-btn story-btn-danger';
    this.retryBtn.textContent = 'Levantar e tentar de novo';
    this.retryBtn.hidden = true;
    this.retryBtn.addEventListener('click', () => this.retryCurrentCombatStage());

    // Caixa de escolha final (sem tempo limite)
    this.choiceBox = document.createElement('div');
    this.choiceBox.className = 'choice-box';
    this.choiceBox.hidden = true;

    const spareBtn = document.createElement('button');
    spareBtn.type = 'button';
    spareBtn.className = 'story-btn story-btn-spare';
    spareBtn.textContent = 'Poupar';
    spareBtn.addEventListener('click', () => this.selectChoice('poupou'));

    const killBtn = document.createElement('button');
    killBtn.type = 'button';
    killBtn.className = 'story-btn story-btn-danger';
    killBtn.textContent = 'Golpe final';
    killBtn.addEventListener('click', () => this.selectChoice('matou'));

    this.choiceBox.append(spareBtn, killBtn);

    // Caixa final com botão "Jogar de novo"
    this.replayBox = document.createElement('div');
    this.replayBox.className = 'replay-box';
    this.replayBox.hidden = true;

    this.replayDurationText = document.createElement('p');
    this.replayDurationText.className = 'replay-meta';

    const replayActions = document.createElement('div');
    replayActions.className = 'replay-actions';

    const feedbackBtn = document.createElement('button');
    feedbackBtn.type = 'button';
    feedbackBtn.className = 'story-btn story-btn-danger';
    feedbackBtn.textContent = 'Responder pesquisa (< 1 min)';
    feedbackBtn.addEventListener('click', () => {
      this.telemetry.totalDurationMs = this.totalRunElapsedMs;
      this.onOpenFeedback?.(this.telemetry.getSnapshot());
    });

    const replayBtn = document.createElement('button');
    replayBtn.type = 'button';
    replayBtn.className = 'story-btn';
    replayBtn.textContent = 'Jogar de novo';
    replayBtn.addEventListener('click', () => this.restartFullSequence());

    replayActions.append(feedbackBtn, replayBtn);
    this.replayBox.append(this.replayDurationText, replayActions);
    this.overlayEl.append(this.retryBtn, this.choiceBox, this.replayBox);
  }

  onEnter(): void {
    this.camera.setWorldWidth(BRIDGE_WORLD_WIDTH);
    this.camera.setZoomTarget(1, 0);
    this.uiRoot.appendChild(this.overlayEl);
    window.addEventListener('keydown', this.onKeyAdvance);
    window.addEventListener('pointerdown', this.onPointerAdvance);
    this.restartFullSequence();

    // Atalho opcional de depuração via query string (?stage=duel | speech | choice)
    if (typeof window !== 'undefined' && window.location.search) {
      const stageParam = new URLSearchParams(window.location.search).get('stage');
      if (stageParam === 'duel') {
        this.enterStage('REFLEX_DUEL');
      } else if (stageParam === 'speech') {
        this.ren.x = 1040;
        this.ren.fsm.facing = 1;
        this.sasaki.reset(1360, getBridgeSurfaceY(1360));
        this.sasaki.receiveHit(999, 0, false);
        this.enterStage('SASAKI_SPEECH');
      } else if (stageParam === 'choice') {
        this.ren.x = 1040;
        this.ren.fsm.facing = 1;
        this.sasaki.reset(1360, getBridgeSurfaceY(1360));
        this.sasaki.receiveHit(999, 0, false);
        this.enterStage('CHOICE');
      } else if (stageParam === 'end') {
        this.lastChoice = 'poupou';
        this.telemetry.recordChoice('poupou');
        this.enterStage('CARD_END');
        this.stageElapsedMs = 2000;
      }
    }
  }

  onExit(): void {
    window.removeEventListener('keydown', this.onKeyAdvance);
    window.removeEventListener('pointerdown', this.onPointerAdvance);
    if (this.overlayEl.parentElement) {
      this.overlayEl.parentElement.removeChild(this.overlayEl);
    }
    this.input.setContext('combat');
    this.camera.setWorldWidth(COMBAT_CONFIG.world.width);
    this.camera.setZoomTarget(1, 0);
  }

  setParryWindowMs(ms: number): void {
    this.parryWindowMs = ms;
    this.ren.fsm.setParryWindowMs(ms);
  }

  setReducedEffects(reduced: boolean): void {
    this.environment.setReducedEffects(reduced);
  }

  // Verdadeiro nas cartelas e cenas de história (para as faixas pretas de cinema)
  get isCinematicLetterbox(): boolean {
    return (
      this.stage === 'CARD_OPENING' ||
      this.stage === 'CARD_MID' ||
      this.stage === 'REFLEX_DUEL' ||
      this.stage === 'SASAKI_SPEECH' ||
      this.stage === 'CHOICE' ||
      this.stage === 'OUTCOME_KILL' ||
      this.stage === 'OUTCOME_SPARE' ||
      this.stage === 'CARD_END'
    );
  }

  get debugStatusLabel(): string {
    return `${this.stage} | ${this.ren.fsm.state}`;
  }

  get enemyPostureForDebug(): number {
    if (this.stage === 'BOSS_FIGHT' || this.stage === 'REFLEX_DUEL') {
      return this.sasaki.posture.current;
    }
    const activeGuard = this.guards.find((g) => g.state !== 'DEAD');
    return activeGuard ? activeGuard.posture.current : 0;
  }

  get totalDurationSec(): number {
    return this.totalRunElapsedMs / 1000;
  }

  restartFullSequence(): void {
    this.totalRunElapsedMs = 0;
    this.telemetry.reset();
    this.fallRecordedForCurrentDeath = false;
    this.lastEnemyHitTimeMs = -9999;
    this.hitstopFrames = 0;
    this.cinematicZoom = 1;
    this.cinematicZoomMs = 0;
    this.killSlashProgress = 0;
    this.lastChoice = null;
    this.callouts.length = 0;
    this.inkFx.clear();
    this.lastRenAttackHitSasakiId = -1;
    this.lastRenAttackHitGuardIds.clear();
    this.lastGuardAttackAppliedIds.clear();

    this.ren.respawn(180);
    this.ren.fsm.setParryWindowMs(this.parryWindowMs);

    this.sasaki.reset(1320, getBridgeSurfaceY(1320));
    this.guards = [];
    this.guardWaveSpawned = 0;
    this.defeatedBridgeGuards = 0;

    this.enterStage('CARD_OPENING');
  }

  private retryCurrentCombatStage(): void {
    this.retryBtn.hidden = true;
    this.fallRecordedForCurrentDeath = false;
    this.hitstopFrames = 0;
    this.inkFx.clear();
    this.callouts.length = 0;
    this.lastRenAttackHitSasakiId = -1;
    this.lastRenAttackHitGuardIds.clear();
    this.lastGuardAttackAppliedIds.clear();

    if (this.stage === 'BOSS_FIGHT') {
      this.ren.respawn(1080);
      this.ren.fsm.setParryWindowMs(this.parryWindowMs);
      this.sasaki.reset(1340, getBridgeSurfaceY(1340));
      this.guards = [];
      this.enterStage('REFLEX_DUEL');
    } else {
      this.ren.respawn(180);
      this.ren.fsm.setParryWindowMs(this.parryWindowMs);
      this.guards = [];
      this.guardWaveSpawned = 0;
      this.defeatedBridgeGuards = 0;
      this.enterStage('BRIDGE_GUARDS');
    }
  }

  private enterStage(next: VerticalSliceStage): void {
    this.stage = next;
    this.stageElapsedMs = 0;
    this.retryBtn.hidden = true;
    this.choiceBox.hidden = next !== 'CHOICE';
    this.replayBox.hidden = true;
    this.duelCutWasDown = false;
    this.duelOtherWasDown = false;

    // Contexto de entrada: Espaço = esquiva durante o combate; Espaço/Enter = confirmar nas cartelas/menus
    const isCombatStage =
      next === 'BRIDGE_GUARDS' || next === 'REFLEX_DUEL' || next === 'BOSS_FIGHT';
    this.input.setContext(isCombatStage ? 'combat' : 'menu_or_card');

    switch (next) {
      case 'CARD_OPENING':
        this.environment.setWindStrength(0.9);
        this.audio.onAmbienceChange?.('quiet');
        break;
      case 'BRIDGE_GUARDS':
        this.camera.setZoomTarget(1, 400);
        this.camera.snapTo(this.ren.x + 70, getBridgeSurfaceY(this.ren.x) - 65);
        this.environment.setWindStrength(1.0);
        this.audio.onAmbienceChange?.('bridge');
        this.spawnBridgeGuard(1, 560);
        break;
      case 'CARD_MID':
        this.environment.setWindStrength(1.1);
        this.audio.onAmbienceChange?.('quiet');
        break;
      case 'REFLEX_DUEL': {
        this.ren.x = 1110;
        this.ren.fsm.facing = 1;
        this.sasaki.reset(1330, getBridgeSurfaceY(1330));
        this.sasaki.facing = -1;
        this.guards = [];
        this.duel.reset();
        const midX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.frameTwoCharacters(
          this.ren.x,
          this.sasaki.x,
          getBridgeSurfaceY(midX) - 65,
          1,
          0,
        );
        this.environment.setWindStrength(1.65);
        this.audio.onAmbienceChange?.('duel');
        this.onDuelReached?.();
        break;
      }
      case 'BOSS_FIGHT':
        // Transição suave de 400 ms de volta ao enquadramento normal ao iniciar a luta
        this.camera.setZoomTarget(1, 400);
        this.environment.setWindStrength(1.25);
        this.audio.onAmbienceChange?.('boss_p1');
        break;
      case 'SASAKI_SPEECH': {
        this.guards = [];
        const midX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.frameTwoCharacters(
          this.ren.x,
          this.sasaki.x,
          getBridgeSurfaceY(midX) - 55,
          0.25,
          300,
        );
        this.environment.setWindStrength(1.0);
        this.audio.onAmbienceChange?.('quiet');
        break;
      }
      case 'CHOICE': {
        const midX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.frameTwoCharacters(
          this.ren.x,
          this.sasaki.x,
          getBridgeSurfaceY(midX) - 55,
          0.25,
          300,
        );
        this.choiceBox.hidden = false;
        break;
      }
      case 'OUTCOME_KILL':
        this.killSlashProgress = 0;
        this.audio.onFinisherSlash?.();
        break;
      case 'OUTCOME_SPARE':
        this.ren.fsm.facing = 1;
        break;
      case 'CARD_END':
        this.audio.onAmbienceChange?.('quiet');
        this.telemetry.totalDurationMs = this.totalRunElapsedMs;
        this.onSequenceComplete?.(this.telemetry.getSnapshot());
        break;
    }
  }

  private tryAdvanceInteractiveStage(): void {
    // Evita pular acidentalmente no primeiro 350 ms da cartela
    if (this.stageElapsedMs < 350) return;

    if (this.stage === 'CARD_OPENING') {
      this.enterStage('BRIDGE_GUARDS');
    } else if (this.stage === 'CARD_MID') {
      this.enterStage('REFLEX_DUEL');
    } else if (this.stage === 'SASAKI_SPEECH' && this.stageElapsedMs >= 1200) {
      this.enterStage('CHOICE');
    }
  }

  private selectChoice(choice: SasakiChoiceValue): void {
    if (this.stage !== 'CHOICE') return;
    this.lastChoice = choice;
    this.telemetry.recordChoice(choice);
    saveSasakiChoice(choice);
    this.choiceBox.hidden = true;
    this.enterStage(choice === 'matou' ? 'OUTCOME_KILL' : 'OUTCOME_SPARE');
  }

  private spawnBridgeGuard(wave: number, x: number): void {
    this.guardWaveSpawned = wave;
    const g = new GuardEntity(x, getBridgeSurfaceY(x));
    this.guards.push(g);
  }

  updateFixed(dtMs: number): void {
    this.stageElapsedMs += dtMs;
    if (this.stage !== 'CARD_END') {
      this.totalRunElapsedMs += dtMs;
      this.telemetry.totalDurationMs = this.totalRunElapsedMs;
    }

    // Decaimento do zoom cinematográfico do golpe final
    if (this.cinematicZoomMs > 0) {
      this.cinematicZoomMs = Math.max(0, this.cinematicZoomMs - dtMs);
      const t = this.cinematicZoomMs / 550;
      this.cinematicZoom = 1 + 0.18 * Math.min(1, t);
    } else {
      this.cinematicZoom = 1;
    }

    // Congelamento por quadros no impacto (hitstop)
    if (this.hitstopFrames > 0) {
      this.hitstopFrames -= 1;
      this.inkFx.update(dtMs * 0.35);
      return;
    }

    this.visualTimeMs += dtMs;
    this.environment.update(dtMs, this.camera.x);
    this.inkFx.update(dtMs);
    this.updateCallouts(dtMs);

    const frame = this.input.currentFrame;

    switch (this.stage) {
      case 'CARD_OPENING':
        if (this.stageElapsedMs >= CARD_DURATION_MS) {
          this.enterStage('BRIDGE_GUARDS');
        }
        break;

      case 'BRIDGE_GUARDS':
        this.updateBridgeGuards(dtMs);
        break;

      case 'CARD_MID':
        if (this.stageElapsedMs >= CARD_DURATION_MS) {
          this.enterStage('REFLEX_DUEL');
        }
        break;

      case 'REFLEX_DUEL': {
        // Só Corte conta (J / clique esquerdo / botão Corte). Guarda, Esquiva e analógico são ignorados.
        const cutDownNow =
          frame.attackHoldProgress > 0 || frame.lightAttackPressed || frame.heavyAttackPressed;
        const cutTriggered = cutDownNow && !this.duelCutWasDown;
        this.duelCutWasDown = cutDownNow;

        const otherDownNow =
          frame.guardPressed ||
          frame.guardHeld ||
          frame.dodgePressed ||
          Math.abs(frame.moveX) > 0.25;
        const otherTriggered = otherDownNow && !this.duelOtherWasDown;
        this.duelOtherWasDown = otherDownNow;

        if (frame.lightAttackPressed) this.input.consume('lightAttack');
        if (frame.heavyAttackPressed) this.input.consume('heavyAttack');
        if (frame.guardPressed) this.input.consume('guard');
        if (frame.dodgePressed) this.input.consume('dodge');

        const duelRes = this.duel.update(dtMs, cutTriggered, otherTriggered);
        if (duelRes.signalJustTriggered) {
          this.audio.onDuelSignal?.();
          this.camera.triggerShake(3, 100);
        }
        if (duelRes.resolvedNow) {
          this.telemetry.recordDuelResult(
            this.duel.reactionMs,
            duelRes.outcome === 'false_start',
            this.duel.falseStartByCut,
            this.duel.ignoredInputsCount,
          );
        }
        if (duelRes.resolvedNow && duelRes.outcome === 'player_won') {
          this.audio.onHeavyHit?.();
          this.inkFx.spawnInkBurst(this.sasaki.x, this.sasaki.y - 54, 16, true);
          this.inkFx.spawnImpactRing(this.sasaki.x, this.sasaki.y - 54, true);
          this.camera.triggerShake(5, 180);
        } else if (duelRes.resolvedNow && duelRes.outcome === 'false_start') {
          this.audio.onGuardedHit?.();
        }

        if (this.duel.phase === 'FINISHED') {
          this.sasaki.startFightFromDuel(this.duel.outcome ?? 'false_start');
          this.enterStage('BOSS_FIGHT');
        } else {
          const midX = (this.ren.x + this.sasaki.x) * 0.5;
          this.camera.frameTwoCharacters(
            this.ren.x,
            this.sasaki.x,
            getBridgeSurfaceY(midX) - 65,
            0.25,
            200,
          );
        }
        break;
      }

      case 'BOSS_FIGHT':
        this.updateBossFight(dtMs);
        break;

      case 'SASAKI_SPEECH': {
        this.sasaki.update(dtMs, this.ren.x, 820, 1660);
        const midX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.frameTwoCharacters(
          this.ren.x,
          this.sasaki.x,
          getBridgeSurfaceY(midX) - 55,
          0.14,
          300,
        );
        if (this.stageElapsedMs >= 2800) {
          this.enterStage('CHOICE');
        }
        break;
      }

      case 'CHOICE': {
        this.sasaki.update(dtMs, this.ren.x, 820, 1660);
        const midX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.frameTwoCharacters(
          this.ren.x,
          this.sasaki.x,
          getBridgeSurfaceY(midX) - 55,
          0.14,
          300,
        );
        break;
      }

      case 'OUTCOME_KILL':
        this.killSlashProgress = Math.min(1, this.stageElapsedMs / 340);
        if (this.stageElapsedMs >= 2400) {
          this.enterStage('CARD_END');
        }
        break;

      case 'OUTCOME_SPARE':
        this.sasaki.update(dtMs, this.ren.x, 820, 1660);
        // Ren embainha a espada e caminha embora para a direita
        if (this.stageElapsedMs > 600) {
          this.ren.x = Math.min(BRIDGE_WORLD_WIDTH - 120, this.ren.x + 115 * (dtMs / 1000));
          this.updateFootsteps(dtMs, true);
        }
        this.camera.follow(this.sasaki.x + 80, getBridgeSurfaceY(1220) - 55, 0.06);
        if (this.stageElapsedMs >= 3000) {
          this.enterStage('CARD_END');
        }
        break;

      case 'CARD_END':
        if (this.stageElapsedMs >= 1800 && this.replayBox.hidden) {
          const secs = Math.round(this.totalRunElapsedMs / 1000);
          const mins = Math.floor(secs / 60);
          const rem = secs % 60;
          const choiceLabel = this.lastChoice === 'poupou' ? 'Você poupou Sasaki' : 'Golpe final aplicado';
          this.replayDurationText.textContent = `${choiceLabel} · Duração: ${mins}m ${String(rem).padStart(2, '0')}s`;
          this.replayBox.hidden = false;
        }
        break;
    }
  }

  private updateBridgeGuards(dtMs: number): void {
    const minX = 70;
    const maxX = this.defeatedBridgeGuards < 1 ? 820 : this.defeatedBridgeGuards < 2 ? 1200 : 1240;

    this.stepRenMovementAndCombat(dtMs, minX, maxX);

    // Segundo guarda entra quando o primeiro cai e Ren avança pela ponte
    if (this.defeatedBridgeGuards >= 1 && this.guardWaveSpawned < 2 && this.ren.x >= 520) {
      this.spawnBridgeGuard(2, 980);
    }

    this.stepGuards(dtMs, minX, maxX, true);

    // Ao derrotar os 2 guardas e chegar perto do meio da ponte, entra na cartela intermediária
    if (this.defeatedBridgeGuards >= 2 && this.ren.x >= 1020) {
      this.enterStage('CARD_MID');
      return;
    }

    const aliveGuard = this.guards.find((g) => g.state !== 'DEAD');
    const focusX =
      aliveGuard && Math.abs(this.ren.x - aliveGuard.x) < 380
        ? (this.ren.x + aliveGuard.x) * 0.5
        : this.ren.x + 70;
    this.camera.follow(focusX, getBridgeSurfaceY(focusX) - 65, 0.1);
  }

  private updateBossFight(dtMs: number): void {
    const minX = 800;
    const maxX = 1660;

    this.stepRenMovementAndCombat(dtMs, minX, maxX);

    // Atualiza Sasaki
    const sasakiRes = this.sasaki.update(dtMs, this.ren.x, minX, maxX);
    this.sasaki.y = getBridgeSurfaceY(this.sasaki.x);

    if (sasakiRes.enteredPhase) {
      this.handleSasakiPhaseEntry(sasakiRes.enteredPhase, sasakiRes.shouldSummonGuards);
    }

    // Resolução de golpe de Ren acertando Sasaki
    const renStep = this.lastRenStep;
    if (
      renStep &&
      renStep.attackActive &&
      renStep.currentAttack &&
      this.lastRenAttackHitSasakiId !== renStep.attackId &&
      !this.sasaki.isKneeling
    ) {
      const atk = renStep.currentAttack;
      const isHeavy = atk.breaksGuard;
      const dx = this.sasaki.x - this.ren.x;
      const inFront = dx * this.ren.fsm.facing >= -18;
      const dist = Math.abs(dx);

      if (this.sasaki.isFinisherOpen && inFront && dist <= COMBAT_CONFIG.ren.finisherRangePx + 18) {
        // Golpe final cinematográfico em Sasaki (zoom, 8 quadros hitstop, mancha grande, -25% vida)
        this.lastRenAttackHitSasakiId = renStep.attackId;
        const hitRes = this.sasaki.receiveHit(0, 0, true);
        this.hitstopFrames = SASAKI_CONFIG.finisherHitstopFrames;
        this.cinematicZoomMs = 550;
        this.cinematicFocusX = (this.ren.x + this.sasaki.x) * 0.5;
        this.camera.triggerShake(7, 240);
        this.inkFx.spawnInkBurst(this.sasaki.x, this.sasaki.y - 54, 34, true);
        this.inkFx.spawnImpactRing(this.sasaki.x, this.sasaki.y - 54, true);
        this.audio.onFinisherSlash?.();
        this.pushCallout('GOLPE FINAL!', this.sasaki.x, this.sasaki.y - 122, true);

        if (hitRes.enteredPhase) {
          this.handleSasakiPhaseEntry(hitRes.enteredPhase, hitRes.shouldSummonGuards);
        }
        if (hitRes.fellToKnees) {
          this.enterStage('SASAKI_SPEECH');
          return;
        }
      } else if (inFront && dist <= atk.rangePx + 12) {
        this.lastRenAttackHitSasakiId = renStep.attackId;
        const hitRes = this.sasaki.receiveHit(atk.damage, atk.postureDamage, false);
        this.hitstopFrames = isHeavy
          ? COMBAT_CONFIG.impact.hitstopHeavyFrames
          : COMBAT_CONFIG.impact.hitstopLightFrames;
        this.camera.triggerShake(
          COMBAT_CONFIG.impact.shakeMagnitudePx,
          COMBAT_CONFIG.impact.shakeDurationMs,
        );
        this.inkFx.spawnInkBurst(this.sasaki.x, this.sasaki.y - 54, isHeavy ? 20 : 10, isHeavy);
        if (isHeavy) {
          this.inkFx.spawnImpactRing(this.sasaki.x, this.sasaki.y - 54, true);
          this.audio.onHeavyHit?.();
        } else {
          this.audio.onLightHit?.();
        }

        if (hitRes.postureBroken) {
          this.pushCallout('POSTURA QUEBRADA!', this.sasaki.x, this.sasaki.y - 120, true);
        } else if (this.sasaki.state === 'OPEN_GUARD') {
          this.pushCallout('GUARDA ABERTA!', this.sasaki.x, this.sasaki.y - 110, true);
        }

        if (hitRes.enteredPhase) {
          this.handleSasakiPhaseEntry(hitRes.enteredPhase, hitRes.shouldSummonGuards);
        }
        if (hitRes.fellToKnees) {
          this.enterStage('SASAKI_SPEECH');
          return;
        }
      }
    }

    // Resolução de golpe de Sasaki acertando Ren
    if (this.sasaki.isAttackActive && !this.sasaki.attackHitApplied && this.ren.fsm.state !== 'DEAD') {
      const hitRange = this.sasaki.state === 'LUNGE_ACTIVE' ? 76 : SASAKI_CONFIG.comboRangePx;
      const dist = Math.abs(this.ren.x - this.sasaki.x);
      if (dist <= hitRange) {
        this.sasaki.attackHitApplied = true;
        const damage =
          this.sasaki.state === 'LUNGE_ACTIVE'
            ? SASAKI_CONFIG.lungeDamage
            : SASAKI_CONFIG.comboDamage;
        const hitRes = this.ren.receiveAttack({
          damage,
          postureDamage: COMBAT_CONFIG.posture.onLightHit,
          breaksGuard: false,
        });
        this.handleRenDefenseOutcome(hitRes.outcome, () => {
          const parryRes = this.sasaki.onParried();
          if (parryRes.postureBroken) {
            this.pushCallout('POSTURA QUEBRADA!', this.sasaki.x, this.sasaki.y - 120, true);
          }
        });
      }
    }

    // Atualiza eventuais guardas chamados na Fase 3
    this.stepGuards(dtMs, minX, maxX, false);

    const focusX = (this.ren.x + this.sasaki.x) * 0.5;
    this.camera.follow(focusX, getBridgeSurfaceY(focusX) - 65, 0.1);
  }

  private handleSasakiPhaseEntry(phase: SasakiPhase, summonGuards: boolean): void {
    if (phase === 2) {
      this.audio.onAmbienceChange?.('boss_p2');
      this.pushCallout('FASE II — TRÊS CORTES', this.sasaki.x, this.sasaki.y - 130, true);
    } else if (phase === 3) {
      this.pushCallout('FASE III — REFORÇOS!', this.sasaki.x, this.sasaki.y - 130, true);
      if (summonGuards) {
        const leftG = new GuardEntity(860, getBridgeSurfaceY(860));
        const rightG = new GuardEntity(1600, getBridgeSurfaceY(1600));
        this.guards.push(leftG, rightG);
      }
    }
  }

  private stepRenMovementAndCombat(dtMs: number, minX: number, maxX: number): void {
    const frame = this.input.currentFrame;
    const prevX = this.ren.x;
    const renStep = this.ren.update(dtMs, frame, { minX, maxX }, false);
    this.lastRenStep = renStep;

    for (const action of renStep.consumedActions) {
      this.input.consume(action);
      if (action === 'guard') {
        this.classifyParryTimingOnPress();
      }
    }

    const moved = Math.abs(this.ren.x - prevX) > 0.25 && this.ren.fsm.state === 'MOVING';
    this.updateFootsteps(dtMs, moved);

    if (this.ren.fsm.state === 'DEAD') {
      if (!this.fallRecordedForCurrentDeath) {
        this.fallRecordedForCurrentDeath = true;
        const loc: FallLocation =
          this.stage === 'BOSS_FIGHT'
            ? this.sasaki.currentPhase === 3
              ? 'sasaki_p3'
              : this.sasaki.currentPhase === 2
                ? 'sasaki_p2'
                : 'sasaki_p1'
            : 'bridge_guards';
        this.telemetry.recordFall(loc);
      }
      if (this.retryBtn.hidden) {
        this.retryBtn.hidden = false;
      }
    }
  }

  // Classifica tentativas de aparo que foram cedo demais ou tarde demais em relação ao golpe inimigo.
  private classifyParryTimingOnPress(): void {
    const sinceHitMs = this.visualTimeMs - this.lastEnemyHitTimeMs;
    if (sinceHitMs > 0 && sinceHitMs <= 250) {
      this.telemetry.recordParryLate(sinceHitMs);
      this.lastEnemyHitTimeMs = -9999;
      return;
    }

    // Verifica se algum inimigo está em aviso de ataque, mas ainda longe da janela de aparo
    let minRemainingMs = Infinity;
    for (const g of this.guards) {
      if (g.state === 'TELEGRAPH') {
        const rem = Math.max(0, g.currentTelegraphDurationMs - g.stateElapsedMs);
        if (rem < minRemainingMs) minRemainingMs = rem;
      }
    }
    if (
      this.stage === 'BOSS_FIGHT' &&
      (this.sasaki.state === 'LUNGE_TELEGRAPH' || this.sasaki.state === 'COMBO_TELEGRAPH')
    ) {
      const rem = Math.max(0, this.sasaki.stateDurationMs - this.sasaki.stateElapsedMs);
      if (rem < minRemainingMs) minRemainingMs = rem;
    }

    if (Number.isFinite(minRemainingMs) && minRemainingMs > this.parryWindowMs) {
      this.telemetry.recordParryEarly(minRemainingMs - this.parryWindowMs);
    }
  }

  private stepGuards(dtMs: number, minX: number, maxX: number, countBridgeDefeats: boolean): void {
    const renStep = this.lastRenStep;
    for (const guard of this.guards) {
      if (guard.state === 'DEAD') continue;

      guard.update(dtMs, this.ren.x, this.ren.fsm.state !== 'DEAD', { minX, maxX }, false);

      // Ataque de Ren acertando o guarda
      if (
        renStep &&
        renStep.attackActive &&
        renStep.currentAttack &&
        this.lastRenAttackHitGuardIds.get(guard) !== renStep.attackId
      ) {
        const atk = renStep.currentAttack;
        const isHeavy = atk.breaksGuard;
        const dx = guard.x - this.ren.x;
        const inFront = dx * this.ren.fsm.facing >= -18;
        const dist = Math.abs(dx);
        const reach = guard.isFinisherOpen ? COMBAT_CONFIG.ren.finisherRangePx : atk.rangePx;

        if (inFront && dist <= reach) {
          this.lastRenAttackHitGuardIds.set(guard, renStep.attackId);
          const res = guard.receiveHit(atk.damage, atk.postureDamage, isHeavy);
          const gy = getBridgeSurfaceY(guard.x);
          this.hitstopFrames =
            res.outcome === 'finisher' || isHeavy
              ? COMBAT_CONFIG.impact.hitstopHeavyFrames
              : COMBAT_CONFIG.impact.hitstopLightFrames;
          this.camera.triggerShake(
            COMBAT_CONFIG.impact.shakeMagnitudePx,
            COMBAT_CONFIG.impact.shakeDurationMs,
          );
          this.inkFx.spawnInkBurst(
            guard.x,
            gy - 50,
            res.outcome === 'finisher' || isHeavy ? 20 : 10,
            isHeavy || res.outcome === 'guard_broken' || res.outcome === 'finisher',
          );

          if (res.outcome === 'finisher') {
            this.inkFx.spawnImpactRing(guard.x, gy - 50, true);
            this.audio.onFinisherSlash?.();
            this.pushCallout('GOLPE FINAL!', guard.x, gy - 110, true);
          } else if (res.outcome === 'guard_broken') {
            this.inkFx.spawnImpactRing(guard.x, gy - 50, true);
            this.audio.onHeavyHit?.();
            this.pushCallout('GUARDA QUEBRADA!', guard.x, gy - 108, true);
          } else if (res.outcome === 'guarded') {
            this.audio.onGuardedHit?.();
          } else if (isHeavy) {
            this.audio.onHeavyHit?.();
          } else {
            this.audio.onLightHit?.();
          }

          if (res.killed && countBridgeDefeats) {
            this.defeatedBridgeGuards += 1;
          }
          continue;
        }
      }

      // Ataque do guarda acertando Ren
      const guardAtk = guard.getActiveAttack();
      if (
        guardAtk &&
        this.lastGuardAttackAppliedIds.get(guard) !== guardAtk.attackId &&
        this.ren.fsm.state !== 'DEAD'
      ) {
        const dist = Math.abs(this.ren.x - guard.x);
        if (dist <= guardAtk.rangePx) {
          this.lastGuardAttackAppliedIds.set(guard, guardAtk.attackId);
          const hitRes = this.ren.receiveAttack({
            damage: guardAtk.damage,
            postureDamage: guardAtk.postureDamage,
            breaksGuard: guardAtk.breaksGuard,
          });
          this.handleRenDefenseOutcome(hitRes.outcome, () => {
            guard.onParriedByRen();
          });
        }
      }
    }
  }

  private handleRenDefenseOutcome(
    outcome: IncomingHitOutcome,
    onParryEnemy: () => void,
  ): void {
    const ry = getBridgeSurfaceY(this.ren.x);
    if (outcome === 'parried') {
      this.telemetry.recordParryPerfect();
      onParryEnemy();
      this.hitstopFrames = COMBAT_CONFIG.impact.hitstopParryFrames;
      this.camera.triggerShake(
        COMBAT_CONFIG.impact.shakeMagnitudePx,
        COMBAT_CONFIG.impact.shakeDurationMs,
      );
      this.inkFx.spawnInkBurst(this.ren.x + this.ren.fsm.facing * 26, ry - 54, 14, true);
      this.inkFx.spawnImpactRing(this.ren.x + this.ren.fsm.facing * 26, ry - 54, true);
      this.audio.onPerfectParry?.();
      this.pushCallout('APARO!', this.ren.x, ry - 112, true);
    } else if (outcome === 'guarded') {
      this.lastEnemyHitTimeMs = this.visualTimeMs;
      this.hitstopFrames = COMBAT_CONFIG.impact.hitstopLightFrames;
      this.inkFx.spawnInkBurst(this.ren.x, ry - 50, 6, false);
      this.inkFx.spawnImpactRing(this.ren.x, ry - 50, false);
      this.audio.onGuardedHit?.();
    } else if (outcome === 'hit') {
      this.lastEnemyHitTimeMs = this.visualTimeMs;
      this.hitstopFrames = COMBAT_CONFIG.impact.hitstopLightFrames;
      this.camera.triggerShake(
        COMBAT_CONFIG.impact.shakeMagnitudePx,
        COMBAT_CONFIG.impact.shakeDurationMs,
      );
      this.inkFx.spawnInkBurst(this.ren.x, ry - 50, 14, true);
      this.audio.onLightHit?.();
    }
  }

  private updateFootsteps(dtMs: number, moving: boolean): void {
    if (!moving) {
      this.footstepTimerMs = 120;
      return;
    }
    this.footstepTimerMs -= dtMs;
    if (this.footstepTimerMs <= 0) {
      this.footstepTimerMs = 290;
      this.audio.onFootstep?.();
    }
  }

  private pushCallout(text: string, x: number, y: number, danger: boolean): void {
    this.callouts.push({ text, x, y, remainingMs: 850, danger });
  }

  private updateCallouts(dtMs: number): void {
    for (let i = this.callouts.length - 1; i >= 0; i -= 1) {
      const c = this.callouts[i];
      if (!c) continue;
      c.remainingMs -= dtMs;
      c.y -= 0.025 * dtMs;
      if (c.remainingMs <= 0) {
        this.callouts.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    // Cartelas de texto puro em fundo preto
    if (this.stage === 'CARD_OPENING') {
      this.renderTitleCard(ctx, camera, OPENING_CARD_TEXT, true);
      return;
    }
    if (this.stage === 'CARD_MID') {
      this.renderTitleCard(ctx, camera, MID_CARD_TEXT, true);
      return;
    }
    if (this.stage === 'OUTCOME_KILL') {
      this.renderKillSlashScreen(ctx, camera);
      return;
    }
    if (this.stage === 'CARD_END') {
      this.renderTitleCard(ctx, camera, END_CARD_TEXT, false);
      return;
    }

    // Cena na ponte sob chuva
    ctx.save();
    if (this.cinematicZoom > 1.001) {
      const cx = this.cinematicFocusX - camera.x + camera.offsetX;
      const cy = getBridgeSurfaceY(this.cinematicFocusX) - 55 - camera.y + camera.offsetY;
      ctx.translate(cx, cy);
      ctx.scale(this.cinematicZoom, this.cinematicZoom);
      ctx.translate(-cx, -cy);
    }

    // 1. Cenário da ponte (céu, paralaxe de telhados, rio, pilares, lanternas, deck)
    this.environment.renderBackground(ctx, camera);

    // 2. Personagens no espaço do mundo (respeitando zoom da câmera)
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);

    // Guardas ativos
    for (const guard of this.guards) {
      if (guard.state === 'DEAD') continue;
      const pose = sampleGuardPose(guard, this.visualTimeMs);
      const gy = getBridgeSurfaceY(guard.x);
      const sword = drawSumieCharacter(ctx, {
        x: guard.x,
        y: gy,
        facing: guard.facing,
        pose,
        kind: 'guard',
        highlightDanger: guard.state === 'STUNNED',
        telegraphGlint: guard.state === 'TELEGRAPH' ? guard.telegraphProgress : 0,
      });
      if (guard.state === 'ATTACK_ACTIVE') {
        this.inkFx.addSwordTrail('guard', sword.baseX, sword.baseY, sword.tipX, sword.tipY, true);
      }
    }

    // Capitão Sasaki (visível a partir do duelo de reflexo)
    if (
      this.stage === 'REFLEX_DUEL' ||
      this.stage === 'BOSS_FIGHT' ||
      this.stage === 'SASAKI_SPEECH' ||
      this.stage === 'CHOICE' ||
      this.stage === 'OUTCOME_SPARE'
    ) {
      const sasakiPose = sampleSasakiAnimatedPose(this.sasaki.animSnapshot, this.visualTimeMs);
      const sasakiSword = drawSumieCharacter(ctx, {
        x: this.sasaki.x,
        y: this.sasaki.y,
        facing: this.sasaki.facing,
        pose: sasakiPose,
        kind: 'sasaki',
        highlightDanger: this.sasaki.state === 'STUNNED' || this.sasaki.state === 'OPEN_GUARD',
        telegraphGlint: this.sasaki.telegraphProgress,
      });
      if (this.sasaki.isAttackActive) {
        this.inkFx.addSwordTrail(
          'sasaki',
          sasakiSword.baseX,
          sasakiSword.baseY,
          sasakiSword.tipX,
          sasakiSword.tipY,
          true,
        );
      }
    }

    // Ren
    const renPose =
      this.stage === 'REFLEX_DUEL'
        ? REN_POSES.guard
        : this.stage === 'OUTCOME_SPARE'
          ? this.stageElapsedMs > 600
            ? sampleRenAnimatedPose(this.ren, this.visualTimeMs)
            : REN_POSES.idle
          : sampleRenAnimatedPose(this.ren, this.visualTimeMs);

    const renSword = drawSumieCharacter(ctx, {
      x: this.ren.x,
      y: getBridgeSurfaceY(this.ren.x),
      facing: this.ren.fsm.facing,
      pose: renPose,
      kind: 'ren',
      alpha: this.ren.fsm.isInvulnerable ? 0.48 : 1,
      highlightDanger: this.ren.fsm.state === 'STAGGER' || this.ren.fsm.state === 'DEAD',
      parryGlow: this.ren.fsm.state === 'PARRY',
    });

    if (this.ren.fsm.attackPhase === 'active') {
      this.inkFx.addSwordTrail(
        'ren',
        renSword.baseX,
        renSword.baseY,
        renSword.tipX,
        renSword.tipY,
        this.ren.fsm.state === 'ATTACK_HEAVY',
      );
    }

    // Efeitos de tinta e avisos flutuantes
    this.inkFx.render(ctx);
    this.renderCallouts(ctx);
    ctx.restore();

    // 3. Chuva e respingos em primeiro plano
    this.environment.renderForegroundRain(ctx, camera);
    ctx.restore();

    // 4. Elementos de tela por estágio (HUD, duelo de reflexo ou fala final)
    if (this.stage === 'BRIDGE_GUARDS' || this.stage === 'BOSS_FIGHT') {
      this.renderCombatHud(ctx, camera);
    } else if (this.stage === 'REFLEX_DUEL') {
      this.renderReflexDuelHud(ctx, camera);
    } else if (this.stage === 'SASAKI_SPEECH' || this.stage === 'CHOICE') {
      this.renderSasakiSpeechHud(ctx, camera);
    }
  }

  private renderTitleCard(
    ctx: CanvasRenderingContext2D,
    camera: Camera2D,
    text: string,
    autoFadeOut: boolean,
  ): void {
    const { palette } = COMBAT_CONFIG;
    const w = camera.viewWidth;
    const h = camera.viewHeight + Math.max(0, camera.bottomPad);

    ctx.save();
    ctx.fillStyle = '#0D0D0D';
    ctx.fillRect(0, 0, w, h);

    // Entrada e saída suaves
    let alpha = Math.min(1, this.stageElapsedMs / CARD_FADE_MS);
    if (autoFadeOut && this.stageElapsedMs > CARD_DURATION_MS - CARD_FADE_MS) {
      alpha = Math.max(0, (CARD_DURATION_MS - this.stageElapsedMs) / CARD_FADE_MS);
    }

    ctx.globalAlpha = alpha;

    // Moldura fina clássica de cinema mudo / jidaigeki
    const pad = 34;
    ctx.strokeStyle = 'rgba(232, 228, 217, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(pad, pad, w - pad * 2, camera.viewHeight - pad * 2);
    ctx.strokeStyle = 'rgba(232, 228, 217, 0.18)';
    ctx.strokeRect(pad + 6, pad + 6, w - (pad + 6) * 2, camera.viewHeight - (pad + 6) * 2);

    // Texto branco centralizado em fonte com serifa
    ctx.fillStyle = palette.paper;
    ctx.font = '600 24px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, w * 0.5, camera.viewHeight * 0.46);

    if (autoFadeOut) {
      ctx.fillStyle = 'rgba(232, 228, 217, 0.42)';
      ctx.font = '500 11px system-ui, sans-serif';
      ctx.fillText('Toque na tela para avançar', w * 0.5, camera.viewHeight - pad - 18);
    }

    ctx.restore();
  }

  private renderKillSlashScreen(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const w = camera.viewWidth;
    const h = camera.viewHeight + Math.max(0, camera.bottomPad);

    ctx.save();
    ctx.fillStyle = '#0B0B0B';
    ctx.fillRect(0, 0, w, h);

    // Pincelada vermelha atravessando a tela preta, sem mostrar a morte
    const p = this.killSlashProgress;
    const x0 = w * 0.12;
    const y0 = camera.viewHeight * 0.68;
    const x1 = x0 + (w * 0.78) * p;
    const y1 = y0 - (camera.viewHeight * 0.36) * p;

    ctx.strokeStyle = palette.danger;
    ctx.lineCap = 'round';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5 - 14, x1, y1);
    ctx.stroke();

    ctx.lineWidth = 5;
    ctx.globalAlpha = 0.7;
    ctx.beginPath();
    ctx.moveTo(x0 + 24, y0 + 10);
    ctx.lineTo(x1 - 12, y1 + 8);
    ctx.stroke();

    ctx.restore();
  }

  private renderReflexDuelHud(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const cx = camera.viewWidth * 0.5;
    // Área segura abaixo da faixa preta superior de cinema (10% da altura)
    const letterboxH = Math.round(camera.viewHeight * 0.1);
    const safeTop = letterboxH + 14;
    const maxTextW = Math.max(240, camera.viewWidth - 48);

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    if (this.duel.phase === 'INTRO') {
      ctx.fillStyle = palette.inkDark;
      ctx.font = '800 17px Georgia, serif';
      const prompt = this.input.touch.isEnabled
        ? 'Espere o sinal vermelho e toque em Corte'
        : 'Espere o sinal vermelho e aperte J ou clique';
      ctx.fillText(prompt, cx, safeTop + 6, maxTextW);
    } else if (this.duel.phase === 'WAITING_FOR_SIGNAL') {
      ctx.fillStyle = palette.inkDark;
      ctx.font = '700 15px Georgia, serif';
      ctx.fillText('DUELO DE REFLEXO — AGUARDE O SINAL...', cx, safeTop, maxTextW);
      ctx.fillStyle = palette.inkMid;
      ctx.font = '600 12px system-ui, sans-serif';
      const sub = this.input.touch.isEnabled
        ? 'Só o botão Corte conta — aguarde o lampejo vermelho'
        : 'Só J ou clique esquerdo conta — aguarde o lampejo vermelho';
      ctx.fillText(sub, cx, safeTop + 22, maxTextW);
    } else if (this.duel.phase === 'SIGNAL_ACTIVE') {
      // Lampejo vermelho intenso no centro da área útil
      ctx.fillStyle = 'rgba(165, 43, 43, 0.22)';
      ctx.fillRect(0, 0, camera.viewWidth, camera.viewHeight);

      ctx.fillStyle = palette.danger;
      ctx.font = '900 26px Georgia, serif';
      ctx.fillText('CORTE!', cx, safeTop + 2, maxTextW);

      const starY = Math.min(camera.viewHeight * 0.44, safeTop + 76);
      const starR = Math.min(44, camera.viewHeight * 0.1);
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(cx - starR, starY);
      ctx.lineTo(cx + starR, starY);
      ctx.moveTo(cx, starY - starR);
      ctx.lineTo(cx, starY + starR);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, starY, 11, 0, Math.PI * 2);
      ctx.fill();
    } else if (this.duel.phase === 'SHOWING_RESULT') {
      const won = this.duel.outcome === 'player_won';
      ctx.fillStyle = won ? palette.inkDark : palette.danger;
      ctx.font = '900 24px Georgia, serif';
      const title = won ? `REAÇÃO: ${this.duel.reactionMs ?? 0} ms` : 'LARGADA QUEIMADA!';
      ctx.fillText(title, cx, safeTop + 8, maxTextW);

      ctx.font = '700 14px Georgia, serif';
      ctx.fillStyle = palette.inkDark;
      ctx.fillText(
        won ? 'Sasaki inicia com 50% de postura!' : 'Sasaki ataca primeiro!',
        cx,
        safeTop + 40,
        maxTextW,
      );
    }

    ctx.restore();
  }

  private renderSasakiSpeechHud(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const cx = camera.viewWidth * 0.5;
    const letterboxH = Math.round(camera.viewHeight * 0.1);
    const boxW = Math.min(660, camera.viewWidth - 40);
    const boxH = 64;
    const boxY = letterboxH + 12;

    ctx.save();
    ctx.fillStyle = 'rgba(23, 23, 23, 0.86)';
    ctx.fillRect(cx - boxW * 0.5, boxY, boxW, boxH);
    ctx.strokeStyle = 'rgba(232, 228, 217, 0.4)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - boxW * 0.5, boxY, boxW, boxH);

    ctx.fillStyle = palette.inkLight;
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('CAPITÃO SASAKI', cx, boxY + 10, boxW - 24);

    ctx.fillStyle = palette.paper;
    ctx.font = '600 16px Georgia, serif';
    ctx.fillText(`"${SASAKI_FINAL_LINE}"`, cx, boxY + 32, boxW - 24);
    ctx.restore();
  }

  private renderCombatHud(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const leftX = 20;
    const topY = 18;

    ctx.save();
    ctx.fillStyle = palette.inkDark;
    ctx.font = '800 12px Georgia, serif';
    ctx.textAlign = 'left';
    ctx.fillText('REN', leftX, topY + 10);

    for (let i = 0; i < COMBAT_CONFIG.ren.maxHealth; i += 1) {
      const fill = Math.max(0, Math.min(1, this.ren.fsm.health - i));
      this.drawHeart(ctx, leftX + 44 + i * 20, topY + 6, 7, fill);
    }
    this.drawBar(ctx, leftX, topY + 20, 146, 8, this.ren.fsm.posture.ratio, this.ren.fsm.posture.ratio >= 0.7);

    const cx = camera.viewWidth * 0.5;
    if (this.stage === 'BOSS_FIGHT') {
      const barW = 260;
      const bx = cx - barW * 0.5;
      ctx.fillStyle = palette.inkDark;
      ctx.font = '800 12px Georgia, serif';
      ctx.textAlign = 'center';
      const statusSuffix = this.sasaki.isFinisherOpen
        ? ' — ATORDOADO! (GOLPE FINAL)'
        : this.sasaki.state === 'OPEN_GUARD'
          ? ' — GUARDA ABERTA!'
          : ` · FASE ${this.sasaki.currentPhase}`;
      ctx.fillText(`CAPITÃO SASAKI${statusSuffix}`, cx, topY + 10);

      // Barra de vida de Sasaki
      ctx.fillStyle = 'rgba(23, 23, 23, 0.22)';
      ctx.fillRect(bx, topY + 15, barW, 7);
      ctx.fillStyle = palette.inkDark;
      ctx.fillRect(bx, topY + 15, barW * this.sasaki.healthRatio, 7);

      // Barra de postura de Sasaki
      this.drawBar(ctx, bx, topY + 26, barW, 8, this.sasaki.posture.ratio, this.sasaki.posture.ratio >= 0.7);
    } else if (this.stage === 'BRIDGE_GUARDS') {
      const aliveGuard = this.guards.find((g) => g.state !== 'DEAD');
      ctx.fillStyle = palette.inkDark;
      ctx.font = '800 12px Georgia, serif';
      ctx.textAlign = 'center';
      if (aliveGuard) {
        const barW = 190;
        const bx = cx - barW * 0.5;
        ctx.fillText(
          aliveGuard.isFinisherOpen ? 'GUARDA — GOLPE FINAL!' : `GUARDA ${this.guardWaveSpawned}/2`,
          cx,
          topY + 10,
        );
        ctx.fillStyle = 'rgba(23, 23, 23, 0.18)';
        ctx.fillRect(bx, topY + 15, barW, 6);
        ctx.fillStyle = palette.inkDark;
        ctx.fillRect(bx, topY + 15, barW * (aliveGuard.health / COMBAT_CONFIG.guard.maxHealth), 6);
        this.drawBar(ctx, bx, topY + 25, barW, 8, aliveGuard.posture.ratio, aliveGuard.posture.ratio >= 0.7);
      } else {
        ctx.fillText('AVANCE PELA PONTE →', cx, topY + 14);
      }
    }

    ctx.restore();
  }

  private renderCallouts(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 15px Georgia, serif';
    for (const c of this.callouts) {
      ctx.globalAlpha = Math.min(1, c.remainingMs / 250);
      ctx.fillStyle = c.danger ? palette.danger : palette.inkDark;
      ctx.fillText(c.text, c.x, c.y);
    }
    ctx.restore();
  }

  private drawHeart(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    size: number,
    fillRatio: number,
  ): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.moveTo(0, size * 0.7);
    ctx.bezierCurveTo(-size, 0, -size, -size * 0.85, 0, -size * 0.25);
    ctx.bezierCurveTo(size, -size * 0.85, size, 0, 0, size * 0.7);
    ctx.closePath();
    ctx.fillStyle = 'rgba(23, 23, 23, 0.14)';
    ctx.fill();
    if (fillRatio > 0) {
      ctx.save();
      ctx.clip();
      ctx.fillStyle = palette.danger;
      ctx.fillRect(-size, size * 0.7 - size * 1.6 * fillRatio, size * 2, size * 1.6);
      ctx.restore();
    }
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.restore();
  }

  private drawBar(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    ratio: number,
    danger: boolean,
  ): void {
    const { palette } = COMBAT_CONFIG;
    ctx.fillStyle = 'rgba(23, 23, 23, 0.16)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = danger ? palette.danger : palette.inkMid;
    ctx.fillRect(x, y, w * Math.max(0, Math.min(1, ratio)), h);
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }
}
