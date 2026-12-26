/**
 * @file generate_loading_textures.mjs
 * @description
 * ローディング画面用の暗灰単色背景と、村人・ゾンビの白シルエット（各左足前・右足前 = 計4枚）
 * PNG テクスチャを `RP/textures/VCUI/loading/` 配下へ生成する。
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, "..", "RP", "textures", "VCUI", "loading");

fs.mkdirSync(OUT_DIR, { recursive: true });

// ============================================================================
// 最小 PNG エンコーダ (RGBA 8-bit)
// ============================================================================

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    signature,
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

class Canvas {
  constructor(width, height) {
    this.width = width;
    this.height = height;
    this.data = Buffer.alloc(width * height * 4);
  }

  setPixel(x, y, rgba) {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) {
      return;
    }
    const [r, g, b, a = 255] = rgba;
    const idx = (iy * this.width + ix) * 4;
    this.data[idx] = r;
    this.data[idx + 1] = g;
    this.data[idx + 2] = b;
    this.data[idx + 3] = a;
  }

  fillRect(x, y, w, h, rgba) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.setPixel(x + dx, y + dy, rgba);
      }
    }
  }

  /** 太めの斜め線分（足・腕のシルエット描画用） */
  drawThickLimb(x0, y0, x1, y1, halfW, rgba) {
    const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = x0 + (x1 - x0) * t;
      const py = y0 + (y1 - y0) * t;
      for (let dy = -halfW; dy <= halfW; dy++) {
        for (let dx = -halfW; dx <= halfW; dx++) {
          this.setPixel(Math.round(px + dx), Math.round(py + dy), rgba);
        }
      }
    }
  }

  save(fileName) {
    fs.writeFileSync(path.join(OUT_DIR, fileName), encodePng(this.width, this.height, this.data));
  }
}

function hex(str, a = 255) {
  const clean = str.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
    a,
  ];
}

// ============================================================================
// 1. 暗灰〜黒の単色背景 (8 x 8)
// ============================================================================

function generateDarkBg() {
  const c = new Canvas(8, 8);
  c.fillRect(0, 0, 8, 8, hex("#16181d"));
  c.save("bg_dark.png");
}

// ============================================================================
// 2. 村人シルエット (24 x 32, 左向き: 左足前 / 右足前)
//    特徴: 縦長の頭・突き出た大きな鼻・胸前で組んだ腕
// ============================================================================

function generateVillager(fileName, leftLegForward) {
  const c = new Canvas(24, 32);
  const FRONT = hex("#ffffff");
  const BACK = hex("#c2c7d1"); // 奥側の手足を少し淡くして左右の歩幅を視認しやすくする

  // --- 奥側の足（右足）を先に描画 ---
  if (leftLegForward) {
    // 左足が前 -> 奥の右足は後方（右）へ
    c.drawThickLimb(13, 22, 18, 30, 1, BACK);
  } else {
    // 右足が前 -> 奥の右足は前方（左）へ
    c.drawThickLimb(11, 22, 6, 30, 1, BACK);
  }

  // --- 胴体（ローブ） ---
  c.fillRect(9, 12, 7, 11, FRONT);
  // 少し前傾した逃げ感のためローブ裾をわずかに後ろへ広げる
  c.fillRect(15, 18, 2, 5, FRONT);

  // --- 手前側の足（左足） ---
  if (leftLegForward) {
    // 左足が前 -> 手前の左足は前方（左）へ
    c.drawThickLimb(11, 22, 6, 30, 1, FRONT);
  } else {
    // 右足が前 -> 手前の左足は後方（右）へ
    c.drawThickLimb(13, 22, 18, 30, 1, FRONT);
  }

  // --- 胸の前で組んだ腕（マイクラ村人特有の斜め前に出た袖） ---
  c.drawThickLimb(11, 14, 7, 17, 1, FRONT);
  c.fillRect(6, 16, 4, 3, FRONT);

  // --- 縦長の頭（幅 8 x 高さ 11） ---
  c.fillRect(8, 1, 8, 11, FRONT);

  // --- 村人の大きな鼻（左へ突き出し、下に垂れる） ---
  c.fillRect(5, 6, 3, 5, FRONT);
  c.fillRect(6, 11, 2, 1, FRONT);

  c.save(fileName);
}

// ============================================================================
// 3. ゾンビシルエット (24 x 32, 左向き: 左足前 / 右足前)
//    特徴: 正方形の頭・両腕を水平に前（左）へ真っすぐ上げたポーズ
// ============================================================================

function generateZombie(fileName, leftLegForward) {
  const c = new Canvas(24, 32);
  const FRONT = hex("#ffffff");
  const BACK = hex("#c2c7d1");

  // --- 奥側の腕（水平・わずかに上奥にずらして両腕感） ---
  c.fillRect(1, 11, 11, 3, BACK);

  // --- 奥側の足（右足） ---
  if (leftLegForward) {
    // 左足が前 -> 奥の右足は後方（右）へ
    c.drawThickLimb(14, 22, 19, 30, 1, BACK);
  } else {
    // 右足が前 -> 奥の右足は前方（左）へ
    c.drawThickLimb(12, 22, 7, 30, 1, BACK);
  }

  // --- 胴体 ---
  c.fillRect(10, 12, 7, 11, FRONT);

  // --- 手前側の足（左足） ---
  if (leftLegForward) {
    // 左足が前 -> 手前の左足は前方（左）へ
    c.drawThickLimb(12, 22, 7, 30, 1, FRONT);
  } else {
    // 右足が前 -> 手前の左足は後方（右）へ
    c.drawThickLimb(14, 22, 19, 30, 1, FRONT);
  }

  // --- 手前側の腕（水平に左へ真っすぐ伸ばす） ---
  c.fillRect(2, 13, 12, 3, FRONT);

  // --- 正方形の頭（幅 9 x 高さ 9） ---
  c.fillRect(9, 3, 9, 9, FRONT);

  c.save(fileName);
}

generateDarkBg();
generateVillager("villager_l.png", true);
generateVillager("villager_r.png", false);
generateZombie("zombie_l.png", true);
generateZombie("zombie_r.png", false);

console.log(`Generated Loading Screen textures in: ${OUT_DIR}`);
