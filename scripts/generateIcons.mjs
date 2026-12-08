// Gera os ícones PWA (192, 512, 192/512 maskable e Apple 180 px) em PNG puro
// a partir da silhueta da cabeça e do coque do Ren pintado sobre o papel (#E8E4D9).
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

const PAPER = [0xe8, 0xe4, 0xd9];
const INK = [0x17, 0x17, 0x17];
const DANGER = [0xa5, 0x2b, 0x2b];

// Testa se um ponto (u, v) no espaço normalizado [0..1] pertence à silhueta da cabeça + coque de Ren.
function sampleRenIconPixel(u, v, maskable) {
  // Em maskable, aplicamos margem de segurança extra (~20% de cada lado)
  const pad = maskable ? 0.14 : 0.05;
  const x = (u - pad) / (1 - pad * 2);
  const y = (v - pad) / (1 - pad * 2);

  // Moldura sutil (apenas na versão não-maskable)
  if (!maskable && (u < 0.035 || u > 0.965 || v < 0.035 || v > 0.965)) {
    return INK;
  }

  // Coque samurai (chonmage) inclinado no topo esquerdo
  const bunDx = (x - 0.44) / 0.11;
  const bunDy = (y - 0.21) / 0.085;
  if (bunDx * bunDx + bunDy * bunDy <= 1) {
    return INK;
  }
  // Base do coque ligando ao crânio
  if (x >= 0.41 && x <= 0.54 && y >= 0.24 && y <= 0.34) {
    return INK;
  }

  // Crânio + cabelo preto (lado esquerdo e topo da cabeça olhando para a direita)
  const headDx = (x - 0.5) / 0.22;
  const headDy = (y - 0.46) / 0.21;
  const inHead = headDx * headDx + headDy * headDy <= 1;

  // Perfil do nariz / queixo voltado para a direita
  const inNose = x >= 0.68 && x <= 0.75 && y >= 0.43 && y <= 0.53 && y >= 0.43 + (x - 0.68) * 0.6;
  const inJaw = x >= 0.52 && x <= 0.71 && y >= 0.53 && y <= 0.65 && (x - 0.52) * 0.5 + (y - 0.53) <= 0.18;

  if (inHead || inNose || inJaw) {
    // Rosto de perfil em papel claro com contorno fino (frente/direita)
    const isFaceArea = x > 0.48 && y > 0.36 && y < 0.64;
    const isHairCap = y < 0.41 || x < 0.47 || (x < 0.54 && y < 0.54);
    if (isFaceArea && !isHairCap) {
      // Olho fino preto
      if (x >= 0.6 && x <= 0.68 && y >= 0.45 && y <= 0.475) {
        return INK;
      }
      // Contorno externo do rosto
      const distEdge = headDx * headDx + headDy * headDy;
      if (distEdge > 0.86 && !inNose && !inJaw) return INK;
      return PAPER;
    }
    return INK;
  }

  // Pescoço e ombros do kimono preto + gola branca em V + traço vermelho sumi-e na base
  if (y >= 0.64 && y <= 0.94) {
    const t = (y - 0.64) / 0.3;
    const halfW = 0.12 + t * 0.32;
    if (Math.abs(x - 0.5) <= halfW) {
      // Gola branca em V no peito
      const vDist = Math.abs(Math.abs(x - 0.53) - (0.81 - y) * 0.42);
      if (y >= 0.66 && y <= 0.81 && vDist < 0.022) {
        return PAPER;
      }
      // Faixa vermelha sumi-e na base
      if (y >= 0.86 && y <= 0.91) {
        return DANGER;
      }
      return INK;
    }
  }

  // Círculo sutil de lua/sol em tinta vermelha atrás da cabeça (apenas arco superior direito)
  const sunDx = x - 0.58;
  const sunDy = y - 0.44;
  const sunR = Math.hypot(sunDx, sunDy);
  if (sunR >= 0.33 && sunR <= 0.355 && x > 0.52 && y < 0.64) {
    return DANGER;
  }

  return PAPER;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderPng(size, maskable) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  for (let py = 0; py < size; py += 1) {
    const rowOff = py * (1 + size * 4);
    raw[rowOff] = 0; // filtro None
    for (let px = 0; px < size; px += 1) {
      // Supersampling 2x2 para bordas suaves
      let r = 0;
      let g = 0;
      let b = 0;
      for (const oy of [0.25, 0.75]) {
        for (const ox of [0.25, 0.75]) {
          const [cr, cg, cb] = sampleRenIconPixel((px + ox) / size, (py + oy) / size, maskable);
          r += cr;
          g += cg;
          b += cb;
        }
      }
      const pOff = rowOff + 1 + px * 4;
      raw[pOff] = Math.round(r / 4);
      raw[pOff + 1] = Math.round(g / 4);
      raw[pOff + 2] = Math.round(b / 4);
      raw[pOff + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 bits por canal
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 9 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const targets = [
  { file: 'public/icons/icon-192.png', size: 192, maskable: false },
  { file: 'public/icons/icon-512.png', size: 512, maskable: false },
  { file: 'public/icons/icon-192-maskable.png', size: 192, maskable: true },
  { file: 'public/icons/icon-512-maskable.png', size: 512, maskable: true },
  { file: 'public/icons/apple-touch-icon-180.png', size: 180, maskable: false },
];

for (const t of targets) {
  const full = resolve(process.cwd(), t.file);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, renderPng(t.size, t.maskable));
  console.log(`Gerado ${t.file} (${t.size}x${t.size}${t.maskable ? ' maskable' : ''})`);
}
