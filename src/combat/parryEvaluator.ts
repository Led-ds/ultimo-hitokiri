export type ParryTimingGrade = 'perfeito' | 'cedo' | 'tarde';

export interface ParryTimingFeedback {
  readonly grade: ParryTimingGrade;
  readonly deltaMs: number;
  readonly label: string;
}

// Avalia uma tentativa de aparo em relação ao instante do impacto (deltaMs = toque - impacto).
// Um toque entre [-parryWindowMs, +20 ms] mantém a janela de aparo ativa no momento do golpe -> "perfeito".
export function evaluateParryTiming(deltaMs: number, parryWindowMs: number): ParryTimingFeedback {
  const rounded = Math.round(deltaMs);
  const lateGraceMs = 20;

  let grade: ParryTimingGrade;
  if (deltaMs < -parryWindowMs) {
    grade = 'cedo';
  } else if (deltaMs > lateGraceMs) {
    grade = 'tarde';
  } else {
    grade = 'perfeito';
  }

  const sign = rounded > 0 ? '+' : '';
  return {
    grade,
    deltaMs: rounded,
    label: `${grade.toUpperCase()} (${sign}${rounded} ms)`,
  };
}
