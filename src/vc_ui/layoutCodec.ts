export const JUCF_HEADER_MARKER = "vc";
export const JUCF_HEADER_BYTES = 57;
export const JUCF_PRESET_PREFIX = "vc_ui:jucf";
export const JUCF_PRESET_INV_PREFIX = "vc_ui:jucf:inv";
export const JUCF_PRESET_PAN_PREFIX = "vc_ui:jucf:pan";
export const JUCF_PRESET_SKILL_PREFIX = "vc_ui:jucf:skill";
export const JUCF_PRESET_BENCH_PREFIX = "vc_ui:jucf:bench";
export const JUCF_HIDDEN_MARKER = "vh";

export const PAN_VIEWPORT_WIDTH = 318;
export const PAN_VIEWPORT_HEIGHT = 162;
export const PAN_CANVAS_WIDTH = 640;
export const PAN_CANVAS_HEIGHT = 360;

export const DEFAULT_SLOT_WIDTH = 18;
export const DEFAULT_SLOT_HEIGHT = 18;

export type JucfDisplayMode = "item" | "text" | "hitbox" | "image";
export type JucfFrameStyle = "default" | "none" | "gold" | "green" | "dark_dim";
export type JucfPanOrigin = "top_left" | "center" | "bottom_right" | { x: number; y: number };

export interface JucfSubImage {
  texId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface JucfSlotLayout {
  x: number;
  y: number;
  width?: number;
  height?: number;
  mode?: JucfDisplayMode;
  frameStyle?: JucfFrameStyle;
  hideFrame?: boolean;
  hideHover?: boolean;
  disableClick?: boolean;
  subImages?: JucfSubImage[];
}

export interface DecodedJucfHeader {
  mode: JucfDisplayMode;
  frameStyle: JucfFrameStyle;
  hideFrame: boolean;
  hideHover: boolean;
  disableClick: boolean;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  subImages: JucfSubImage[];
  displayName: string;
}

const MODE_TO_CHAR: Record<JucfDisplayMode, string> = {
  item: "i",
  text: "t",
  hitbox: "h",
  image: "p",
};

const CHAR_TO_MODE: Record<string, JucfDisplayMode> = {
  i: "item",
  t: "text",
  h: "hitbox",
  p: "image",
};

const STYLE_TO_CHAR: Record<JucfFrameStyle, string> = {
  default: "d",
  none: "n",
  gold: "g",
  green: "a",
  dark_dim: "x",
};

const CHAR_TO_STYLE: Record<string, JucfFrameStyle> = {
  d: "default",
  n: "none",
  g: "gold",
  a: "green",
  x: "dark_dim",
};

const EMPTY_SUB_IMAGE = "--   0   0   0   0";

function clampInt(value: number, min: number, max: number): number {
  const rounded = Math.round(value);
  if (Number.isNaN(rounded)) {
    return min;
  }
  return Math.max(min, Math.min(max, rounded));
}

export function formatSigned4(value: number): string {
  const clamped = clampInt(value, -999, 9999);
  return String(clamped).padStart(4, " ");
}

export function formatSize4(value: number): string {
  const clamped = clampInt(value, 1, 9999);
  return String(clamped).padStart(4, " ");
}

function normalizeTexId2(texId?: string): string {
  if (!texId) {
    return "--";
  }
  const cleaned = texId.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (cleaned.length < 2) {
    return "--";
  }
  return cleaned.slice(0, 2);
}

function encodeSubImage(sub: JucfSubImage | undefined, gridCol: number, gridRow: number): string {
  if (!sub) {
    return EMPTY_SUB_IMAGE;
  }
  const texId = normalizeTexId2(sub.texId);
  if (texId === "--") {
    return EMPTY_SUB_IMAGE;
  }
  return (
    texId +
    formatSize4(sub.width) +
    formatSize4(sub.height) +
    formatSigned4(sub.x - gridCol) +
    formatSigned4(sub.y - gridRow)
  );
}

function decodeSubImage(raw: string): JucfSubImage | undefined {
  const texId = raw.slice(0, 2);
  if (texId === "--") {
    return undefined;
  }
  const width = Number(raw.slice(2, 6).trim());
  const height = Number(raw.slice(6, 10).trim());
  const x = Number(raw.slice(10, 14).trim());
  const y = Number(raw.slice(14, 18).trim());
  if ([width, height, x, y].some((n) => Number.isNaN(n))) {
    return undefined;
  }
  return { texId, width, height, x, y };
}

function resolvePanShift(origin: JucfPanOrigin): { offX: number; offY: number } {
  let camX = 0;
  let camY = 0;

  if (origin === "top_left") {
    camX = 0;
    camY = 0;
  } else if (origin === "center") {
    camX = Math.round((PAN_CANVAS_WIDTH - PAN_VIEWPORT_WIDTH) / 2);
    camY = Math.round((PAN_CANVAS_HEIGHT - PAN_VIEWPORT_HEIGHT) / 2);
  } else if (origin === "bottom_right") {
    camX = PAN_CANVAS_WIDTH - PAN_VIEWPORT_WIDTH;
    camY = PAN_CANVAS_HEIGHT - PAN_VIEWPORT_HEIGHT;
  } else {
    camX = Math.round(origin.x);
    camY = Math.round(origin.y);
  }

  return { offX: -camX, offY: -camY };
}

/**
 * パン画面のタイトル文字列へ初期カメラ座標（キャンバスシフト量 offX / offY 各 4 文字）を埋め込む。
 *
 * [0..13]  "vc_ui:jucf:pan" (14B)
 * [14..17] offX             (4B: 半角スペース左詰め符号付整数、-camX)
 * [18..21] offY             (4B: 半角スペース左詰め符号付整数、-camY)
 * [22..]   表示用タイトル
 */
export function encodeJucfPanTitle(origin: JucfPanOrigin = "center", titleSuffix?: string): string {
  const { offX, offY } = resolvePanShift(origin);
  const displayTitle = titleSuffix ? `${JUCF_PRESET_PAN_PREFIX}:${titleSuffix}` : JUCF_PRESET_PAN_PREFIX;

  return `${JUCF_PRESET_PAN_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}

/**
 * スキルツリー画面のタイトル文字列へ初期カメラ座標（キャンバスシフト量 offX / offY 各 4 文字）を埋め込む。
 *
 * [0..15]  "vc_ui:jucf:skill" (16B)
 * [16..19] offX               (4B: 半角スペース左詰め符号付整数、-camX)
 * [20..23] offY               (4B: 半角スペース左詰め符号付整数、-camY)
 * [24..]   表示用タイトル
 */
export function encodeJucfSkillTitle(
  origin: JucfPanOrigin = "center",
  displayTitle = "スキルツリー"
): string {
  const { offX, offY } = resolvePanShift(origin);
  return `${JUCF_PRESET_SKILL_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}

/**
 * 57 バイト固定長 ASCII ヘッダ v2 + payload を生成する。
 *
 * [0..1]   "vc"     (2B: 有効マーカー)
 * [2]      mode     (1B: "i" アイテム / "t" テキスト / "h" 透明判定 / "p" 単体画像)
 * [3]      style    (1B: "d" 標準枠 / "n" 枠なし / "g" 金枠 / "a" 緑枠 / "x" 暗枠+くすみ)
 * [4]      flags    (1B: "h" クリック可+ホバーあり / "n" クリック可+ホバー非表示 / "k" クリック不可+ホバーあり / "x" クリック不可+ホバー非表示)
 * [5..8]   sizeX    (4B: 幅)
 * [9..12]  sizeY    (4B: 高さ)
 * [13..16] offX     (4B: X座標・セル補正済)
 * [17..20] offY     (4B: Y座標・セル補正済)
 * [21..38] sub1     (18B: texId(2B) + W(4B) + H(4B) + X(4B) + Y(4B)、未使用は "--   0   0   0   0")
 * [39..56] sub2     (18B: 同上)
 * [57..]   payload  (mode="p" は §r なしでテクスチャパス、それ以外は §r + 表示名)
 */
export function encodeJucfItemName(
  displayName: string,
  layout: JucfSlotLayout,
  slotIndex = 0
): string {
  const width = layout.width ?? DEFAULT_SLOT_WIDTH;
  const height = layout.height ?? DEFAULT_SLOT_HEIGHT;
  const gridCol = slotIndex % 9;
  const gridRow = Math.floor(slotIndex / 9);
  const offX = layout.x - gridCol;
  const offY = layout.y - gridRow;

  const mode: JucfDisplayMode = layout.mode ?? "item";
  const frameStyle: JucfFrameStyle =
    layout.frameStyle ?? (layout.hideFrame ? "none" : "default");
  const hideHover = layout.hideHover ?? mode === "image";
  const disableClick = layout.disableClick ?? false;

  const modeChar = MODE_TO_CHAR[mode];
  const styleChar = STYLE_TO_CHAR[frameStyle];
  const flagChar = disableClick
    ? hideHover
      ? "x"
      : "k"
    : hideHover
      ? "n"
      : "h";
  const sub1 = encodeSubImage(layout.subImages?.[0], gridCol, gridRow);
  const sub2 = encodeSubImage(layout.subImages?.[1], gridCol, gridRow);
  const payload = mode === "image" ? displayName : `§r${displayName}`;

  return (
    `${JUCF_HEADER_MARKER}` +
    `${modeChar}${styleChar}${flagChar}` +
    `${formatSize4(width)}` +
    `${formatSize4(height)}` +
    `${formatSigned4(offX)}` +
    `${formatSigned4(offY)}` +
    `${sub1}${sub2}` +
    payload
  );
}

function stripLeadingFormatCodes(text: string): string {
  return text.replace(/^(?:§[0-9a-fk-or])+/i, "");
}

export function hasJucfHeader(text?: string): boolean {
  if (!text) {
    return false;
  }
  const stripped = stripLeadingFormatCodes(text);
  return stripped.length >= JUCF_HEADER_BYTES && stripped.startsWith(JUCF_HEADER_MARKER);
}

export function stripJucfHeader(text?: string): string {
  if (!text) {
    return "";
  }
  const stripped = stripLeadingFormatCodes(text);
  if (stripped.length < JUCF_HEADER_BYTES || !stripped.startsWith(JUCF_HEADER_MARKER)) {
    return text;
  }
  return stripped.slice(JUCF_HEADER_BYTES).replace(/^§r/i, "");
}

export function decodeJucfHeader(text?: string): DecodedJucfHeader | undefined {
  if (!text) {
    return undefined;
  }
  const stripped = stripLeadingFormatCodes(text);
  if (stripped.length < JUCF_HEADER_BYTES || !stripped.startsWith(JUCF_HEADER_MARKER)) {
    return undefined;
  }

  const mode = CHAR_TO_MODE[stripped[2]];
  const frameStyle = CHAR_TO_STYLE[stripped[3]];
  const flagChar = stripped[4];
  if (!mode || !frameStyle || (flagChar !== "h" && flagChar !== "n" && flagChar !== "k" && flagChar !== "x")) {
    return undefined;
  }

  const width = Number(stripped.slice(5, 9).trim());
  const height = Number(stripped.slice(9, 13).trim());
  const offsetX = Number(stripped.slice(13, 17).trim());
  const offsetY = Number(stripped.slice(17, 21).trim());
  if ([width, height, offsetX, offsetY].some((n) => Number.isNaN(n))) {
    return undefined;
  }

  const subImages: JucfSubImage[] = [];
  const sub1 = decodeSubImage(stripped.slice(21, 39));
  const sub2 = decodeSubImage(stripped.slice(39, 57));
  if (sub1) {
    subImages.push(sub1);
  }
  if (sub2) {
    subImages.push(sub2);
  }

  return {
    mode,
    frameStyle,
    hideFrame: frameStyle === "none",
    hideHover: flagChar === "n" || flagChar === "x",
    disableClick: flagChar === "k" || flagChar === "x",
    width,
    height,
    offsetX,
    offsetY,
    subImages,
    displayName: stripped.slice(JUCF_HEADER_BYTES).replace(/^§r/i, ""),
  };
}
