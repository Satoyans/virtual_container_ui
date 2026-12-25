/**
 * @file generate_spellbook_textures.mjs
 * @description
 * Ars Nouveau 風スペルブック UI 用のドット絵 PNG テクスチャ一式を
 * `RP/textures/VCUI/ars/` 配下へ生成する（外部ライブラリ不要）。
 */

import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const OUT_DIR = path.resolve(__dirname, "..", "RP", "textures", "VCUI", "ars");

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
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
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

// ============================================================================
// ピクセル描画ヘルパ
// ============================================================================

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

  drawPattern(x, y, rows, colorMap) {
    for (let r = 0; r < rows.length; r++) {
      const line = rows[r];
      for (let c = 0; c < line.length; c++) {
        const ch = line[c];
        const col = colorMap[ch];
        if (col) {
          this.setPixel(x + c, y + r, col);
        }
      }
    }
  }

  save(fileName) {
    const outPath = path.join(OUT_DIR, fileName);
    fs.writeFileSync(outPath, encodePng(this.width, this.height, this.data));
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
// カタカナ 5x7 ドットフォント（見出し用）
// ============================================================================

const KANA_FONT = {
  フ: [
    "11111",
    "00001",
    "00001",
    "00010",
    "00100",
    "01000",
    "10000",
  ],
  ォ: [
    "00000",
    "00000",
    "11111",
    "00100",
    "01100",
    "10100",
    "00100",
  ],
  ー: [
    "00000",
    "00000",
    "00000",
    "11111",
    "00000",
    "00000",
    "00000",
  ],
  ム: [
    "00100",
    "00100",
    "01000",
    "01000",
    "10010",
    "11111",
    "00001",
  ],
  エ: [
    "11111",
    "00100",
    "00100",
    "00100",
    "00100",
    "00100",
    "11111",
  ],
  ェ: [
    "00000",
    "00000",
    "11111",
    "00100",
    "00100",
    "00100",
    "11111",
  ],
  ク: [
    "00100",
    "01111",
    "10001",
    "00010",
    "00010",
    "00100",
    "01000",
  ],
  ト: [
    "01000",
    "01000",
    "01100",
    "01010",
    "01001",
    "01000",
    "01000",
  ],
  オ: [
    "00010",
    "11111",
    "00010",
    "00110",
    "01010",
    "10010",
    "00110",
  ],
  グ: [
    "00101",
    "01110",
    "10001",
    "00010",
    "00010",
    "00100",
    "01000",
  ],
  メ: [
    "00010",
    "00010",
    "01010",
    "00100",
    "00110",
    "01000",
    "10000",
  ],
  ン: [
    "10000",
    "01000",
    "00001",
    "00010",
    "00100",
    "01000",
    "10000",
  ],
};

function drawKanaText(canvas, x, y, text, color) {
  let cx = x;
  for (const ch of text) {
    const glyph = KANA_FONT[ch];
    if (glyph) {
      canvas.drawPattern(cx, y, glyph, { "1": color });
    }
    cx += 7;
  }
}

// ============================================================================
// 1. 本の見開き背景 (328 x 222)
//    キャンバス上の配置: x=68, y=20 -> 右端 396, 下端 242
// ============================================================================

function generateBookBackground() {
  const c = new Canvas(328, 222);

  const GOLD_DARK = hex("#b07814");
  const GOLD_MID = hex("#e3a826");
  const GOLD_LIGHT = hex("#ffe066");
  const GOLD_SHINE = hex("#fff5a8");
  const SPINE_BROWN = hex("#8a4f1c");
  const SPINE_DARK = hex("#522a0d");

  const PAPER_BASE = hex("#f7eed6");
  const PAPER_SHADE = hex("#e5d5b0");
  const PAPER_EDGE = hex("#c7b287");
  const PAPER_SHADOW = hex("#a68f63");
  const INK_MUTED = hex("#7a6852");
  const SLOT_DASH = hex("#c9b896");
  const SLOT_BG = hex("#efe3c4");

  const TAB_PURPLE_DARK = hex("#3d1f4d");
  const TAB_PURPLE_MID = hex("#5e3373");
  const TAB_PURPLE_LIGHT = hex("#7e4a96");

  // --- 左側の本アイコンタブのみ (x: 0..22, y: 24..48) ---
  c.fillRect(0, 24, 22, 24, TAB_PURPLE_DARK);
  c.fillRect(1, 25, 20, 22, TAB_PURPLE_MID);
  c.fillRect(1, 25, 20, 2, TAB_PURPLE_LIGHT);
  // 左端の切り欠き装飾
  c.setPixel(0, 24, [0, 0, 0, 0]);
  c.setPixel(0, 47, [0, 0, 0, 0]);
  c.fillRect(0, 34, 2, 4, [0, 0, 0, 0]);
  c.setPixel(2, 35, TAB_PURPLE_DARK);
  c.setPixel(2, 36, TAB_PURPLE_DARK);

  // 本のドット絵アイコン (x: 5, y: 29)
  const bookIcon = [
    "....bbbbbb..",
    "..bbBBBBBBb.",
    ".bBBbbbbBBBb",
    "bBBbppppbBBb",
    "bBBbppppbBBb",
    "bBBbppppbBBb",
    "bBBbppppbBBb",
    ".bBBbbbbBBb.",
    "..bwwwwwwb..",
    "..bccccccb..",
    "...bbbbbb...",
  ];
  c.drawPattern(6, 30, bookIcon, {
    b: hex("#3b1e0e"),
    B: hex("#8f4b23"),
    p: hex("#d9a066"),
    w: hex("#f5efe0"),
    c: hex("#cbb994"),
  });

  // --- 金色の表紙外枠 (x: 18..310, y: 12..210) ---
  c.fillRect(18, 12, 292, 198, GOLD_DARK);
  c.fillRect(20, 14, 288, 194, GOLD_MID);
  c.fillRect(20, 14, 288, 4, GOLD_LIGHT);
  c.fillRect(20, 14, 4, 194, GOLD_LIGHT);
  c.fillRect(20, 204, 288, 4, GOLD_DARK);
  c.fillRect(304, 14, 4, 194, GOLD_DARK);

  // 上下の金ハイライト斜線アクセント
  for (let i = 0; i < 6; i++) {
    c.fillRect(42 + i, 14 + i, 6, 1, GOLD_SHINE);
    c.fillRect(102 + i, 14 + i, 8, 1, GOLD_SHINE);
    c.fillRect(240 + i, 14 + i, 8, 1, GOLD_SHINE);
  }

  // 上下中央の背表紙金具
  c.fillRect(148, 8, 32, 12, GOLD_DARK);
  c.fillRect(150, 10, 28, 8, GOLD_LIGHT);
  c.fillRect(150, 200, 28, 12, SPINE_DARK);
  c.fillRect(152, 202, 24, 8, SPINE_BROWN);

  // --- 見開きページ本体 (x: 24..304, y: 18..202) ---
  c.fillRect(24, 18, 280, 184, PAPER_SHADOW);
  c.fillRect(26, 20, 276, 180, PAPER_EDGE);
  c.fillRect(28, 22, 272, 176, PAPER_SHADE);
  c.fillRect(30, 24, 268, 172, PAPER_BASE);

  // ページ端の立体ライン（複数枚の紙の重なり表現）
  c.fillRect(27, 22, 1, 176, PAPER_SHADOW);
  c.fillRect(300, 22, 1, 176, PAPER_SHADOW);
  c.fillRect(28, 198, 272, 1, PAPER_SHADOW);

  // 中央の綴じ目・背割れ (x: 160..168)
  c.fillRect(160, 22, 8, 176, PAPER_SHADE);
  c.fillRect(162, 22, 4, 176, PAPER_EDGE);
  c.fillRect(163, 24, 2, 172, PAPER_SHADOW);

  // 中央の綴じ糸（茶色の弧）
  for (let sy = 30; sy <= 184; sy += 14) {
    c.fillRect(161, sy, 6, 2, SPINE_DARK);
    c.fillRect(162, sy + 2, 4, 2, SPINE_BROWN);
    c.setPixel(160, sy + 1, SPINE_BROWN);
    c.setPixel(167, sy + 1, SPINE_BROWN);
  }

  // 四隅の飾り角（渦巻き風アクセント）
  const corners = [
    [31, 25],
    [292, 25],
    [31, 189],
    [292, 189],
  ];
  for (const [cx, cy] of corners) {
    c.strokeRect(cx, cy, 5, 5, PAPER_EDGE);
    c.setPixel(cx + 2, cy + 2, PAPER_SHADOW);
  }

  // --- 見出しテキスト（ドット絵カタカナ） ---
  // 左ページ上段: フォーム (y=28 -> キャンバス y=48)
  drawKanaText(c, 40, 28, "フォーム", INK_MUTED);
  c.fillRect(40, 36, 110, 1, PAPER_EDGE);

  // 左ページ中段: エフェクト (y=66 -> キャンバス y=86)
  drawKanaText(c, 40, 66, "エフェクト", INK_MUTED);
  c.fillRect(40, 74, 110, 1, PAPER_EDGE);

  // 右ページ上段: オーグメント (y=28 -> キャンバス y=48)
  drawKanaText(c, 178, 28, "オーグメント", INK_MUTED);
  c.fillRect(178, 36, 110, 1, PAPER_EDGE);

  // --- ページ下段の選択済みスペル 10 枠（空フレーム） ---
  // 左ページ下 5 枠 (x: 34 + i*24, y: 166 -> キャンバス x: 102 + i*24, y: 186)
  // 右ページ下 5 枠 (x: 176 + i*24, y: 166 -> キャンバス x: 244 + i*24, y: 186)
  const drawEmptySpellSlot = (sx, sy) => {
    c.fillRect(sx, sy, 20, 20, SLOT_BG);
    // 破線風の枠
    for (let k = 2; k < 18; k += 3) {
      c.fillRect(sx + k, sy, 2, 1, SLOT_DASH);
      c.fillRect(sx + k, sy + 19, 2, 1, SLOT_DASH);
      c.fillRect(sx, sy + k, 1, 2, SLOT_DASH);
      c.fillRect(sx + 19, sy + k, 1, 2, SLOT_DASH);
    }
    // 四隅の小さな点
    c.setPixel(sx, sy, PAPER_SHADOW);
    c.setPixel(sx + 19, sy, PAPER_SHADOW);
    c.setPixel(sx, sy + 19, PAPER_SHADOW);
    c.setPixel(sx + 19, sy + 19, PAPER_SHADOW);
  };

  for (let i = 0; i < 5; i++) {
    drawEmptySpellSlot(34 + i * 24, 166);
    drawEmptySpellSlot(176 + i * 24, 166);
  }

  c.save("book_bg.png");
}

// ============================================================================
// 2. 右側プリセットタブ (20 x 15)
// ============================================================================

function generatePresetTabs() {
  const makeTab = (fileName, outer, mid, light) => {
    const c = new Canvas(20, 15);
    for (let y = 0; y < 15; y++) {
      // 右端を山形にとがらせる
      const tip = Math.abs(y - 7);
      const maxX = 19 - Math.floor(tip / 2);
      for (let x = 0; x <= maxX; x++) {
        const isBorder = y === 0 || y === 14 || x === 0 || x === maxX;
        const isTopHighlight = y === 1 && x > 0 && x < maxX;
        c.setPixel(x, y, isBorder ? outer : isTopHighlight ? light : mid);
      }
    }
    c.save(fileName);
  };

  makeTab("tab_purple.png", hex("#331842"), hex("#5c2e78"), hex("#874ba8"));
  makeTab("tab_pink.png", hex("#7a2164"), hex("#d957b8"), hex("#ff9ee8"));
}

// ============================================================================
// 3. 下部・上部 羊皮紙ボタン群
// ============================================================================

function makeParchmentPlate(w, h) {
  const c = new Canvas(w, h);
  c.fillRect(0, 0, w, h, hex("#8f7852"));
  c.fillRect(1, 1, w - 2, h - 2, hex("#e3d2ab"));
  c.fillRect(2, 2, w - 4, h - 4, hex("#f7eed6"));
  c.fillRect(2, 2, w - 4, 1, hex("#fff9e8"));
  c.fillRect(2, h - 3, w - 4, 1, hex("#d4be92"));
  return c;
}

function generateParchmentButtons() {
  // 名前入力ボタン (122 x 18) + 左端に鉛筆アイコン
  const nameBtn = makeParchmentPlate(122, 18);
  nameBtn.drawPattern(
    5,
    5,
    [
      ".....bb.",
      "....bYYb",
      "...bYYb.",
      "..bYYb..",
      ".bYYb...",
      ".bpb....",
      "bpp.....",
      "bb......",
    ],
    {
      b: hex("#594633"),
      Y: hex("#c9a35b"),
      p: hex("#e6c79c"),
    },
  );
  nameBtn.save("btn_name.png");

  // 初期化ボタン (56 x 18) + 左端に × アイコン
  const clearBtn = makeParchmentPlate(56, 18);
  clearBtn.drawPattern(
    5,
    5,
    [
      "xx....xx",
      "xxx..xxx",
      ".xxxxxx.",
      "..xxxx..",
      "..xxxx..",
      ".xxxxxx.",
      "xxx..xxx",
      "xx....xx",
    ],
    { x: hex("#a65a4c") },
  );
  clearBtn.save("btn_clear.png");

  // 作成ボタン (56 x 18) + 左端に ✓ アイコン
  const createBtn = makeParchmentPlate(56, 18);
  createBtn.drawPattern(
    5,
    5,
    [
      ".......v",
      "......vv",
      ".....vv.",
      "v...vv..",
      "vv.vv...",
      ".vvv....",
      "..v.....",
    ],
    { v: hex("#4d8c57") },
  );
  createBtn.save("btn_create.png");

  // 検索ボタン (74 x 16) + 左端に虫眼鏡アイコン
  const searchBtn = makeParchmentPlate(74, 16);
  searchBtn.drawPattern(
    5,
    4,
    [
      ".xxx....",
      "x...x...",
      "x...x...",
      "x...x...",
      ".xxx....",
      "....xx..",
      ".....xx.",
      "......x.",
    ],
    { x: hex("#806e56") },
  );
  searchBtn.save("btn_search.png");
}

// ============================================================================
// 4. グリフ 28 種 (16 x 16) - 解放済み & 未解放(薄色)
// ============================================================================

const FRAME_COLORS = {
  form: {
    outer: hex("#5c1c82"),
    inner: hex("#b855eb"),
    corner: hex("#e6a8ff"),
    paper: hex("#ead9b0"),
    paperDark: hex("#d9c291"),
  },
  effect: {
    outer: hex("#0e555e"),
    inner: hex("#289fa8"),
    corner: hex("#7be3eb"),
    paper: hex("#ead9b0"),
    paperDark: hex("#d9c291"),
  },
  augment: {
    outer: hex("#7d520c"),
    inner: hex("#d9a129"),
    corner: hex("#ffe285"),
    paper: hex("#ead9b0"),
    paperDark: hex("#d9c291"),
  },
};

// 10x10 ドット絵アイコンパターン（'#' = 濃インク, '+' = アクセント）
const GLYPH_PATTERNS = {
  // --- フォーム (4) ---
  self: {
    cat: "form",
    art: [
      "....##....",
      "...####...",
      "....##....",
      "..######..",
      ".#.####.#.",
      "...####...",
      "...#..#...",
      "..##..##..",
      "..#....#..",
      "..........",
    ],
  },
  touch: {
    cat: "form",
    art: [
      "....##....",
      "....##....",
      "....##....",
      "..#.###...",
      "..######..",
      "..######..",
      "..######..",
      "...####...",
      "...####...",
      "..........",
    ],
  },
  projectile: {
    cat: "form",
    art: [
      "......####",
      ".......###",
      "......####",
      ".....###.#",
      "....###...",
      "...###....",
      "..###.....",
      ".##.......",
      "##........",
      "..........",
    ],
  },
  underfoot: {
    cat: "form",
    art: [
      "....##....",
      "....##....",
      "....##....",
      "..######..",
      "...####...",
      "....##....",
      "..........",
      ".########.",
      "##########",
      "..........",
    ],
  },

  // --- エフェクト (18) ---
  break: {
    cat: "effect",
    art: [
      "..#####...",
      ".##...##..",
      ".....###..",
      "....##.##.",
      "...##...#.",
      "..##......",
      ".##.......",
      "##........",
      "..........",
      "..........",
    ],
  },
  harm: {
    cat: "effect",
    art: [
      ".......##.",
      "......###.",
      ".....###..",
      "....###...",
      ".#.###....",
      "..###.....",
      "..##.#....",
      ".##.......",
      "##........",
      "..........",
    ],
  },
  ignite: {
    cat: "effect",
    art: [
      "....#.....",
      "...###....",
      "...###.#..",
      "..#####...",
      ".#######..",
      ".##+++##..",
      ".##+++##..",
      "..#####...",
      "...###....",
      "..........",
    ],
  },
  freeze: {
    cat: "effect",
    art: [
      "....##....",
      ".#..##..#.",
      "..#.++.#..",
      "...####...",
      "####++####",
      "...####...",
      "..#.++.#..",
      ".#..##..#.",
      "....##....",
      "..........",
    ],
  },
  harvest: {
    cat: "effect",
    art: [
      "....###...",
      "...##.##..",
      "..##...##.",
      "..##......",
      "...##.....",
      "....##....",
      "....##....",
      "...##.....",
      "..##......",
      "..........",
    ],
  },
  light: {
    cat: "effect",
    art: [
      "....##....",
      ".#..##..#.",
      "..#.++.#..",
      "...++++...",
      "##.++++.##",
      "...++++...",
      "..#.++.#..",
      ".#..##..#.",
      "....##....",
      "..........",
    ],
  },
  heal: {
    cat: "effect",
    art: [
      "..........",
      ".###..###.",
      "####++####",
      "###++++###",
      "####++####",
      ".########.",
      "..######..",
      "...####...",
      "....##....",
      "..........",
    ],
  },
  leap: {
    cat: "effect",
    art: [
      "....##....",
      "...####...",
      "..######..",
      ".##.##.##.",
      "....##....",
      "...####...",
      "..##..##..",
      ".##....##.",
      "..........",
      "..........",
    ],
  },
  launch: {
    cat: "effect",
    art: [
      "....##....",
      "...####...",
      "..######..",
      "....##....",
      "....##....",
      "....##....",
      "..#.##.#..",
      ".#..##..#.",
      "..........",
      "..........",
    ],
  },
  pull: {
    cat: "effect",
    art: [
      "..........",
      "..#....#..",
      ".##....##.",
      "####..####",
      ".##....##.",
      "..#....#..",
      "....++....",
      "...++++...",
      "....++....",
      "..........",
    ],
  },
  gust: {
    cat: "effect",
    art: [
      "..######..",
      ".##....##.",
      "##..###.##",
      "##.##...##",
      "##.##.#.##",
      "##..###...",
      ".##.......",
      "..######..",
      "..........",
      "..........",
    ],
  },
  place_block: {
    cat: "effect",
    art: [
      "..........",
      ".########.",
      ".#......#.",
      ".#.####.#.",
      ".#.#..#.#.",
      ".#.#..#.#.",
      ".#.####.#.",
      ".#......#.",
      ".########.",
      "..........",
    ],
  },
  interact: {
    cat: "effect",
    art: [
      "..#.#.#...",
      "..#.#.#.#.",
      "..#.#.#.#.",
      ".########.",
      ".########.",
      "..######..",
      "..######..",
      "...####...",
      "..........",
      "..........",
    ],
  },
  craft: {
    cat: "effect",
    art: [
      "..........",
      ".########.",
      ".#.#..#.#.",
      ".########.",
      ".#.#..#.#.",
      ".#.#..#.#.",
      ".########.",
      ".#.#..#.#.",
      ".########.",
      "..........",
    ],
  },
  snare: {
    cat: "effect",
    art: [
      ".#..##..#.",
      "..######..",
      ".##....##.",
      "###.##.###",
      "##.#..#.##",
      "###.##.###",
      ".##....##.",
      "..######..",
      ".#..##..#.",
      "..........",
    ],
  },
  evaporate: {
    cat: "effect",
    art: [
      ".#..#..#..",
      "..#..#..#.",
      ".#..#..#..",
      "..........",
      "....##....",
      "...####...",
      "..######..",
      "..######..",
      "...####...",
      "..........",
    ],
  },
  explosion: {
    cat: "effect",
    art: [
      "#...##...#",
      ".#..##..#.",
      "..#.##.#..",
      "...####...",
      "###++++###",
      "...####...",
      "..#.##.#..",
      ".#..##..#.",
      "#...##...#",
      "..........",
    ],
  },
  lightning: {
    cat: "effect",
    art: [
      ".....####.",
      "....###...",
      "...###....",
      "..######..",
      ".....###..",
      "....###...",
      "...###....",
      "..###.....",
      "..#.......",
      "..........",
    ],
  },

  // --- オーグメント / 増強 (6) ---
  amplify: {
    cat: "augment",
    art: [
      "....##....",
      "...####...",
      "..##..##..",
      ".##....##.",
      "....##....",
      "...####...",
      "..##..##..",
      ".##....##.",
      "..........",
      "..........",
    ],
  },
  aoe: {
    cat: "augment",
    art: [
      "###....###",
      "##......##",
      "#..####..#",
      "...#++#...",
      "...#++#...",
      "#..####..#",
      "##......##",
      "###....###",
      "..........",
      "..........",
    ],
  },
  extend_time: {
    cat: "augment",
    art: [
      ".########.",
      "..##..##..",
      "...####...",
      "....##....",
      "....##....",
      "...####...",
      "..##++##..",
      ".########.",
      "..........",
      "..........",
    ],
  },
  pierce: {
    cat: "augment",
    art: [
      ".....#....",
      ".....##...",
      "########..",
      "#########.",
      "########..",
      ".....##...",
      ".....#....",
      "...#......",
      "...#......",
      "..........",
    ],
  },
  accelerate: {
    cat: "augment",
    art: [
      "..........",
      ".#...#....",
      ".##..##...",
      ".###.###..",
      ".####.####",
      ".###.###..",
      ".##..##...",
      ".#...#....",
      "..........",
      "..........",
    ],
  },
  extract: {
    cat: "augment",
    art: [
      "....##....",
      "...#++#...",
      "..#++++#..",
      ".#++##++#.",
      ".#++##++#.",
      "..#++++#..",
      "...#++#...",
      "....##....",
      "..........",
      "..........",
    ],
  },
};

function blendToPaper(rgba, factor) {
  // 羊皮紙ベース色 (#f7eed6) へ近づけて未解放の薄い見た目を表現
  const bg = [247, 238, 214];
  const [r, g, b, a = 255] = rgba;
  if (a === 0) {
    return [0, 0, 0, 0];
  }
  return [
    Math.round(r * (1 - factor) + bg[0] * factor),
    Math.round(g * (1 - factor) + bg[1] * factor),
    Math.round(b * (1 - factor) + bg[2] * factor),
    Math.round(a * 0.82),
  ];
}

function generateGlyphIcons() {
  const INK = hex("#261c14");
  const ACCENT = hex("#593a22");

  for (const [id, def] of Object.entries(GLYPH_PATTERNS)) {
    const palette = FRAME_COLORS[def.cat];

    for (const locked of [false, true]) {
      const c = new Canvas(16, 16);
      const col = (rgba) => (locked ? blendToPaper(rgba, 0.72) : rgba);

      // 外枠（角を1px丸める装飾）
      c.fillRect(1, 0, 14, 16, col(palette.outer));
      c.fillRect(0, 1, 16, 14, col(palette.outer));

      // 内側カラー枠
      c.fillRect(1, 1, 14, 14, col(palette.inner));
      // 四隅のハイライト点
      c.setPixel(1, 1, col(palette.corner));
      c.setPixel(14, 1, col(palette.corner));
      c.setPixel(1, 14, col(palette.corner));
      c.setPixel(14, 14, col(palette.corner));

      // 内側羊皮紙ベース
      c.fillRect(2, 2, 12, 12, col(palette.paper));
      c.strokeRect(2, 2, 12, 12, col(palette.paperDark));

      // 中央 10x10 ドット絵アイコン
      c.drawPattern(3, 3, def.art, {
        "#": col(INK),
        "+": col(ACCENT),
      });

      c.save(locked ? `g_${id}_locked.png` : `g_${id}.png`);
    }
  }
}

generateBookBackground();
generatePresetTabs();
generateParchmentButtons();
generateGlyphIcons();

console.log(`Generated Ars Nouveau spellbook textures in: ${OUT_DIR}`);
