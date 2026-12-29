import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(__dirname, '../extension/public/icons');
mkdirSync(iconsDir, { recursive: true });

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc ^= buffer[i];
    for (let j = 0; j < 8; j++) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter none
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function signedDistToRoundedRect(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - (hw - r);
  const dy = Math.abs(py - cy) - (hh - r);
  const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
  const inside = Math.min(Math.max(dx, dy), 0);
  return outside + inside - r;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const vx = x2 - x1;
  const vy = y2 - y1;
  const wx = px - x1;
  const wy = py - y1;
  const lenSq = vx * vx + vy * vy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, (wx * vx + wy * vy) / lenSq));
  return Math.hypot(px - (x1 + t * vx), py - (y1 + t * vy));
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const half = size / 2;
  const pad = size * 0.04;
  const radius = size * 0.22;
  const stroke = Math.max(1.2, size * 0.095);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / size;
      const py = (y + 0.5) / size;
      const idx = (y * size + x) * 4;

      const dRect = signedDistToRoundedRect(
        x + 0.5,
        y + 0.5,
        half,
        half,
        half - pad,
        half - pad,
        radius,
      );
      const bgAlpha = clamp01(0.5 - dRect);
      if (bgAlpha <= 0) continue;

      // Subtle deep-slate to midnight-indigo gradient
      const t = clamp01(px * 0.65 + py * 0.55);
      let r = 11 + (23 - 11) * t;
      let g = 18 + (32 - 18) * t;
      let b = 34 + (62 - 34) * t;

      // Subtle top-left cyan glow inside badge
      const glow = Math.max(0, 1 - Math.hypot(px - 0.25, py - 0.22) * 1.6);
      r += glow * 16;
      g += glow * 52;
      b += glow * 78;

      // Inner border highlight
      if (dRect > -Math.max(1, size * 0.03) && dRect < 0) {
        r = r * 0.7 + 96 * 0.3;
        g = g * 0.7 + 165 * 0.3;
        b = b * 0.7 + 250 * 0.3;
      }

      // Draw crisp "V" (left)
      const dV1 = distToSegment(px, py, 0.23, 0.31, 0.40, 0.69);
      const dV2 = distToSegment(px, py, 0.40, 0.69, 0.57, 0.31);
      const dV = Math.min(dV1, dV2) * size;
      const vAlpha = clamp01((stroke * 0.5 + 0.6 - dV) / 1.1);

      // Draw crisp "I" (right, cyan accent)
      const dI = distToSegment(px, py, 0.72, 0.31, 0.72, 0.69) * size;
      const iAlpha = clamp01((stroke * 0.5 + 0.6 - dI) / 1.1);

      // Composite V (off-white)
      r = r * (1 - vAlpha) + 241 * vAlpha;
      g = g * (1 - vAlpha) + 245 * vAlpha;
      b = b * (1 - vAlpha) + 249 * vAlpha;

      // Composite I (crisp sky/cyan accent)
      r = r * (1 - iAlpha) + 56 * iAlpha;
      g = g * (1 - iAlpha) + 189 * iAlpha;
      b = b * (1 - iAlpha) + 248 * iAlpha;

      rgba[idx] = Math.round(Math.min(255, r));
      rgba[idx + 1] = Math.round(Math.min(255, g));
      rgba[idx + 2] = Math.round(Math.min(255, b));
      rgba[idx + 3] = Math.round(bgAlpha * 255);
    }
  }
  return encodePng(size, size, rgba);
}

for (const size of [16, 32, 48, 128]) {
  const png = renderIcon(size);
  const outPath = resolve(iconsDir, `icon-${size}.png`);
  writeFileSync(outPath, png);
  console.log(`Generated ${outPath} (${png.length} bytes)`);
}
