import { COMBAT_CONFIG } from '../combat/config';

interface TrailSample {
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
  lifeMs: number;
  maxLifeMs: number;
  danger: boolean;
}

interface InkSplatter {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  lifeMs: number;
  maxLifeMs: number;
  danger: boolean;
}

interface ParryRing {
  x: number;
  y: number;
  lifeMs: number;
  maxLifeMs: number;
  danger: boolean;
}

// Efeitos visuais sumi-e: rastro de espada em pincelada, manchas de tinta no impacto e anel de aparo.
export class InkEffectsSystem {
  private readonly renTrail: TrailSample[] = [];
  private readonly guardTrail: TrailSample[] = [];
  private readonly sasakiTrail: TrailSample[] = [];
  private readonly splatters: InkSplatter[] = [];
  private readonly rings: ParryRing[] = [];
  private seed = 42;

  clear(): void {
    this.renTrail.length = 0;
    this.guardTrail.length = 0;
    this.sasakiTrail.length = 0;
    this.splatters.length = 0;
    this.rings.length = 0;
  }

  addSwordTrail(
    owner: 'ren' | 'guard' | 'sasaki',
    baseX: number,
    baseY: number,
    tipX: number,
    tipY: number,
    danger: boolean,
  ): void {
    const list =
      owner === 'ren' ? this.renTrail : owner === 'sasaki' ? this.sasakiTrail : this.guardTrail;
    list.push({
      baseX,
      baseY,
      tipX,
      tipY,
      lifeMs: 140,
      maxLifeMs: 140,
      danger,
    });
    if (list.length > 14) {
      list.shift();
    }
  }

  spawnInkBurst(x: number, y: number, count: number, danger: boolean): void {
    for (let i = 0; i < count; i += 1) {
      if (this.splatters.length >= 90) {
        this.splatters.shift();
      }
      const angle = this.nextRand() * Math.PI * 2;
      const speed = 70 + this.nextRand() * 210;
      const life = 260 + this.nextRand() * 260;
      this.splatters.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        radius: 2 + this.nextRand() * 5.5,
        lifeMs: life,
        maxLifeMs: life,
        danger: danger && i % 2 === 0,
      });
    }
  }

  spawnImpactRing(x: number, y: number, danger: boolean): void {
    this.rings.push({
      x,
      y,
      lifeMs: 240,
      maxLifeMs: 240,
      danger,
    });
  }

  update(dtMs: number): void {
    const dtSec = dtMs / 1000;
    this.decayTrail(this.renTrail, dtMs);
    this.decayTrail(this.guardTrail, dtMs);
    this.decayTrail(this.sasakiTrail, dtMs);

    for (let i = this.splatters.length - 1; i >= 0; i -= 1) {
      const s = this.splatters[i];
      if (!s) continue;
      s.lifeMs -= dtMs;
      if (s.lifeMs <= 0) {
        this.splatters.splice(i, 1);
        continue;
      }
      s.x += s.vx * dtSec;
      s.y += s.vy * dtSec;
      s.vy += 420 * dtSec; // gravidade leve nas gotas de tinta
      s.vx *= 0.94;
    }

    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      if (!r) continue;
      r.lifeMs -= dtMs;
      if (r.lifeMs <= 0) {
        this.rings.splice(i, 1);
      }
    }
  }

  render(ctx: CanvasRenderingContext2D): void {
    this.renderTrail(ctx, this.renTrail);
    this.renderTrail(ctx, this.guardTrail);
    this.renderTrail(ctx, this.sasakiTrail);
    this.renderSplatters(ctx);
    this.renderRings(ctx);
  }

  private decayTrail(list: TrailSample[], dtMs: number): void {
    for (let i = list.length - 1; i >= 0; i -= 1) {
      const item = list[i];
      if (!item) continue;
      item.lifeMs -= dtMs;
      if (item.lifeMs <= 0) {
        list.splice(i, 1);
      }
    }
  }

  private renderTrail(ctx: CanvasRenderingContext2D, list: TrailSample[]): void {
    if (list.length < 2) return;
    const { palette } = COMBAT_CONFIG;

    ctx.save();
    for (let i = 1; i < list.length; i += 1) {
      const prev = list[i - 1];
      const curr = list[i];
      if (!prev || !curr) continue;
      const alpha = Math.max(0, curr.lifeMs / curr.maxLifeMs);

      ctx.fillStyle = curr.danger ? palette.danger : palette.inkDark;
      ctx.globalAlpha = alpha * (curr.danger ? 0.55 : 0.42);
      ctx.beginPath();
      ctx.moveTo(prev.baseX, prev.baseY);
      ctx.lineTo(prev.tipX, prev.tipY);
      ctx.lineTo(curr.tipX, curr.tipY);
      ctx.lineTo(curr.baseX, curr.baseY);
      ctx.closePath();
      ctx.fill();

      // Pincelada fina na ponta externa
      ctx.strokeStyle = curr.danger ? palette.danger : palette.inkDark;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 2.5 + alpha * 3;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(prev.tipX, prev.tipY);
      ctx.lineTo(curr.tipX, curr.tipY);
      ctx.stroke();
    }
    ctx.restore();
  }

  private renderSplatters(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    for (const s of this.splatters) {
      const alpha = Math.max(0, s.lifeMs / s.maxLifeMs);
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = s.danger ? palette.danger : palette.inkDark;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.radius * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderRings(ctx: CanvasRenderingContext2D): void {
    const { palette } = COMBAT_CONFIG;
    ctx.save();
    for (const r of this.rings) {
      const t = 1 - r.lifeMs / r.maxLifeMs;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.strokeStyle = r.danger ? palette.danger : palette.inkDark;
      ctx.lineWidth = 3.5 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 10 + t * 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  private nextRand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 0xffffffff;
  }
}
