export const JUCF_HEADER_MARKER = "vc";
export const JUCF_HEADER_BYTES = 20;
export const JUCF_PRESET_PREFIX = "vc_ui:jucf";
export const JUCF_PRESET_INV_PREFIX = "vc_ui:jucf:inv";

export const DEFAULT_SLOT_WIDTH = 18;
export const DEFAULT_SLOT_HEIGHT = 18;

export interface JucfSlotLayout {
  x: number;
  y: number;
  width?: number;
  height?: number;
  hideFrame?: boolean;
}

export interface DecodedJucfHeader {
  flags: string;
  hideFrame: boolean;
  width: number;
  height: number;
  offsetX: number;
  offsetY: number;
  displayName: string;
}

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

/**
 * 20 バイト固定長 ASCII ヘッダ + §r + 表示名 を生成する。
 *
 * [0..1]   "vc"   (2B: 有効マーカー)
 * [2..3]   flags  (2B: byte2="0" 予約, byte3="0" 枠表示 / "1" 枠非表示)
 * [4..7]   sizeX  (4B: 半角スペース左詰め整数)
 * [8..11]  sizeY  (4B: 半角スペース左詰め整数)
 * [12..15] offX   (4B: 半角スペース左詰め符号付整数)
 * [16..19] offY   (4B: 半角スペース左詰め符号付整数)
 * [20..]   §r + displayName
 *
 * grid_dimensions: [9, 3] / [9, 6] の各セル(size: [1, 1])の原点ズレを
 * slotIndex から自動補正する。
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
  const flags = layout.hideFrame ? "01" : "00";

  return (
    `${JUCF_HEADER_MARKER}` +
    `${flags}` +
    `${formatSize4(width)}` +
    `${formatSize4(height)}` +
    `${formatSigned4(offX)}` +
    `${formatSigned4(offY)}` +
    `§r${displayName}`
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

  const flags = stripped.slice(2, 4);
  const width = Number(stripped.slice(4, 8).trim());
  const height = Number(stripped.slice(8, 12).trim());
  const offsetX = Number(stripped.slice(12, 16).trim());
  const offsetY = Number(stripped.slice(16, 20).trim());

  if ([width, height, offsetX, offsetY].some((n) => Number.isNaN(n))) {
    return undefined;
  }

  return {
    flags,
    hideFrame: flags[1] === "1",
    width,
    height,
    offsetX,
    offsetY,
    displayName: stripped.slice(JUCF_HEADER_BYTES).replace(/^§r/i, ""),
  };
}
