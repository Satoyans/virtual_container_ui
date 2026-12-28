/**
 * @file layoutCodec.ts
 * @description
 * VirtualContainer のアイテム名（`nameTag`）へレイアウト・表示属性・テキスト・ホバー文言を
 * 埋め込むための 63 バイト固定長 ASCII ヘッダ v3 エンコーダ / デコーダ。
 *
 * RP 側の JSON UI（`RP/ui/virtual_container_ui.json`）が `nameTag` 先頭の固定長フィールドを
 * 文字列切り出し式で解析し、座標・サイズ・枠スタイル・背景画像・ラベル表示・クリック可否を制御する。
 */
/** 有効なカスタム UI ヘッダを示す先頭マーカー（2B）。 */
export const JUCF_HEADER_MARKER = "vc";
/** 固定長ヘッダ部のバイト長（UTF-8 ASCII 63B）。 */
export const JUCF_HEADER_BYTES = 63;
/** 旧標準プリセット用タイトル接頭辞（現在は JSON UI 側で `ignored: true`）。 */
export const JUCF_PRESET_PREFIX = "VCUI:legacy";
/** 旧インベントリ付きプリセット用タイトル接頭辞（現在は JSON UI 側で `ignored: true`）。 */
export const JUCF_PRESET_INV_PREFIX = "VCUI:legacy:inv";
/** 2D パン移動デモ用タイトル接頭辞。 */
export const JUCF_PRESET_PAN_PREFIX = "VCUI:custom:pan";
/** スキルツリー用タイトル接頭辞。 */
export const JUCF_PRESET_SKILL_PREFIX = "VCUI:custom:skill";
/** 自前描画透明キャンバス（`465×262`）の標準プリセット用タイトル接頭辞。 */
export const JUCF_PRESET_CUSTOM_PREFIX = "VCUI:custom";
/** `custom` 透明キャンバス + プレイヤーインベントリ表示用タイトル接頭辞。 */
export const JUCF_PRESET_CUSTOM_INV_PREFIX = "VCUI:custom:inv";
/** マッププリセット用タイトル接頭辞（`custom` 互換）。 */
export const JUCF_PRESET_MAP_PREFIX = "VCUI:custom:map";
/** 宝石ソケットプリセット用タイトル接頭辞（`custom` 互換・インベントリ＆素スロット 50..53 表示）。 */
export const JUCF_PRESET_GEM_PREFIX = "VCUI:custom:gem";
/** ガチャプリセット用タイトル接頭辞（`custom` 互換）。 */
export const JUCF_PRESET_GACHA_PREFIX = "VCUI:custom:gacha";
/** 非表示スロットを示すマーカー文字列（JSON UI の空文字保持対策として非空値を使う）。 */
export const JUCF_HIDDEN_MARKER = "vh";
/** `custom` 透明キャンバスの基準幅（px）。 */
export const CUSTOM_CANVAS_WIDTH = 465;
/** `custom` 透明キャンバスの基準高さ（px）。 */
export const CUSTOM_CANVAS_HEIGHT = 262;
/** パン画面ビューポートの幅（px）。 */
export const PAN_VIEWPORT_WIDTH = 318;
/** パン画面ビューポートの高さ（px）。 */
export const PAN_VIEWPORT_HEIGHT = 162;
/** パン画面内部キャンバスの幅（px）。 */
export const PAN_CANVAS_WIDTH = 640;
/** パン画面内部キャンバスの高さ（px）。 */
export const PAN_CANVAS_HEIGHT = 360;
/** 要素の既定幅（px）。 */
export const DEFAULT_SLOT_WIDTH = 18;
/** 要素の既定高さ（px）。 */
export const DEFAULT_SLOT_HEIGHT = 18;
/** 標準スロット背景テクスチャパス（拡張子なし）。 */
export const DEFAULT_CELL_TEXTURE = "textures/ui/cell_image";
/** 暗いスロット背景テクスチャパス（拡張子なし）。 */
export const DARK_CELL_TEXTURE = "textures/ui/cell_image_darkgrey";
const MASK_CHARS = ["a", "b", "c", "d", "e", "f", "g", "h"];
const STYLE_TO_CHAR = {
    default: "d",
    none: "n",
    gold: "g",
    green: "a",
    dark_dim: "x",
};
const CHAR_TO_STYLE = {
    d: "default",
    n: "none",
    g: "gold",
    a: "green",
    x: "dark_dim",
};
const EMPTY_SUB_IMAGE = "--   0   0   0   0";
function clampInt(value, min, max) {
    const rounded = Math.round(value);
    if (Number.isNaN(rounded)) {
        return min;
    }
    return Math.max(min, Math.min(max, rounded));
}
/** 数値を `-999..9999` の範囲で右詰め 4 桁文字列に整形する。 */
export function formatSigned4(value) {
    const clamped = clampInt(value, -999, 9999);
    return String(clamped).padStart(4, " ");
}
/** 数値を `1..9999` の範囲で右詰め 4 桁文字列に整形する。 */
export function formatSize4(value) {
    const clamped = clampInt(value, 1, 9999);
    return String(clamped).padStart(4, " ");
}
/** 数値を `0..999` の範囲で右詰め 3 桁文字列に整形する。 */
export function formatUint3(value) {
    const clamped = clampInt(value, 0, 999);
    return String(clamped).padStart(3, " ");
}
/** 文字列の UTF-8 バイト長を返す（JSON UI 側のバイト切り出し仕様に対応）。 */
export function utf8ByteLength(str) {
    let bytes = 0;
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        if (code <= 0x7f) {
            bytes += 1;
        }
        else if (code <= 0x7ff) {
            bytes += 2;
        }
        else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
            const next = str.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                bytes += 4;
                i += 1;
            }
            else {
                bytes += 3;
            }
        }
        else {
            bytes += 3;
        }
    }
    return bytes;
}
function sliceUtf8Bytes(str, startByte, endByte) {
    let curByte = 0;
    let result = "";
    const limit = endByte ?? Number.POSITIVE_INFINITY;
    for (let i = 0; i < str.length; i++) {
        const code = str.charCodeAt(i);
        let charLen = 1;
        let charText = str[i];
        if (code <= 0x7f) {
            charLen = 1;
        }
        else if (code <= 0x7ff) {
            charLen = 2;
        }
        else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
            const next = str.charCodeAt(i + 1);
            if (next >= 0xdc00 && next <= 0xdfff) {
                charLen = 4;
                charText = str.slice(i, i + 2);
                i += 1;
            }
            else {
                charLen = 3;
            }
        }
        else {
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
function normalizeTexId2(texId) {
    if (!texId) {
        return "--";
    }
    const cleaned = texId.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cleaned.length < 2) {
        return "--";
    }
    return cleaned.slice(0, 2);
}
function encodeSubImage(sub, gridCol, gridRow) {
    if (!sub) {
        return EMPTY_SUB_IMAGE;
    }
    const texId = normalizeTexId2(sub.texId);
    if (texId === "--") {
        return EMPTY_SUB_IMAGE;
    }
    return (texId +
        formatSize4(sub.width) +
        formatSize4(sub.height) +
        formatSigned4(sub.x - gridCol) +
        formatSigned4(sub.y - gridRow));
}
function decodeSubImage(raw) {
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
function resolvePanShift(origin) {
    let camX = 0;
    let camY = 0;
    if (origin === "top_left") {
        camX = 0;
        camY = 0;
    }
    else if (origin === "center") {
        camX = Math.round((PAN_CANVAS_WIDTH - PAN_VIEWPORT_WIDTH) / 2);
        camY = Math.round((PAN_CANVAS_HEIGHT - PAN_VIEWPORT_HEIGHT) / 2);
    }
    else if (origin === "bottom_right") {
        camX = PAN_CANVAS_WIDTH - PAN_VIEWPORT_WIDTH;
        camY = PAN_CANVAS_HEIGHT - PAN_VIEWPORT_HEIGHT;
    }
    else {
        camX = Math.round(origin.x);
        camY = Math.round(origin.y);
    }
    return { offX: -camX, offY: -camY };
}
/**
 * パン画面のタイトル文字列へ初期カメラ座標（シフト量 offX / offY 各 4 文字）を埋め込む。
 */
export function encodeJucfPanTitle(origin = "center", titleSuffix) {
    const { offX, offY } = resolvePanShift(origin);
    const displayTitle = titleSuffix ? `${JUCF_PRESET_PAN_PREFIX}:${titleSuffix}` : JUCF_PRESET_PAN_PREFIX;
    return `${JUCF_PRESET_PAN_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}
/**
 * スキルツリー画面のタイトル文字列へ初期カメラ座標（シフト量 offX / offY 各 4 文字）を埋め込む。
 */
export function encodeJucfSkillTitle(origin = "center", displayTitle = "スキルツリー") {
    const { offX, offY } = resolvePanShift(origin);
    return `${JUCF_PRESET_SKILL_PREFIX}${formatSigned4(offX)}${formatSigned4(offY)}${displayTitle}`;
}
/**
 * Minecraft Bedrock JSON UI の中央揃えレイアウト計算幅（px）を推定する。
 *
 * Smooth Japanese Font では実描画幅（全角 約 7px）より広いレイアウト幅（全角 約 9.6px）で
 * 描画開始 X 座標（`boxCenter - layoutWidth / 2`）および折り返し位置が計算されるため、
 * `textAlign: "left"` の左端合わせにはこのレイアウト幅を用いる。
 */
export function estimateMinecraftTextWidth(text) {
    if (!text) {
        return 0;
    }
    let maxLineWidth = 0;
    let lineWidth = 0;
    let bold = false;
    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === "§" && i + 1 < text.length) {
            const code = text[i + 1].toLowerCase();
            if (code === "l") {
                bold = true;
            }
            else if (code === "r" || /^[0-9a-g]$/.test(code)) {
                bold = false;
            }
            i += 1;
            continue;
        }
        if (ch === "\n") {
            if (lineWidth > maxLineWidth) {
                maxLineWidth = lineWidth;
            }
            lineWidth = 0;
            bold = false;
            continue;
        }
        const codePoint = ch.charCodeAt(0);
        let charWidth;
        if (codePoint <= 0x7f) {
            if (" ilI!.,:;'|".includes(ch)) {
                charWidth = 2.4;
            }
            else if ("()/-".includes(ch)) {
                charWidth = 3.0;
            }
            else if (ch >= "0" && ch <= "9") {
                // Bedrock の半角数字は 0..9 等幅
                charWidth = 3.8;
            }
            else if ("[]".includes(ch)) {
                charWidth = 4.2;
            }
            else if (ch >= "A" && ch <= "Z") {
                charWidth = 4.4;
            }
            else {
                charWidth = 3.8;
            }
        }
        else {
            // 全角文字：Bedrock JSON UI の中央揃え・改行計算におけるレイアウト幅（実測補正値）
            charWidth = 9.8;
        }
        if (bold) {
            charWidth += 1.4;
        }
        lineWidth += charWidth;
    }
    if (lineWidth > maxLineWidth) {
        maxLineWidth = lineWidth;
    }
    return maxLineWidth;
}
/**
 * `ItemStack.setLore` の 1 要素 50 文字上限に収まるよう分割する。
 * 50 文字以内であれば `\n` を含んだまま 1 要素にまとめ、要素間に Bedrock の
 * デフォルト装飾（`§5§o` 等）が自動挿入されてバイト長がズレるのを防ぐ。
 */
function splitLoreLines(text, maxChars = 50) {
    if (text.length <= maxChars) {
        return [text];
    }
    const out = [];
    let idx = 0;
    while (idx < text.length) {
        let end = Math.min(text.length, idx + maxChars);
        // 末尾が "§" 単体で切れるのを防ぐ
        if (end < text.length && text[end - 1] === "§") {
            end -= 1;
        }
        out.push(text.slice(idx, end));
        idx = end;
    }
    return out;
}
/**
 * `nameTag`（63B ヘッダ + テクスチャパス）と `lore`（ラベルテキスト + ホバーテキスト + 追加 lore）を生成する。
 *
 * - `item.nameTag`: `63B 固定長ヘッダ + field1(texturePath)` のみ（255 文字制限を回避）
 * - `item.setLore`: 前半に `labelText`（`len2` バイト・最大 999B）、後半に `hoverText` と `extraLore` を格納
 * - JSON UI 側で `#hover_text`（`nameTag + "\n" + lore`）から `lore` 部分を切り出し、
 *   ラベル表示（`text_label`）とホバーツールチップ（`custom_hover_text`）へ差し替える。
 */
export function encodeJucfItemPayload(displayName, layout, slotIndex = 0, extraLore) {
    const width = layout.width ?? DEFAULT_SLOT_WIDTH;
    const height = layout.height ?? DEFAULT_SLOT_HEIGHT;
    const gridCol = slotIndex % 9;
    const gridRow = Math.floor(slotIndex / 9);
    const offX = layout.x - gridCol;
    const offY = layout.y - gridRow;
    if (layout.rawSlot === true) {
        const nameTag = `${JUCF_HEADER_MARKER}` +
            `anr` +
            `${formatSize4(width)}` +
            `${formatSize4(height)}` +
            `${formatSigned4(offX)}` +
            `${formatSigned4(offY)}` +
            `${EMPTY_SUB_IMAGE}${EMPTY_SUB_IMAGE}` +
            `${formatUint3(0)}` +
            `${formatUint3(0)}`;
        return { nameTag, lore: [] };
    }
    const customTexturePath = layout.texturePath ?? (layout.mode === "image" ? displayName : "");
    const rawLabel = layout.labelText ?? (layout.mode === "text" ? displayName : "");
    const rawHover = layout.hoverText !== undefined
        ? layout.hoverText
        : layout.mode === "image"
            ? ""
            : displayName;
    const frameStyle = layout.frameStyle ?? (layout.hideFrame ? "none" : "default");
    const resolvedTexturePath = customTexturePath ||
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
    const labelLines = rawLabel.length > 0 ? splitLoreLines(`§r${rawLabel}`, 50) : [];
    const hoverHeadLines = !hideHover && rawHover.length > 0 ? splitLoreLines(`§r${rawHover}`, 50) : [];
    const extraLines = !hideHover && extraLore && extraLore.length > 0
        ? extraLore.flatMap((line) => splitLoreLines(line, 50))
        : [];
    const allLore = [...labelLines, ...hoverHeadLines, ...extraLines].slice(0, 20);
    const usedLabelLineCount = Math.min(labelLines.length, allLore.length);
    const labelJoined = allLore.slice(0, usedLabelLineCount).join("\n");
    const len1 = utf8ByteLength(field1);
    const len2 = utf8ByteLength(labelJoined);
    const nameTag = `${JUCF_HEADER_MARKER}` +
        `${maskChar}${styleChar}${flagChar}` +
        `${formatSize4(width)}` +
        `${formatSize4(height)}` +
        `${formatSigned4(offX)}` +
        `${formatSigned4(offY)}` +
        `${sub1}${sub2}` +
        `${formatUint3(len1)}` +
        `${formatUint3(len2)}` +
        `${field1}`;
    return { nameTag, lore: allLore };
}
/**
 * 63 バイト固定長 ASCII ヘッダ v3 + 可変長 3 フィールド（UTF-8 バイト長指定）を生成する。
 *
 * ```
 * [0..1]   "vc"     (2B: 有効マーカー)
 * [2]      mask     (1B: "a".."h" = bit0:item / bit1:image / bit2:text)
 * [3]      style    (1B: "d" 標準枠 / "n" 枠なし / "g" 金枠 / "a" 緑枠 / "x" 暗枠+くすみ)
 * [4]      flags    (1B: "h" クリック可+ホバー / "n" クリック可+ホバーなし / "k" クリック不可+ホバー / "x" クリック不可+ホバーなし / "r" 素のアイテムスロット)
 * [5..8]   sizeX    (4B: 幅)
 * [9..12]  sizeY    (4B: 高さ)
 * [13..16] offX     (4B: X座標・セル補正済)
 * [17..20] offY     (4B: Y座標・セル補正済)
 * [21..38] sub1     (18B: 付属画像1)
 * [39..56] sub2     (18B: 付属画像2)
 * [57..59] len1     (3B: field1 texturePath の UTF-8 バイト長 0..255)
 * [60..62] len2     (3B: field2 labelText(§r込み) の UTF-8 バイト長 0..255)
 * [63..]   body     (field1 + field2 + field3(hoverText、空でなければ§r付き))
 * ```
 */
export function encodeJucfItemName(displayName, layout, slotIndex = 0) {
    const width = layout.width ?? DEFAULT_SLOT_WIDTH;
    const height = layout.height ?? DEFAULT_SLOT_HEIGHT;
    const gridCol = slotIndex % 9;
    const gridRow = Math.floor(slotIndex / 9);
    const offX = layout.x - gridCol;
    const offY = layout.y - gridRow;
    if (layout.rawSlot === true) {
        return (`${JUCF_HEADER_MARKER}` +
            `anr` +
            `${formatSize4(width)}` +
            `${formatSize4(height)}` +
            `${formatSigned4(offX)}` +
            `${formatSigned4(offY)}` +
            `${EMPTY_SUB_IMAGE}${EMPTY_SUB_IMAGE}` +
            `${formatUint3(0)}` +
            `${formatUint3(0)}`);
    }
    const customTexturePath = layout.texturePath ?? (layout.mode === "image" ? displayName : "");
    const rawLabel = layout.labelText ?? (layout.mode === "text" ? displayName : "");
    const rawHover = layout.hoverText !== undefined
        ? layout.hoverText
        : layout.mode === "image"
            ? ""
            : displayName;
    const frameStyle = layout.frameStyle ?? (layout.hideFrame ? "none" : "default");
    const resolvedTexturePath = customTexturePath ||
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
    return (`${JUCF_HEADER_MARKER}` +
        `${maskChar}${styleChar}${flagChar}` +
        `${formatSize4(width)}` +
        `${formatSize4(height)}` +
        `${formatSigned4(offX)}` +
        `${formatSigned4(offY)}` +
        `${sub1}${sub2}` +
        `${formatUint3(len1)}` +
        `${formatUint3(len2)}` +
        `${field1}${field2}${field3}`);
}
function stripLeadingFormatCodes(text) {
    return text.replace(/^(?:§[0-9a-fk-or])+/i, "");
}
function inferDisplayMode(showItem, showImage, showText) {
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
/** 文字列が有効な 63 バイト v3 ヘッダで始まっているか判定する。 */
export function hasJucfHeader(text) {
    if (!text) {
        return false;
    }
    const stripped = stripLeadingFormatCodes(text);
    return stripped.length >= JUCF_HEADER_BYTES && stripped.startsWith(JUCF_HEADER_MARKER);
}
/** ヘッダを除去して表示名のみを返す（非ヘッダ文字列はそのまま返す）。 */
export function stripJucfHeader(text) {
    if (!text) {
        return "";
    }
    const decoded = decodeJucfHeader(text);
    if (!decoded) {
        return text;
    }
    return decoded.displayName;
}
/** ヘッダ付き文字列を解析して `DecodedJucfHeader` を返す。無効な場合は `undefined`。 */
export function decodeJucfHeader(text) {
    if (!text) {
        return undefined;
    }
    const stripped = stripLeadingFormatCodes(text);
    if (stripped.length < JUCF_HEADER_BYTES || !stripped.startsWith(JUCF_HEADER_MARKER)) {
        return undefined;
    }
    const maskIndex = MASK_CHARS.indexOf(stripped[2]);
    const frameStyle = CHAR_TO_STYLE[stripped[3]];
    const flagChar = stripped[4];
    if (maskIndex < 0 ||
        !frameStyle ||
        (flagChar !== "h" &&
            flagChar !== "n" &&
            flagChar !== "k" &&
            flagChar !== "x" &&
            flagChar !== "r")) {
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
    const subImages = [];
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
        rawSlot: flagChar === "r",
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
