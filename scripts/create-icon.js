// Generates a 256x256 printer icon as a PNG file
// Run: node scripts/create-icon.js
// Requires no dependencies — writes raw PNG bytes

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const SIZE = 256;
const pixels = Buffer.alloc(SIZE * SIZE * 4, 0); // RGBA

function setPixel(x, y, r, g, b, a = 255) {
  if (x < 0 || x >= SIZE || y < 0 || y >= SIZE) return;
  const i = (y * SIZE + x) * 4;
  pixels[i] = r;
  pixels[i + 1] = g;
  pixels[i + 2] = b;
  pixels[i + 3] = a;
}

function fillRect(x1, y1, x2, y2, r, g, b, a = 255) {
  for (let y = y1; y <= y2; y++)
    for (let x = x1; x <= x2; x++)
      setPixel(x, y, r, g, b, a);
}

function fillRoundedRect(x1, y1, x2, y2, r, g, b, radius, a = 255) {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      // Check corners
      let draw = true;
      if (x < x1 + radius && y < y1 + radius) {
        draw = ((x - (x1 + radius)) ** 2 + (y - (y1 + radius)) ** 2) <= radius ** 2;
      } else if (x > x2 - radius && y < y1 + radius) {
        draw = ((x - (x2 - radius)) ** 2 + (y - (y1 + radius)) ** 2) <= radius ** 2;
      } else if (x < x1 + radius && y > y2 - radius) {
        draw = ((x - (x1 + radius)) ** 2 + (y - (y2 - radius)) ** 2) <= radius ** 2;
      } else if (x > x2 - radius && y > y2 - radius) {
        draw = ((x - (x2 - radius)) ** 2 + (y - (y2 - radius)) ** 2) <= radius ** 2;
      }
      if (draw) setPixel(x, y, r, g, b, a);
    }
  }
}

// Background circle (soft blue-gray)
for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    const dx = x - 128, dy = y - 128;
    if (dx * dx + dy * dy <= 120 * 120) {
      setPixel(x, y, 59, 130, 246); // blue background
    }
  }
}

// Printer body (white, rounded)
fillRoundedRect(48, 88, 208, 168, 255, 255, 255, 12);

// Paper input tray (top, lighter white)
fillRoundedRect(72, 48, 184, 92, 235, 240, 245, 8);

// Paper output (bottom, white sheet sticking out)
fillRoundedRect(72, 158, 184, 210, 255, 255, 255, 6);

// Paper lines on output
fillRect(84, 172, 172, 174, 190, 200, 215);
fillRect(84, 182, 172, 184, 190, 200, 215);
fillRect(84, 192, 152, 194, 190, 200, 215);

// Printer detail line (dark slot)
fillRect(56, 118, 200, 124, 45, 55, 72);

// Status light (green dot)
for (let y = 136; y <= 148; y++) {
  for (let x = 180; x <= 192; x++) {
    const dx = x - 186, dy = y - 142;
    if (dx * dx + dy * dy <= 6 * 6) {
      setPixel(x, y, 76, 190, 80);
    }
  }
}

// Build PNG
function buildPng(width, height, rgbaBuffer) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  function chunk(type, data) {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const typeB = Buffer.from(type, 'ascii');
    const crc = crc32(Buffer.concat([typeB, data]));
    const crcB = Buffer.alloc(4);
    crcB.writeUInt32BE(crc >>> 0);
    return Buffer.concat([len, typeB, data, crcB]);
  }

  // IHDR
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  // IDAT — filter type 0 (none) for each row
  const raw = Buffer.alloc(height * (1 + width * 4));
  for (let y = 0; y < height; y++) {
    raw[y * (1 + width * 4)] = 0; // filter byte
    rgbaBuffer.copy(raw, y * (1 + width * 4) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const compressed = zlib.deflateSync(raw);

  // IEND
  const iend = Buffer.alloc(0);

  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', iend),
  ]);
}

// CRC32
function crc32(buf) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Uint32Array(256);
    for (let i = 0; i < 256; i++) {
      let c = i;
      for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      table[i] = c;
    }
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = table[(crc ^ buf[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

const png = buildPng(SIZE, SIZE, pixels);

const outPath = path.join(__dirname, '..', 'assets', 'icon.png');
fs.writeFileSync(outPath, png);
console.log(`Created ${outPath} (${png.length} bytes, ${SIZE}x${SIZE})`);
