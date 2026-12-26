/**
 * @file generate_quest_textures.mjs
 * @description
 * RPG ギルド風クエストボード UI 用のドット絵 PNG テクスチャ一式を
 * `RP/textures/VCUI/quest/` 配下へ生成する（外部ライブラリ不要）。
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, "..", "RP", "textures", "VCUI", "quest");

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
    if (a >= 255) {
      this.data[idx] = r;
      this.data[idx + 1] = g;
      this.data[idx + 2] = b;
      this.data[idx + 3] = 255;
      return;
    }
    if (a <= 0) {
      return;
    }
    const sa = a / 255;
    const da = this.data[idx + 3] / 255;
    const outA = sa + da * (1 - sa);
    if (outA <= 0) {
      return;
    }
    this.data[idx] = Math.round((r * sa + this.data[idx] * da * (1 - sa)) / outA);
    this.data[idx + 1] = Math.round((g * sa + this.data[idx + 1] * da * (1 - sa)) / outA);
    this.data[idx + 2] = Math.round((b * sa + this.data[idx + 2] * da * (1 - sa)) / outA);
    this.data[idx + 3] = Math.round(outA * 255);
  }

  fillRect(x, y, w, h, rgba) {
    for (let dy = 0; dy < h; dy++) {
      for (let dx = 0; dx < w; dx++) {
        this.setPixel(x + dx, y + dy, rgba);
      }
    }
  }

  strokeRect(x, y, w, h, rgba) {
    this.fillRect(x, y, w, 1, rgba);
    this.fillRect(x, y + h - 1, w, 1, rgba);
    this.fillRect(x, y, 1, h, rgba);
    this.fillRect(x + w - 1, y, 1, h, rgba);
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

// 決定論的疑似乱数（コルク模様用）
function hash2d(x, y) {
  let n = (x * 374761393 + y * 668265263) ^ 0x5bf03635;
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) % 100;
}

// ============================================================================
// 1. クエストボード背景 (412 x 226)
// ============================================================================

function generateBoardBg() {
  const c = new Canvas(412, 226);

  const WOOD_OUTER = hex("#2e180b");
  const WOOD_DARK = hex("#4a2914");
  const WOOD_MID = hex("#6b3d1e");
  const WOOD_LIGHT = hex("#8a532c");

  const IRON_DARK = hex("#363a42");
  const IRON_LIGHT = hex("#6a7180");

  const CORK_BASE = hex("#b88652");
  const CORK_LIGHT = hex("#c79763");
  const CORK_DARK = hex("#9e6e3e");
  const CORK_SHADOW = hex("#7a512a");

  const PAPER_BASE = hex("#f5ead0");
  const PAPER_SHADE = hex("#e3d1a8");
  const PAPER_EDGE = hex("#b89e72");
  const WAX_DARK = hex("#7d1c1c");
  const WAX_MID = hex("#b82c2c");
  const WAX_LIGHT = hex("#e35959");

  // 木枠全体
  c.fillRect(0, 0, 412, 226, WOOD_OUTER);
  c.fillRect(2, 2, 408, 222, WOOD_MID);
  c.fillRect(2, 2, 408, 3, WOOD_LIGHT);
  c.fillRect(2, 2, 3, 222, WOOD_LIGHT);
  c.fillRect(2, 221, 408, 3, WOOD_DARK);
  c.fillRect(407, 2, 3, 222, WOOD_DARK);

  // 上部ヘッダー木板 (y: 8..31)
  c.fillRect(8, 8, 396, 23, WOOD_DARK);
  c.fillRect(9, 9, 394, 21, hex("#3f2210"));
  c.fillRect(9, 29, 394, 1, WOOD_OUTER);

  // 左側コルクボード領域 (x: 10..236, y: 34..216)
  c.fillRect(10, 34, 226, 182, WOOD_OUTER);
  for (let y = 36; y < 214; y++) {
    for (let x = 12; x < 234; x++) {
      const h = hash2d(x, y);
      let col = CORK_BASE;
      if (h < 18) col = CORK_DARK;
      else if (h > 82) col = CORK_LIGHT;
      c.setPixel(x, y, col);
    }
  }
  // コルクの内影
  c.fillRect(12, 36, 222, 2, CORK_SHADOW);
  c.fillRect(12, 36, 2, 178, CORK_SHADOW);

  // 右側：詳細パネル背景（木板＋大きな羊皮紙） (x: 242..402, y: 34..216)
  c.fillRect(242, 34, 160, 182, WOOD_DARK);
  c.fillRect(244, 36, 156, 178, PAPER_EDGE);
  c.fillRect(246, 38, 152, 174, PAPER_SHADE);
  c.fillRect(248, 40, 148, 170, PAPER_BASE);

  // 詳細羊皮紙の装飾ライン（タイトル＋依頼主の下・進捗バーの下）
  c.fillRect(254, 68, 136, 1, PAPER_EDGE);
  c.fillRect(254, 142, 136, 1, PAPER_EDGE);

  // 詳細羊皮紙の報酬エリア枠ボックス (x: 254..390, y: 146..171 -> キャンバス x: 280..416, y: 164..189)
  c.fillRect(254, 146, 136, 25, hex("#ab7e58"));
  c.fillRect(255, 147, 134, 23, hex("#d8bd96"));

  // 詳細羊皮紙の右上：赤い蝋封ワンポイント
  c.fillRect(382, 43, 9, 9, WAX_DARK);
  c.fillRect(383, 44, 7, 7, WAX_MID);
  c.fillRect(384, 45, 3, 2, WAX_LIGHT);

  // 四隅の鉄金具とリベット
  const rivets = [
    [4, 4],
    [400, 4],
    [4, 214],
    [400, 214],
  ];
  for (const [rx, ry] of rivets) {
    c.fillRect(rx, ry, 8, 8, IRON_DARK);
    c.fillRect(rx + 1, ry + 1, 6, 6, IRON_LIGHT);
    c.fillRect(rx + 3, ry + 3, 2, 2, IRON_DARK);
  }

  c.save("board_bg.png");
}

// ============================================================================
// 2. 依頼書カード 5 種 (104 x 48)
// ============================================================================

function generateQuestCards() {
  const drawCard = (fileName, opts) => {
    const c = new Canvas(104, 48);
    // 影（右下 2px）
    c.fillRect(2, 4, 102, 44, hex("#3b2312", 120));
    // カード外枠
    c.fillRect(0, 2, 102, 44, opts.border);
    c.fillRect(1, 3, 100, 42, opts.innerBorder);
    c.fillRect(2, 4, 98, 40, opts.paper);

    // 左端カラーライン（状態識別）
    c.fillRect(2, 4, 3, 40, opts.stripe);

    // 上部中央の画鋲（ピン）
    c.fillRect(48, 0, 6, 5, opts.pinDark);
    c.fillRect(49, 1, 4, 3, opts.pinLight);

    // 完了済みなら右下にスタンプ風丸印
    if (opts.stamped) {
      c.strokeRect(84, 28, 12, 12, hex("#8f4a3c", 180));
      c.fillRect(87, 31, 6, 6, hex("#8f4a3c", 110));
    }

    c.save(fileName);
  };

  drawCard("card_available.png", {
    border: hex("#8f7852"),
    innerBorder: hex("#e3d2ab"),
    paper: hex("#f7eed6"),
    stripe: hex("#c9b083"),
    pinDark: hex("#7d1c1c"),
    pinLight: hex("#e34242"),
  });

  drawCard("card_selected.png", {
    border: hex("#c48a14"),
    innerBorder: hex("#ffe066"),
    paper: hex("#fff8e3"),
    stripe: hex("#e8b025"),
    pinDark: hex("#8f5e0c"),
    pinLight: hex("#ffe26e"),
  });

  drawCard("card_active.png", {
    border: hex("#2d5f8f"),
    innerBorder: hex("#6bb0eb"),
    paper: hex("#edf5fc"),
    stripe: hex("#3b85cc"),
    pinDark: hex("#1d456b"),
    pinLight: hex("#57a8f2"),
  });

  drawCard("card_ready.png", {
    border: hex("#24753d"),
    innerBorder: hex("#6be08e"),
    paper: hex("#ebfaee"),
    stripe: hex("#33b85c"),
    pinDark: hex("#8f620b"),
    pinLight: hex("#ffe054"),
  });

  drawCard("card_completed.png", {
    border: hex("#6e614e"),
    innerBorder: hex("#b5a78f"),
    paper: hex("#d9ceb8"),
    stripe: hex("#7a6e5c"),
    pinDark: hex("#4a4238"),
    pinLight: hex("#8c8070"),
    stamped: true,
  });
}

// ============================================================================
// 3. タブ・バッジ・ボタン・進捗バー・報酬枠
// ============================================================================

function makePlate(w, h, outer, mid, light, dark) {
  const c = new Canvas(w, h);
  c.fillRect(0, 0, w, h, outer);
  c.fillRect(1, 1, w - 2, h - 2, mid);
  c.fillRect(1, 1, w - 2, 1, light);
  c.fillRect(1, h - 2, w - 2, 1, dark);
  return c;
}

function generateControls() {
  // カテゴリタブ (50 x 17)
  makePlate(50, 17, hex("#2b170b"), hex("#5e371c"), hex("#804d2a"), hex("#3d2210")).save("tab_normal.png");
  makePlate(50, 17, hex("#a87419"), hex("#f2e3bc"), hex("#fff7de"), hex("#ccb480")).save("tab_active.png");

  // ギルドランクバッジ (150 x 17)
  makePlate(150, 17, hex("#2b170b"), hex("#472915"), hex("#6b3f22"), hex("#2e190b")).save("badge_guild.png");

  // アクションボタン
  makePlate(136, 18, hex("#1a4d2b"), hex("#2d8a4b"), hex("#57bf77"), hex("#1f6134")).save("btn_accept.png");
  makePlate(136, 18, hex("#7d520a"), hex("#d99e21"), hex("#ffdf73"), hex("#a37112")).save("btn_claim.png");
  makePlate(136, 18, hex("#1d456b"), hex("#3274b5"), hex("#66a6e6"), hex("#225282")).save("btn_deliver.png");
  makePlate(65, 16, hex("#5c1f1f"), hex("#993838"), hex("#c96161"), hex("#6e2424")).save("btn_abandon.png");
  makePlate(65, 16, hex("#383259"), hex("#5c528f"), hex("#8c80c7"), hex("#413969")).save("btn_debug.png");
  makePlate(48, 15, hex("#2b170b"), hex("#633b20"), hex("#8a5530"), hex("#422512")).save("btn_page.png");

  // 進捗バー
  makePlate(136, 10, hex("#4a3a28"), hex("#33281d"), hex("#241b13"), hex("#5c4a35")).save("bar_bg.png");
  makePlate(16, 6, hex("#1d5473"), hex("#3693c9"), hex("#78c9f7"), hex("#236891")).save("bar_fill_blue.png");
  makePlate(16, 6, hex("#1f6b35"), hex("#38bd5f"), hex("#85f2a4"), hex("#258742")).save("bar_fill_green.png");

  // 報酬アイテム枠 (22 x 22)
  makePlate(22, 22, hex("#8f7852"), hex("#e6d5af"), hex("#f5ead0"), hex("#c4ad80")).save("reward_slot.png");
}

generateBoardBg();
generateQuestCards();
generateControls();

console.log(`Generated Quest Board textures in: ${OUT_DIR}`);
