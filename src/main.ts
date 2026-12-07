import './style.css';
import { COMBAT_CONFIG } from './combat/config';

// Ponto de entrada inicial do laboratório de combate (M0).
const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement | null;

if (canvas) {
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = COMBAT_CONFIG.palette.paper;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.fillStyle = COMBAT_CONFIG.palette.inkDark;
    ctx.font = '700 28px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(
      'O Último Hitokiri — Laboratório de Combate (M0)',
      canvas.width / 2,
      canvas.height / 2,
    );
  }
}
