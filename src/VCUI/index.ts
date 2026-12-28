/**
 * @file index.ts
 * @description
 * `virtual_container_ui` コアライブラリの公開エントリポイント。
 * 利用側の Script からは `"./VCUI/index"`（別ディレクトリからは `"../VCUI/index"`）を import する。
 *
 * @remarks
 * Bedrock の Script API（ESM）ではディレクトリ省略形 import（`"./VCUI"`）が解決されないため、
 * 必ず `/index` まで明示すること。
 */

export {
  JUCF_CANVAS_SLOTS,
  JUCF_DEFAULT_VIEWPORT_HEIGHT,
  JUCF_DEFAULT_VIEWPORT_WIDTH,
  JUCF_DEFAULT_ZOOM_STEPS,
  JUCF_HUD_SLOT_START,
  JUCF_ZOOM_IN_SLOT,
  JUCF_ZOOM_LABEL_SLOT,
  JUCF_ZOOM_OUT_SLOT,
  JucfContainer,
  registerJucfContainerEvents,
  returnItemToPlayer,
} from "./jucfContainer";

export type {
  JucfBackgroundOptions,
  JucfButtonOptions,
  JucfClickContext,
  JucfContainerOptions,
  JucfDisplayMode,
  JucfElementOptions,
  JucfFrameStyle,
  JucfLabelOptions,
  JucfPanOrigin,
  JucfPreset,
  JucfRawSlotOptions,
  JucfSubImage,
  JucfTextAlign,
  JucfZoomOptions,
} from "./jucfContainer";

export {
  CUSTOM_CANVAS_HEIGHT,
  CUSTOM_CANVAS_WIDTH,
  DARK_CELL_TEXTURE,
  DEFAULT_CELL_TEXTURE,
  DEFAULT_SLOT_HEIGHT,
  DEFAULT_SLOT_WIDTH,
  JUCF_HEADER_BYTES,
  JUCF_HEADER_MARKER,
  JUCF_HIDDEN_MARKER,
  JUCF_PRESET_CUSTOM_INV_PREFIX,
  JUCF_PRESET_CUSTOM_PREFIX,
  JUCF_PRESET_GACHA_PREFIX,
  JUCF_PRESET_GEM_PREFIX,
  JUCF_PRESET_INV_PREFIX,
  JUCF_PRESET_MAP_PREFIX,
  JUCF_PRESET_PAN_PREFIX,
  JUCF_PRESET_PREFIX,
  JUCF_PRESET_SKILL_PREFIX,
  PAN_CANVAS_HEIGHT,
  PAN_CANVAS_WIDTH,
  PAN_VIEWPORT_HEIGHT,
  PAN_VIEWPORT_WIDTH,
  decodeJucfHeader,
  encodeJucfItemName,
  encodeJucfItemPayload,
  encodeJucfPanTitle,
  encodeJucfSkillTitle,
  estimateMinecraftTextWidth,
  formatSigned4,
  formatSize4,
  formatUint3,
  hasJucfHeader,
  stripJucfHeader,
  utf8ByteLength,
} from "./layoutCodec";

export type {
  DecodedJucfHeader,
  JucfSlotLayout,
} from "./layoutCodec";
