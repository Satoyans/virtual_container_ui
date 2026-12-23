export const JUCF_HEADER_MARKER = "vc";
export const JUCF_HEADER_BYTES = 63;
export const JUCF_PRESET_PREFIX = "vc_ui:jucf";
export const JUCF_PRESET_INV_PREFIX = "vc_ui:jucf:inv";
export const JUCF_PRESET_PAN_PREFIX = "vc_ui:jucf:pan";
export const JUCF_PRESET_SKILL_PREFIX = "vc_ui:jucf:skill";
export const JUCF_PRESET_JUCF2_PREFIX = "vc_ui:jucf2";
export const JUCF_PRESET_MAP_PREFIX = "vc_ui:jucf2:map";
export const JUCF_PRESET_GEM_PREFIX = "vc_ui:jucf2:gem";
export const JUCF_PRESET_GACHA_PREFIX = "vc_ui:jucf2:gacha";
export const JUCF_HIDDEN_MARKER = "vh";

export const JUCF2_CANVAS_WIDTH = 465;
export const JUCF2_CANVAS_HEIGHT = 262;

export const PAN_VIEWPORT_WIDTH = 318;
export const PAN_VIEWPORT_HEIGHT = 162;
export const PAN_CANVAS_WIDTH = 640;
export const PAN_CANVAS_HEIGHT = 360;

export const DEFAULT_SLOT_WIDTH = 18;
export const DEFAULT_SLOT_HEIGHT = 18;
export const DEFAULT_CELL_TEXTURE = "textures/ui/cell_image";
export const DARK_CELL_TEXTURE = "textures/ui/cell_image_darkgrey";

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
  showItem?: boolean;
  texturePath?: string;
  labelText?: string;
  hoverText?: string;
  frameStyle?: JucfFrameStyle;
  hideFrame?: boolean;
  hideHover?: boolean;
  disableClick?: boolean;
  subImages?: JucfSubImage[];
}

export interface DecodedJucfHeader {
  mode: JucfDisplayMode;
  showItem: boolean;
  showImage: boolean;
  showText: boolean;
  frameStyle: JucfFrameStyle;
  hideFrame: boolean;
  hideHover: boolean;
  disableClick: boolean;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  subImages: JucfSubImage[];
  texturePath: string;
  labelText: string;
  hoverText: string;
  displayName: string;
}

const MASK_CHARS = ["a", "b", "c", "d", "e", "f", "g", "h"] as const;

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

export function formatUint3(value: number): string {
  const clamped = clampInt(value, 0, 255);
  return String(clamped).padStart(3, " ");
}

export function utf8ByteLength(str: string): number {
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code <= 0x7f) {
      bytes += 1;
    } else if (code <= 0x7ff) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        i += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
}

function sliceUtf8Bytes(str: string, startByte: number, endByte?: number): string {
  let curByte = 0;
  let result = "";
  const limit = endByte ?? Number.POSITIVE_INFINITY;

  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    let charLen = 1;
    let charText = str[i];

    if (code <= 0x7f) {
      charLen = 1;
    } else if (code <= 0x7ff) {
      charLen = 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      const next = str.charCodeAt(i + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        charLen = 4;
        charText = str.slice(i, i + 2);
        i += 1;
      } else {
        charLen = 3;
      }
    } else {
      charLen = 3;
    }

    const nextByte = curByte + charLen;
    if (curByte >= startByte && nextByte <= limit) {
      result += charText;
    }
    curByte = nextByte;
    if (curByte >= limit) {
      break;
    }
  }
  return result;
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
 */
export function encodeJucfPanTitle(origin: JucfPanOrigin = "center", titleSuffix?: string): string {
  const { offX, offY } = resolvePanShift(origin);
  const displayTitle = titleSuffix ? `${JUCF_PRESET_PAN_PREFIX}:${titleSuffix}` : JUCF_PRESET_PAN_PREFIX;

  return `${JUCF_PRESET_PAN_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}

/**
 * スキルツリー画面のタイトル文字列へ初期カメラ座標（キャンバスシフト量 offX / offY 各 4 文字）を埋め込む。
 */
export function encodeJucfSkillTitle(
  origin: JucfPanOrigin = "center",
  displayTitle = "スキルツリー"
): string {
  const { offX, offY } = resolvePanShift(origin);
  return `${JUCF_PRESET_SKILL_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}

/**
 * 63 バイト固定長 ASCII ヘッダ v3 + 可変長 3 フィールド（UTF-8 バイト長指定）を生成する。
 *
 * [0..1]   "vc"     (2B: 有効マーカー)
 * [2]      mask     (1B: "a".."h" = bit0:item / bit1:image / bit2:text)
 * [3]      style    (1B: "d" 標準枠 / "n" 枠なし / "g" 金枠 / "a" 緑枠 / "x" 暗枠+くすみ)
 * [4]      flags    (1B: "h" クリック可+ホバー / "n" クリック可+ホバーなし / "k" クリック不可+ホバー / "x" クリック不可+ホバーなし)
 * [5..8]   sizeX    (4B: 幅)
 * [9..12]  sizeY    (4B: 高さ)
 * [13..16] offX     (4B: X座標・セル補正済)
 * [17..20] offY     (4B: Y座標・セル補正済)
 * [21..38] sub1     (18B: 付属画像1)
 * [39..56] sub2     (18B: 付属画像2)
 * [57..59] len1     (3B: field1 texturePath の UTF-8 バイト長 0..255)
 * [60..62] len2     (3B: field2 labelText(§r込み) の UTF-8 バイト長 0..255)
 * [63..]   body     (field1 + field2 + field3(hoverText、空でなければ§r付き))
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

  const customTexturePath = layout.texturePath ?? (layout.mode === "image" ? displayName : "");
  const rawLabel = layout.labelText ?? (layout.mode === "text" ? displayName : "");
  const rawHover =
    layout.hoverText !== undefined
      ? layout.hoverText
      : layout.mode === "image"
        ? ""
        : displayName;

  const frameStyle: JucfFrameStyle =
    layout.frameStyle ?? (layout.hideFrame ? "none" : "default");
  const resolvedTexturePath =
    customTexturePath ||
    (frameStyle === "dark_dim"
      ? DARK_CELL_TEXTURE
      : frameStyle === "none"
        ? ""
        : DEFAULT_CELL_TEXTURE);

  const showItem = layout.showItem ?? (layout.mode ? layout.mode === "item" : true);
  const showImage = resolvedTexturePath.length > 0;
  const showText = rawLabel.length > 0;

  const maskBits = (showItem ? 1 : 0) + (showImage ? 2 : 0) + (showText ? 4 : 0);
  const maskChar = MASK_CHARS[maskBits];

  const hideHover = layout.hideHover ?? (layout.mode === "image" && layout.hoverText === undefined);
  const disableClick = layout.disableClick ?? false;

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

  const field1 = resolvedTexturePath;
  const field2 = rawLabel.length > 0 ? `§r${rawLabel}` : "";
  const field3 = rawHover.length > 0 ? `§r${rawHover}` : "";
  const len1 = utf8ByteLength(field1);
  const len2 = utf8ByteLength(field2);

  return (
    `${JUCF_HEADER_MARKER}` +
    `${maskChar}${styleChar}${flagChar}` +
    `${formatSize4(width)}` +
    `${formatSize4(height)}` +
    `${formatSigned4(offX)}` +
    `${formatSigned4(offY)}` +
    `${sub1}${sub2}` +
    `${formatUint3(len1)}` +
    `${formatUint3(len2)}` +
    `${field1}${field2}${field3}`
  );
}

function stripLeadingFormatCodes(text: string): string {
  return text.replace(/^(?:§[0-9a-fk-or])+/i, "");
}

function inferDisplayMode(showItem: boolean, showImage: boolean, showText: boolean): JucfDisplayMode {
  if (showItem) {
    return "item";
  }
  if (showText) {
    return "text";
  }
  if (showImage) {
    return "image";
  }
  return "hitbox";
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
  const decoded = decodeJucfHeader(text);
  if (!decoded) {
    return text;
  }
  return decoded.displayName;
}

export function decodeJucfHeader(text?: string): DecodedJucfHeader | undefined {
  if (!text) {
    return undefined;
  }
  const stripped = stripLeadingFormatCodes(text);
  if (stripped.length < JUCF_HEADER_BYTES || !stripped.startsWith(JUCF_HEADER_MARKER)) {
    return undefined;
  }

  const maskIndex = MASK_CHARS.indexOf(stripped[2] as (typeof MASK_CHARS)[number]);
  const frameStyle = CHAR_TO_STYLE[stripped[3]];
  const flagChar = stripped[4];
  if (
    maskIndex < 0 ||
    !frameStyle ||
    (flagChar !== "h" && flagChar !== "n" && flagChar !== "k" && flagChar !== "x")
  ) {
    return undefined;
  }

  const width = Number(stripped.slice(5, 9).trim());
  const height = Number(stripped.slice(9, 13).trim());
  const offsetX = Number(stripped.slice(13, 17).trim());
  const offsetY = Number(stripped.slice(17, 21).trim());
  const len1 = Number(stripped.slice(57, 60).trim());
  const len2 = Number(stripped.slice(60, 63).trim());
  if ([width, height, offsetX, offsetY, len1, len2].some((n) => Number.isNaN(n))) {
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

  const body = stripped.slice(JUCF_HEADER_BYTES);
  const texturePath = len1 > 0 ? sliceUtf8Bytes(body, 0, len1) : "";
  const rawField2 = len2 > 0 ? sliceUtf8Bytes(body, len1, len1 + len2) : "";
  const rawField3 = sliceUtf8Bytes(body, len1 + len2);
  const labelText = rawField2.replace(/^§r/i, "");
  const hoverText = rawField3.replace(/^§r/i, "");

  const showItem = (maskIndex & 1) !== 0;
  const showImage = (maskIndex & 2) !== 0;
  const showText = (maskIndex & 4) !== 0;
  const mode = inferDisplayMode(showItem, showImage, showText);
  const displayName = hoverText || labelText || texturePath;

  return {
    mode,
    showItem,
    showImage,
    showText,
    frameStyle,
    hideFrame: frameStyle === "none",
    hideHover: flagChar === "n" || flagChar === "x",
    disableClick: flagChar === "k" || flagChar === "x",
    width,
    height,
    offsetX,
    offsetY,
    subImages,
    texturePath,
    labelText,
    hoverText,
    displayName,
  };
}
