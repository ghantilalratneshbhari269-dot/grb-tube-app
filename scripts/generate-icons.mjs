// One-shot generator for public/icon-192.png and public/icon-512.png.
// Emits minimal valid PNGs (zlib stored blocks) with a hand-built raster:
// black background, gold ring, cyan "play" triangle, gold "G" bar.
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}

function png(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // no filter
    rgba.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Anti-aliased filled circle on a coverage basis.
function drawDisc(cx, cy, r, color, setPixel) {
  const min = Math.floor(cx - r - 1);
  const max = Math.ceil(cx + r + 1);
  for (let y = min; y <= max; y++) {
    for (let x = min; x <= max; x++) {
      const dx = x + 0.5 - cx;
      const dy = y + 0.5 - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const coverage = Math.min(1, Math.max(0, r - dist + 0.5));
      if (coverage > 0) setPixel(x, y, color, coverage);
    }
  }
}

// Axis-aligned rounded rectangle (covers ring-bar shapes adequately).
function drawRect(x0, y0, x1, y1, color, setPixel) {
  for (let y = Math.floor(y0); y < Math.ceil(y1); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x1); x++) {
      if (x >= x0 && x < x1 && y >= y0 && y < y1) setPixel(x, y, color, 1);
    }
  }
}

function blend(current, color, coverage) {
  const a = color[3] / 255 * coverage;
  return [
    Math.round(current[0] * (1 - a) + color[0] * a),
    Math.round(current[1] * (1 - a) + color[1] * a),
    Math.round(current[2] * (1 - a) + color[2] * a),
    255,
  ];
}

const BLACK = [0, 0, 0, 255];
const GOLD = [255, 184, 0, 255];
const CYAN = [0, 210, 255, 255];

function renderIcon(size) {
  const data = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    data[i * 4] = BLACK[0];
    data[i * 4 + 1] = BLACK[1];
    data[i * 4 + 2] = BLACK[2];
    data[i * 4 + 3] = 255;
  }
  const setPixel = (x, y, color, coverage) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    const idx = (y * size + x) * 4;
    const current = [data[idx], data[idx + 1], data[idx + 2], data[idx + 3]];
    const mixed = blend(current, color, coverage);
    data[idx] = mixed[0];
    data[idx + 1] = mixed[1];
    data[idx + 2] = mixed[2];
    data[idx + 3] = mixed[3];
  };

  const cx = size / 2;
  const cy = size / 2;

  // Gold ring: outer disc minus inner disc.
  const outerR = size * 0.36;
  const innerR = size * 0.30;
  const covered = new Set();
  drawDisc(cx, cy, outerR, GOLD, (x, y, color, cov) => {
    covered.add(`${x},${y}`);
    setPixel(x, y, color, cov);
  });
  drawDisc(cx, cy, innerR, BLACK, (x, y) => {
    if (covered.has(`${x},${y}`)) setPixel(x, y, BLACK, 1);
  });

  // Cyan play triangle inside the ring (drawn as stacked horizontal bars).
  const triH = size * 0.30;
  const triW = size * 0.24;
  const triTop = cy - triH / 2;
  for (let row = 0; row < Math.ceil(triH); row++) {
    const t = row / triH;
    const width = triW * (1 - Math.abs(t * 2 - 1)); // widest mid, points top/bottom
    const halfW = Math.max(0, width / 2);
    drawRect(cx - halfW, triTop + row, cx + halfW, triTop + row + 1, CYAN, setPixel);
  }

  // Gold "G" bar: horizontal stroke across the lower half of the ring.
  drawRect(cx - innerR * 0.55, cy + innerR * 0.18, cx + innerR * 0.95, cy + innerR * 0.42, GOLD, setPixel);

  return png(size, size, data);
}

mkdirSync('public', { recursive: true });
writeFileSync('public/icon-192.png', renderIcon(192));
writeFileSync('public/icon-512.png', renderIcon(512));
console.log('icons written');
