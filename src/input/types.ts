// Formato único de comandos consumido pela lógica de combate (independente de teclado ou toque).
export interface CombatInputFrame {
  // Eixo horizontal normalizado entre -1 (esquerda) e +1 (direita).
  readonly moveX: number;
  // Disparo único (com buffer de 100 ms) para ataque leve.
  readonly lightAttackPressed: boolean;
  // Disparo único (com buffer de 100 ms) para ataque pesado (segurar Corte/J 300 ms).
  readonly heavyAttackPressed: boolean;
  // Disparo único (com buffer de 100 ms) no instante em que Guarda/K foi pressionado (tenta aparo).
  readonly guardPressed: boolean;
  // Verdadeiro enquanto Guarda/K estiver mantido pressionado (defesa contínua).
  readonly guardHeld: boolean;
  // Disparo único (com buffer de 100 ms) para esquiva (Esquiva/L).
  readonly dodgePressed: boolean;
  // Progresso visual (0 a 1) do carregamento do golpe pesado enquanto Corte/J está segurado.
  readonly attackHoldProgress: number;
}

export interface RawInputState {
  moveX: number;
  attackHeld: boolean;
  guardHeld: boolean;
  dodgeHeld: boolean;
}

export type BufferedAction = 'lightAttack' | 'heavyAttack' | 'guard' | 'dodge';
