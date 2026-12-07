import { COMBAT_CONFIG } from '../combat/config';
import {
  RenStateMachine,
  type IncomingAttack,
  type IncomingHitResult,
  type RenStepResult,
} from '../combat/renStateMachine';
import type { CombatInputFrame } from '../input/types';

// Entidade de Ren no plano 1D horizontal do laboratório (sem depender do Canvas).
export class RenEntity {
  readonly fsm = new RenStateMachine();
  x: number;
  readonly y: number;

  // Controle de renascimento automático caso Ren morra no laboratório
  private deadRespawnTimerMs = 0;

  constructor(startX = 320, floorY = COMBAT_CONFIG.world.floorY) {
    this.x = startX;
    this.y = floorY;
  }

  update(dtMs: number, input: CombatInputFrame): RenStepResult {
    const result = this.fsm.step(dtMs, input);

    if (this.fsm.state === 'DEAD') {
      this.deadRespawnTimerMs += dtMs;
      if (this.deadRespawnTimerMs >= 2200) {
        this.respawn();
      }
      return result;
    }

    this.deadRespawnTimerMs = 0;
    this.x += (result.velocityX * dtMs) / 1000;
    this.x = Math.max(
      COMBAT_CONFIG.world.leftWallX,
      Math.min(COMBAT_CONFIG.world.rightWallX, this.x),
    );
    return result;
  }

  receiveAttack(attack: IncomingAttack): IncomingHitResult {
    return this.fsm.receiveAttack(attack);
  }

  respawn(x = 320): void {
    this.x = x;
    this.deadRespawnTimerMs = 0;
    this.fsm.reset();
  }
}
