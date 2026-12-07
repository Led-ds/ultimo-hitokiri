import { COMBAT_CONFIG } from '../combat/config';
import type { TrainingDummyEntity } from '../entities/trainingDummy';
import type { Camera2D } from './camera';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

// Cenário sumi-e: papel texturizado ao fundo (em cache para 60 fps), chão de madeira,
// chuva leve apenas visual e boneco de treino em estilo tinta nanquim.
export class SumieEnvironment {
  private readonly rain: RainDrop[] = [];
  private bgCache: HTMLCanvasElement | null = null;

  constructor() {
    const { world } = COMBAT_CONFIG;
    // 55 gotas inclinadas leves — custo mínimo por quadro
    let seed = 1337;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    for (let i = 0; i < 55; i += 1) {
      this.rain.push({
        x: rand() * world.width,
        y: rand() * world.floorY,
        len: 14 + rand() * 18,
        speed: 480 + rand() * 220,
      });
    }
  }

  update(dtMs: number): void {
    const dtSec = dtMs / 1000;
    const { world } = COMBAT_CONFIG;
    for (const drop of this.rain) {
      drop.x -= drop.speed * 0.22 * dtSec;
      drop.y += drop.speed * dtSec;
      if (drop.y > world.floorY) {
        drop.y = -drop.len;
        drop.x = ((drop.x + world.width * 1.15) % world.width);
      }
    }
  }

  renderBackground(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { world, palette } = COMBAT_CONFIG;
    this.ensureBackgroundCache();

    if (this.bgCache) {
      ctx.drawImage(this.bgCache, 0, 0);
    } else {
      ctx.fillStyle = palette.paper;
      ctx.fillRect(0, 0, world.width, world.height);
    }

    // Estende a cor do piso caso haja bottomPad para controles de toque
    if (camera.bottomPad > 0) {
      ctx.fillStyle = palette.inkLight;
      ctx.fillRect(0, world.height, world.width, camera.bottomPad + 40);
    }
  }

  renderRain(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    ctx.strokeStyle = palette.inkMid;
    ctx.globalAlpha = 0.24;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    for (const drop of this.rain) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - drop.len * 0.22, drop.y + drop.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  renderTrainingDummy(ctx: CanvasRenderingContext2D, dummy: TrainingDummyEntity): void {
    const { palette } = COMBAT_CONFIG;
    const shakeX = dummy.hitShakeMs > 0 ? Math.sin(dummy.hitShakeMs * 0.28) * 5 : 0;

    ctx.save();
    ctx.translate(dummy.x + shakeX, dummy.y);

    // Sombra na madeira
    ctx.fillStyle = 'rgba(23, 23, 23, 0.2)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Base e poste de madeira
    ctx.fillStyle = palette.inkMid;
    ctx.fillRect(-16, -8, 32, 8);
    ctx.fillStyle = palette.inkDark;
    ctx.fillRect(-7, -96, 14, 88);

    // Enrolamento de palha (makiwara)
    ctx.fillStyle = palette.inkLight;
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 2;
    ctx.fillRect(-14, -76, 28, 36);
    ctx.strokeRect(-14, -76, 28, 36);
    ctx.beginPath();
    ctx.moveTo(-14, -64);
    ctx.lineTo(14, -64);
    ctx.moveTo(-14, -52);
    ctx.lineTo(14, -52);
    ctx.stroke();

    // Topo arredondado
    ctx.fillStyle = palette.inkDark;
    ctx.beginPath();
    ctx.arc(0, -100, 10, 0, Math.PI * 2);
    ctx.fill();

    // Braço articulado do ataque falso (para treino de aparo)
    let armAngle = -0.35;
    if (dummy.phase === 'TELEGRAPH') {
      armAngle = -0.35 - dummy.telegraphProgress * 1.45;
    } else if (dummy.phase === 'FAKE_IMPACT') {
      armAngle = 0.25;
    }

    const pivotX = 8;
    const pivotY = -66;
    const tipX = pivotX + Math.cos(armAngle) * 56;
    const tipY = pivotY + Math.sin(armAngle) * 56;

    ctx.strokeStyle = dummy.phase === 'FAKE_IMPACT' ? palette.danger : palette.inkDark;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pivotX, pivotY);
    ctx.lineTo(tipX, tipY);
    ctx.stroke();

    // Brilho vermelho de aviso no ataque falso
    if (dummy.phase === 'TELEGRAPH') {
      const r = 8 + dummy.telegraphProgress * 12;
      ctx.strokeStyle = palette.danger;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(tipX - r, tipY);
      ctx.lineTo(tipX + r, tipY);
      ctx.moveTo(tipX, tipY - r);
      ctx.lineTo(tipX, tipY + r);
      ctx.stroke();
    }

    ctx.fillStyle = palette.inkMid;
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('BONECO (APARO)', 0, -118);

    if (dummy.lastDamagePopup) {
      ctx.fillStyle = palette.danger;
      ctx.font = '800 14px system-ui, sans-serif';
      ctx.fillText(dummy.lastDamagePopup.label, 0, -136);
    }

    if (dummy.lastParryFeedback) {
      const fb = dummy.lastParryFeedback;
      ctx.fillStyle = fb.grade === 'perfeito' ? palette.inkDark : palette.danger;
      ctx.font = '900 14px system-ui, sans-serif';
      ctx.fillText(fb.label, 0, -156);
    }

    ctx.restore();
  }

  private ensureBackgroundCache(): void {
    if (this.bgCache || typeof document === 'undefined') return;
    const { world, palette } = COMBAT_CONFIG;
    const off = document.createElement('canvas');
    off.width = world.width;
    off.height = world.height;
    const c = off.getContext('2d');
    if (!c) return;

    // 1. Papel washi claro (#E8E4D9)
    c.fillStyle = palette.paper;
    c.fillRect(0, 0, world.width, world.height);

    // 2. Textura sutil de fibras de papel (pré-calculada uma única vez)
    let seed = 9001;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };
    c.fillStyle = 'rgba(150, 147, 141, 0.14)';
    for (let i = 0; i < 240; i += 1) {
      const x = rand() * world.width;
      const y = rand() * world.floorY;
      c.fillRect(x, y, 8 + rand() * 26, 1);
    }

    // 3. Montanhas distantes em aguada sumi-e (#96938D bem translúcido)
    c.fillStyle = 'rgba(150, 147, 141, 0.25)';
    c.beginPath();
    c.moveTo(0, world.floorY);
    c.lineTo(0, 290);
    c.quadraticCurveTo(180, 180, 360, 270);
    c.quadraticCurveTo(560, 150, 760, 255);
    c.quadraticCurveTo(870, 210, world.width, 250);
    c.lineTo(world.width, world.floorY);
    c.closePath();
    c.fill();

    // 4. Painéis shoji / pilares discretos do pátio de treino ao fundo
    c.strokeStyle = 'rgba(75, 75, 75, 0.22)';
    c.lineWidth = 2;
    for (let x = 90; x < world.width; x += 195) {
      c.beginPath();
      c.moveTo(x, 120);
      c.lineTo(x, world.floorY);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(0, 120);
    c.lineTo(world.width, 120);
    c.stroke();

    // 5. Chão de madeira (varanda / dojo)
    c.fillStyle = palette.inkLight;
    c.fillRect(0, world.floorY, world.width, world.height - world.floorY);

    // Linhas horizontais de tábuas
    c.strokeStyle = palette.inkMid;
    c.lineWidth = 1.2;
    for (const py of [world.floorY + 26, world.floorY + 58, world.floorY + 94]) {
      c.beginPath();
      c.moveTo(0, py);
      c.lineTo(world.width, py);
      c.stroke();
    }

    // Juntas de tábuas em perspectiva leve
    for (let x = 40; x < world.width; x += 88) {
      c.beginPath();
      c.moveTo(x, world.floorY);
      c.lineTo(x - 28, world.height);
      c.stroke();
    }

    // Linha principal de tinta nanquim no horizonte do piso
    c.strokeStyle = palette.inkDark;
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(0, world.floorY);
    c.lineTo(world.width, world.floorY);
    c.stroke();

    this.bgCache = off;
  }
}
