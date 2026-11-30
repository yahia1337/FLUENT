import fs from 'fs';
import path from 'path';
import zlib from 'zlib';

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let j = 0; j < 8; j++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type);
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const combined = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function generateFluentraIcon(size, isMaskable = false) {
  const rowSize = size * 4 + 1;
  const rawData = Buffer.alloc(rowSize * size);

  // Colors
  const darkBlue = [16, 29, 53];
  const brightBlue = [29, 78, 216];
  const teal = [20, 184, 166];
  const white = [255, 255, 255];

  // Letter F bounding box relative to size
  const scale = isMaskable ? 0.65 : 0.8;
  const cx = size / 2;
  const cy = size / 2;
  const half = (size * scale) / 2;
  const fx1 = Math.round(cx - half * 0.7);
  const fx2 = Math.round(cx + half * 0.7);
  const fy1 = Math.round(cy - half * 0.85);
  const fy2 = Math.round(cy + half * 0.85);
  const stemWidth = Math.round((fx2 - fx1) * 0.32);
  const barHeight = Math.round((fy2 - fy1) * 0.17);
  const midY = Math.round(fy1 + (fy2 - fy1) * 0.42);

  for (let y = 0; y < size; y++) {
    const rowOffset = y * rowSize;
    rawData[rowOffset] = 0; // Filter: None
    const t = (y + y) / (size * 2);

    for (let x = 0; x < size; x++) {
      const pxOffset = rowOffset + 1 + x * 4;
      const diag = (x + y) / (size * 2);

      // Background gradient
      let r = Math.round(darkBlue[0] * (1 - diag) + brightBlue[0] * diag * 0.7 + teal[0] * diag * 0.3);
      let g = Math.round(darkBlue[1] * (1 - diag) + brightBlue[1] * diag * 0.7 + teal[1] * diag * 0.3);
      let b = Math.round(darkBlue[2] * (1 - diag) + brightBlue[2] * diag * 0.7 + teal[2] * diag * 0.3);

      // Render letter "F"
      const inStem = x >= fx1 && x < fx1 + stemWidth && y >= fy1 && y < fy2;
      const inTopBar = x >= fx1 && x < fx2 && y >= fy1 && y < fy1 + barHeight;
      const inMidBar = x >= fx1 && x < fx1 + Math.round((fx2 - fx1) * 0.8) && y >= midY && y < midY + barHeight;

      if (inStem || inTopBar || inMidBar) {
        r = white[0];
        g = white[1];
        b = white[2];
      }

      rawData[pxOffset] = r;
      rawData[pxOffset + 1] = g;
      rawData[pxOffset + 2] = b;
      rawData[pxOffset + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(rawData, { level: 9 });
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const publicDir = path.resolve('public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), generateFluentraIcon(180, false));
fs.writeFileSync(path.join(publicDir, 'pwa-192x192.png'), generateFluentraIcon(192, false));
fs.writeFileSync(path.join(publicDir, 'pwa-512x512.png'), generateFluentraIcon(512, false));
fs.writeFileSync(path.join(publicDir, 'pwa-maskable-512x512.png'), generateFluentraIcon(512, true));

console.log('Successfully generated PWA icons in /public:');
console.log(' - apple-touch-icon.png (180x180)');
console.log(' - pwa-192x192.png (192x192)');
console.log(' - pwa-512x512.png (512x512)');
console.log(' - pwa-maskable-512x512.png (512x512 maskable)');
