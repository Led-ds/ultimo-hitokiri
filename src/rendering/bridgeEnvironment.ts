import { COMBAT_CONFIG } from '../combat/config';
import type { Camera2D } from './camera';

export const BRIDGE_WORLD_WIDTH = 2400;
export const BRIDGE_BASE_FLOOR_Y = COMBAT_CONFIG.world.floorY; // 420
export const BRIDGE_ARCH_HEIGHT_PX = 24;

// Retorna a coordenada Y do piso da ponte de madeira em arco para qualquer X no mundo.
// Arco suave e simétrico, com pico no centro da ponte (onde ocorre o duelo contra Sasaki).
export function getBridgeSurfaceY(x: number): number {
  const t = Math.max(0, Math.min(1, x / BRIDGE_WORLD_WIDTH));
  const arch = Math.sin(t * Math.PI) * BRIDGE_ARCH_HEIGHT_PX;
  return BRIDGE_BASE_FLOOR_Y - arch;
}

interface BridgeRainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
  layer: 0 | 1; // 0 = fundo mais fino, 1 = primeiro plano
}

interface RainSplash {
  x: number;
  y: number;
  ageMs: number;
  durationMs: number;
  radius: number;
}

interface RooftopSilhouette {
  x: number;
  width: number;
  height: number;
  hasPagodaTier: boolean;
  hasLitWindow: boolean;
}

// Cenário da ponte de madeira à noite em Kyoto (1864), estritamente na paleta sumi-e do M0:
// telhados em camadas de paralaxe, rio com reflexo simples, ponte em arco, lanternas e chuva com respingos.
export class BridgeEnvironment {
  private readonly rain: BridgeRainDrop[] = [];
  private readonly splashes: RainSplash[] = [];
  private readonly farRoofs: RooftopSilhouette[] = [];
  private readonly midRoofs: RooftopSilhouette[] = [];
  private readonly lanternXs: number[] = [280, 680, 1080, 1320, 1720, 2120];
  private timeMs = 0;
  private windStrength = 1; // aumenta durante o duelo de reflexo
  private reducedEffects = false;

  constructor() {
    let seed = 1864;
    const rand = (): number => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 0xffffffff;
    };

    // 90 gotas em duas camadas (custo baixo para manter 60 fps em celulares)
    for (let i = 0; i < 90; i += 1) {
      const layer: 0 | 1 = i < 42 ? 0 : 1;
      this.rain.push({
        x: rand() * 1100,
        y: rand() * 520,
        len: layer === 1 ? 18 + rand() * 16 : 11 + rand() * 10,
        speed: layer === 1 ? 640 + rand() * 200 : 460 + rand() * 140,
        layer,
      });
    }

    // Camada distante de telhados de Kyoto
    let rx = -120;
    while (rx < 1700) {
      const width = 90 + Math.floor(rand() * 95);
      this.farRoofs.push({
        x: rx,
        width,
        height: 45 + Math.floor(rand() * 55),
        hasPagodaTier: rand() > 0.78,
        hasLitWindow: rand() > 0.72,
      });
      rx += width + 12 + Math.floor(rand() * 34);
    }

    // Camada intermediária de telhados (mais próxima e mais rápida na paralaxe)
    rx = -100;
    while (rx < 2100) {
      const width = 110 + Math.floor(rand() * 110);
      this.midRoofs.push({
        x: rx,
        width,
        height: 55 + Math.floor(rand() * 68),
        hasPagodaTier: rand() > 0.84,
        hasLitWindow: rand() > 0.65,
      });
      rx += width + 22 + Math.floor(rand() * 48);
    }
  }

  setWindStrength(strength: number): void {
    this.windStrength = Math.max(0.5, Math.min(2.2, strength));
  }

  setReducedEffects(reduced: boolean): void {
    this.reducedEffects = reduced;
  }

  get activeSplashCount(): number {
    return this.splashes.length;
  }

  update(dtMs: number, cameraX: number): void {
    this.timeMs += dtMs;
    const dtSec = dtMs / 1000;
    const slant = 0.24 * this.windStrength;
    const viewW = COMBAT_CONFIG.world.width + 160;

    const dropCount = this.reducedEffects ? 38 : this.rain.length;
    for (let i = 0; i < dropCount; i += 1) {
      const drop = this.rain[i];
      if (!drop) continue;
      drop.x -= drop.speed * slant * dtSec;
      drop.y += drop.speed * dtSec;

      const worldX = cameraX - 80 + drop.x;
      const surfaceY = getBridgeSurfaceY(worldX);

      if (drop.y >= surfaceY) {
        if (drop.layer === 1 && this.splashes.length < (this.reducedEffects ? 12 : 34)) {
          this.splashes.push({
            x: worldX,
            y: surfaceY,
            ageMs: 0,
            durationMs: 180 + (i % 4) * 35,
            radius: 4 + (i % 3) * 2.2,
          });
        }
        drop.y = -drop.len - (i % 15) * 6;
        drop.x = ((drop.x + viewW * 1.18) % viewW);
      }
    }

    for (let i = this.splashes.length - 1; i >= 0; i -= 1) {
      const s = this.splashes[i];
      if (!s) continue;
      s.ageMs += dtMs;
      if (s.ageMs >= s.durationMs) {
        this.splashes.splice(i, 1);
      }
    }
  }

  // Desenha céu, lua, montanhas, telhados em paralaxe, rio com reflexo, pilares e piso da ponte.
  renderBackground(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const viewW = camera.viewWidth;
    const viewH = camera.viewHeight + Math.max(0, camera.bottomPad) + 60;

    // 1. Céu noturno em aguada sumi-e (contraste limpo para silhuetas escuras)
    ctx.save();
    ctx.setTransform(ctx.getTransform()); // preserva DPR
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, '#96938D');
    grad.addColorStop(0.55, '#C8C3B8');
    grad.addColorStop(0.78, palette.paper);
    grad.addColorStop(1, '#4B4B4B');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);

    // 2. Lua pálida e nuvens lentas (paralaxe 0.06)
    const moonX = viewW * 0.74 - camera.x * 0.05;
    const moonY = 92;
    ctx.fillStyle = palette.paper;
    ctx.beginPath();
    ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(232, 228, 217, 0.22)';
    ctx.beginPath();
    ctx.arc(moonX, moonY, 54, 0, Math.PI * 2);
    ctx.fill();

    // 3. Montanhas distantes de Kyoto (paralaxe 0.16)
    this.renderMountainLayer(ctx, viewW, camera.x * 0.16, 285, 'rgba(75, 75, 75, 0.28)');

    // 4. Telhados distantes (paralaxe 0.30)
    this.renderRoofLayer(ctx, this.farRoofs, camera.x * 0.3, 338, 'rgba(75, 75, 75, 0.42)', 0.78);

    // 5. Telhados intermediários (paralaxe 0.52)
    this.renderRoofLayer(ctx, this.midRoofs, camera.x * 0.52, 368, 'rgba(23, 23, 23, 0.52)', 1.0);

    // 6. Rio abaixo da ponte com reflexos horizontais simples
    this.renderRiver(ctx, viewW, viewH, camera.x, moonX);

    ctx.restore();

    // 7. Ponte de madeira em arco (no espaço do mundo, respeitando zoom da câmera)
    ctx.save();
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);
    this.renderBridgeStructure(ctx, camera);
    ctx.restore();
  }

  // Desenha chuva em primeiro plano e respingos na madeira da ponte (acima dos personagens).
  renderForegroundRain(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const slant = 0.24 * this.windStrength;

    ctx.save();
    // Respingos no espaço do mundo (respeitando zoom da câmera)
    ctx.scale(camera.zoom, camera.zoom);
    ctx.translate(-camera.x + camera.offsetX, -camera.y + camera.offsetY);
    ctx.strokeStyle = palette.paper;
    ctx.lineWidth = 1.2;
    for (const s of this.splashes) {
      const k = s.ageMs / s.durationMs;
      ctx.globalAlpha = (1 - k) * 0.55;
      const r = s.radius * (0.4 + k * 0.9);
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // Gotas inclinadas em espaço de tela
    ctx.save();
    const dropCount = this.reducedEffects ? 38 : this.rain.length;
    ctx.beginPath();
    ctx.strokeStyle = palette.inkDark;
    ctx.globalAlpha = 0.22;
    ctx.lineWidth = 1.1;
    for (let i = 0; i < dropCount; i += 1) {
      const drop = this.rain[i];
      if (!drop) continue;
      ctx.moveTo(drop.x - 80, drop.y);
      ctx.lineTo(drop.x - 80 - drop.len * slant, drop.y + drop.len);
    }
    ctx.stroke();
    ctx.restore();
  }

  private renderMountainLayer(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    scrollX: number,
    baseY: number,
    color: string,
  ): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, baseY + 120);
    for (let x = -120; x <= viewW + 240; x += 140) {
      const wx = x + scrollX;
      const ridge =
        Math.sin(wx * 0.0042) * 48 +
        Math.cos(wx * 0.0091) * 24 +
        Math.sin(wx * 0.0018) * 28;
      ctx.lineTo(x, baseY - ridge);
    }
    ctx.lineTo(viewW + 240, baseY + 120);
    ctx.closePath();
    ctx.fill();
  }

  private renderRoofLayer(
    ctx: CanvasRenderingContext2D,
    roofs: RooftopSilhouette[],
    scrollX: number,
    horizonY: number,
    color: string,
    scale: number,
  ): void {
    const { palette } = COMBAT_CONFIG;
    ctx.fillStyle = color;

    for (const r of roofs) {
      const sx = r.x - scrollX;
      if (sx + r.width < -140 || sx > COMBAT_CONFIG.world.width + 180) continue;

      const h = r.height * scale;
      const topY = horizonY - h;

      // Corpo da casa
      ctx.fillStyle = color;
      ctx.fillRect(sx, topY + 14, r.width, h + 60);

      // Telhado curvo estilo machiya
      ctx.beginPath();
      ctx.moveTo(sx - 12, topY + 18);
      ctx.quadraticCurveTo(sx + r.width * 0.5, topY - 4, sx + r.width + 12, topY + 18);
      ctx.lineTo(sx + r.width + 4, topY + 23);
      ctx.lineTo(sx - 4, topY + 23);
      ctx.closePath();
      ctx.fill();

      if (r.hasPagodaTier) {
        const tw = r.width * 0.52;
        const tx = sx + (r.width - tw) * 0.5;
        ctx.beginPath();
        ctx.moveTo(tx - 10, topY - 2);
        ctx.quadraticCurveTo(tx + tw * 0.5, topY - 24, tx + tw + 10, topY - 2);
        ctx.closePath();
        ctx.fill();
      }

      // Janela discreta iluminada em papel quente
      if (r.hasLitWindow) {
        ctx.fillStyle = 'rgba(232, 228, 217, 0.35)';
        ctx.fillRect(sx + r.width * 0.36, topY + 28, 12, 10);
      }
    }

    ctx.fillStyle = palette.inkDark;
  }

  private renderRiver(
    ctx: CanvasRenderingContext2D,
    viewW: number,
    viewH: number,
    cameraX: number,
    moonX: number,
  ): void {
    const { palette } = COMBAT_CONFIG;
    const riverTop = BRIDGE_BASE_FLOOR_Y + 26;

    // Água escura sob a ponte
    ctx.fillStyle = '#2C2C2A';
    ctx.fillRect(0, riverTop, viewW, viewH - riverTop);

    // Reflexo simples da lua na água (faixas horizontais oscilando suavemente)
    const phase = this.timeMs * 0.0025;
    ctx.fillStyle = 'rgba(232, 228, 217, 0.28)';
    for (let i = 0; i < 8; i += 1) {
      const y = riverTop + 10 + i * 11;
      const wobble = Math.sin(phase + i * 1.1) * (5 + i * 1.2);
      const w = Math.max(14, 52 - i * 4);
      ctx.fillRect(moonX - w * 0.5 + wobble, y, w, 2.2);
    }

    // Reflexos sutis das lanternas na água
    ctx.fillStyle = 'rgba(232, 228, 217, 0.18)';
    for (const lx of this.lanternXs) {
      const sx = lx - cameraX;
      if (sx < -60 || sx > viewW + 60) continue;
      for (let i = 0; i < 4; i += 1) {
        const y = riverTop + 14 + i * 14;
        const wobble = Math.sin(phase * 1.3 + lx * 0.02 + i) * 6;
        ctx.fillRect(sx - 12 + wobble, y, 24 - i * 3, 2);
      }
    }

    // Ondulações sutis em tinta clara
    ctx.strokeStyle = palette.inkLight;
    ctx.globalAlpha = 0.16;
    ctx.lineWidth = 1;
    for (let i = 0; i < 6; i += 1) {
      const y = riverTop + 20 + i * 16;
      const offset = ((cameraX * 0.4 + this.timeMs * 0.02 * (i % 2 === 0 ? 1 : -1)) % 140);
      ctx.beginPath();
      ctx.moveTo(-offset, y);
      ctx.lineTo(viewW, y);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  private renderBridgeStructure(ctx: CanvasRenderingContext2D, camera: Camera2D): void {
    const { palette } = COMBAT_CONFIG;
    const visibleW = camera.viewWidth / Math.max(0.25, camera.zoom);
    const startX = Math.max(0, Math.floor((camera.x - 160) / 40) * 40);
    const endX = Math.min(BRIDGE_WORLD_WIDTH, Math.ceil((camera.x + visibleW + 160) / 40) * 40);

    // 1. Pilares de madeira mergulhando no rio
    ctx.fillStyle = palette.inkDark;
    for (let x = 80; x <= BRIDGE_WORLD_WIDTH - 80; x += 200) {
      if (x < startX - 80 || x > endX + 80) continue;
      const y = getBridgeSurfaceY(x);
      ctx.fillRect(x - 9, y + 18, 18, 170);
      ctx.fillStyle = palette.inkMid;
      ctx.fillRect(x - 14, y + 14, 28, 8);
      ctx.fillStyle = palette.inkDark;
    }

    // 2. Guarda-corpo de fundo (corrimão superior + travessa + balaustres em arco)
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 40) {
      const y = getBridgeSurfaceY(x) - 52;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.strokeStyle = palette.inkMid;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 40) {
      const y = getBridgeSurfaceY(x) - 24;
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Postes verticais (giboshi) ao longo da ponte
    for (let x = 40; x <= BRIDGE_WORLD_WIDTH - 40; x += 120) {
      if (x < startX - 40 || x > endX + 40) continue;
      const y = getBridgeSurfaceY(x);
      ctx.fillStyle = palette.inkDark;
      ctx.fillRect(x - 5, y - 62, 10, 64);
      // Topo tradicional arredondado do poste
      ctx.beginPath();
      ctx.arc(x, y - 64, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Lanternas (chochin) com balanço suave no vento
    const sway = Math.sin(this.timeMs * 0.0032) * 3.5 * this.windStrength;
    for (const lx of this.lanternXs) {
      if (lx < startX - 80 || lx > endX + 80) continue;
      const baseY = getBridgeSurfaceY(lx);
      const postTopY = baseY - 126;

      // Poste alto de lanterna
      ctx.fillStyle = palette.inkDark;
      ctx.fillRect(lx - 3.5, postTopY, 7, 128);
      ctx.fillRect(lx - 3, postTopY, 24, 5);

      const lanternX = lx + 19 + sway;
      const lanternY = postTopY + 20;

      // Halo suave em papel claro
      ctx.fillStyle = 'rgba(232, 228, 217, 0.24)';
      ctx.beginPath();
      ctx.arc(lanternX, lanternY, 34, 0, Math.PI * 2);
      ctx.fill();

      // Corda e corpo da lanterna
      ctx.strokeStyle = palette.inkDark;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx + 19, postTopY + 5);
      ctx.lineTo(lanternX, lanternY - 11);
      ctx.stroke();

      ctx.fillStyle = palette.paper;
      ctx.beginPath();
      ctx.ellipse(lanternX, lanternY, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = palette.inkDark;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Faixa vermelha sutil da milícia de Kyoto na lanterna
      ctx.fillStyle = palette.danger;
      ctx.fillRect(lanternX - 7, lanternY - 2, 14, 3.5);
    }

    // 4. Deck / tábuas da ponte em arco
    ctx.fillStyle = palette.inkLight;
    ctx.beginPath();
    ctx.moveTo(startX, getBridgeSurfaceY(startX));
    for (let x = startX; x <= endX; x += 40) {
      ctx.lineTo(x, getBridgeSurfaceY(x));
    }
    ctx.lineTo(endX, getBridgeSurfaceY(endX) + 26);
    for (let x = endX; x >= startX; x -= 40) {
      ctx.lineTo(x, getBridgeSurfaceY(x) + 26);
    }
    ctx.closePath();
    ctx.fill();

    // Viga inferior escura
    ctx.fillStyle = palette.inkDark;
    ctx.beginPath();
    ctx.moveTo(startX, getBridgeSurfaceY(startX) + 18);
    for (let x = startX; x <= endX; x += 40) {
      ctx.lineTo(x, getBridgeSurfaceY(x) + 18);
    }
    ctx.lineTo(endX, getBridgeSurfaceY(endX) + 32);
    for (let x = endX; x >= startX; x -= 40) {
      ctx.lineTo(x, getBridgeSurfaceY(x) + 32);
    }
    ctx.closePath();
    ctx.fill();

    // Juntas das tábuas de madeira
    ctx.strokeStyle = palette.inkMid;
    ctx.lineWidth = 1.2;
    for (let x = Math.max(0, Math.floor(startX / 36) * 36); x <= endX; x += 36) {
      const y = getBridgeSurfaceY(x);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 18);
      ctx.stroke();
    }

    // Linha principal de tinta nanquim no piso da ponte
    ctx.strokeStyle = palette.inkDark;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let x = startX; x <= endX; x += 40) {
      const y = getBridgeSurfaceY(x);
      if (x === startX) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}
