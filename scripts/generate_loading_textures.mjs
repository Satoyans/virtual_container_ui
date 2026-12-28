/**
 * @file generate_loading_textures.mjs
 * @description
 * ローディング画面用の暗灰単色背景と、Blockbench 実モデル準拠の
 * 村人・ゾンビ単色白シルエット（各「直立」「開脚」の計 4 枚）PNG を
 * `RP/textures/VCUI/loading/` 配下へ生成する。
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

  /**
   * 関節ピボット (pivotX, pivotY) を基準に、幅 w・長さ h のブロック脚を
   * 角度 angleDeg（正 = 前方/左へ振り出し、負 = 後方/右へ蹴り出し）回転させて塗る。
   */
  fillRotatedLeg(pivotX, pivotY, w, h, angleDeg, rgba) {
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const halfW = w / 2;

    for (let py = 0; py < this.height; py++) {
      for (let px = 0; px < this.width; px++) {
        const dx = px + 0.5 - pivotX;
        const dy = py + 0.5 - pivotY;
        // 逆回転でローカル座標へ戻す（+angleDeg で +y が -x 方向（左）へ傾く）
        const localX = dx * cos + dy * sin;
        const localY = -dx * sin + dy * cos;
        if (localX >= -halfW && localX <= halfW && localY >= 0 && localY <= h) {
          this.setPixel(px, py, rgba);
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

const WHITE = hex("#ffffff");

// ============================================================================
// 1. 暗灰〜黒の単色背景 (8 x 8)
// ============================================================================

function generateDarkBg() {
  const c = new Canvas(8, 8);
  c.fillRect(0, 0, 8, 8, hex("#16181d"));
  c.save("bg_dark.png");
}

// ============================================================================
// 2. 村人シルエット (24 x 32, 左向き, 単色白)
//    Blockbench 真横モデル準拠:
//    - 縦長の頭 (8x10) + 突き出た鼻 (2x4)
//    - 45度斜めに突き出た組んだ腕の三角シルエット
//    - スリムな長いローブ (幅6) + 下から覗く脚（直立 / 開脚）
// ============================================================================

function generateVillager(fileName, stepping) {
  const c = new Canvas(24, 32);

  // 縦長の頭 (x: 10..17, y: 1..10)
  c.fillRect(10, 1, 8, 10, WHITE);

  // 鼻 (x: 8..9, y: 7..10)
  c.fillRect(8, 7, 2, 4, WHITE);

  // 胴体・長いローブ (x: 11..16, y: 11..25)
  c.fillRect(11, 11, 6, 15, WHITE);

  // 胸前で組んだ斜め三角の腕 (y: 12..19)
  c.fillRect(10, 12, 1, 8, WHITE);
  c.fillRect(9, 13, 1, 6, WHITE);
  c.fillRect(8, 14, 1, 4, WHITE);
  c.fillRect(7, 15, 1, 2, WHITE);

  // 脚（股関節 y=21 から足底 y=32）
  if (!stepping) {
    // 直立（1 本に揃う）
    c.fillRect(12, 26, 4, 6, WHITE);
  } else {
    // 開脚（前後にハの字へ大きく振り出す）
    c.fillRotatedLeg(14, 20.5, 3.6, 11.5, 34, WHITE);
    c.fillRotatedLeg(14, 20.5, 3.6, 11.5, -34, WHITE);
  }

  c.save(fileName);
}

// ============================================================================
// 3. ゾンビシルエット (24 x 32, 左向き, 単色白)
//    Blockbench 真横モデル準拠:
//    - 正方形の頭 (8x8)
//    - 頭の下端から左へ真っすぐ水平に伸びる太い腕
//    - 細身の縦長胴体 (幅4) + 脚（直立 / 開脚）
// ============================================================================

function generateZombie(fileName, stepping) {
  const c = new Canvas(24, 32);

  // 正方形の頭 (x: 11..18, y: 2..9)
  c.fillRect(11, 2, 8, 8, WHITE);

  // 水平に左へ真っすぐ伸ばした腕 (x: 2..16, y: 10..13)
  c.fillRect(2, 10, 15, 4, WHITE);

  // スリムな胴体 (x: 13..16, y: 10..20)
  c.fillRect(13, 10, 4, 11, WHITE);

  // 脚（股関節 y=20 から足底 y=32）
  if (!stepping) {
    // 直立（胴体と一体の真っすぐな 1 本柱）
    c.fillRect(13, 20, 4, 12, WHITE);
  } else {
    // 開脚（前後にハの字へ大きく振り出す）
    c.fillRotatedLeg(15, 20, 3.8, 12.2, 34, WHITE);
    c.fillRotatedLeg(15, 20, 3.8, 12.2, -34, WHITE);
  }

  c.save(fileName);
}

generateDarkBg();
generateVillager("villager_stand.png", false);
generateVillager("villager_step.png", true);
generateZombie("zombie_stand.png", false);
generateZombie("zombie_step.png", true);

// 旧左右切替テクスチャが残っていれば削除
for (const oldName of ["villager_l.png", "villager_r.png", "zombie_l.png", "zombie_r.png"]) {
  const oldPath = path.join(OUT_DIR, oldName);
  if (fs.existsSync(oldPath)) {
    fs.unlinkSync(oldPath);
  }
}

console.log(`Generated stand/step Loading Screen textures in: ${OUT_DIR}`);
