/**
 * @file jucfContainer.ts
 * @description
 * Minecraft Bedrock `VirtualContainer` と JSON UI を組み合わせて、
 * 任意座標・サイズ・テクスチャ・ラベル・ボタン・ズーム・タッチ 2 段階タップ制御を
 * 扱うための高レベル UI クラス `JucfContainer`。
 *
 * @example
 * ```ts
 * import { JucfContainer } from "./VCUI/index";
 *
 * const ui = new JucfContainer({ preset: "custom" });
 * ui.setBackground(0, { x: 16, y: 24, width: 200, height: 120, texturePath: "textures/ui/dialog_background_opaque" })
 *   .setLabel(1, { x: 24, y: 32, width: 184, height: 14, labelText: "§eカスタムメニュー" })
 *   .setButton(2, {
 *     x: 24,
 *     y: 56,
 *     width: 120,
 *     height: 22,
 *     labelText: "§a実行する",
 *     onClick: ({ player }) => player.sendMessage("クリックしました"),
 *   })
 *   .open(player);
 * ```
 */

import {
  InputMode,
  ItemStack,
  Player,
  VirtualContainer,
  VirtualContainerItemChangeAfterEvent,
  VirtualContainerOpenError,
  system,
  world,
} from "@minecraft/server";
import {
  CUSTOM_CANVAS_HEIGHT,
  CUSTOM_CANVAS_WIDTH,
  DEFAULT_SLOT_HEIGHT,
  DEFAULT_SLOT_WIDTH,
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
  JucfDisplayMode,
  JucfFrameStyle,
  JucfPanOrigin,
  JucfSubImage,
  JucfTextAlign,
  encodeJucfItemName,
  encodeJucfItemPayload,
  encodeJucfPanTitle,
  encodeJucfSkillTitle,
  estimateMinecraftTextWidth,
  hasJucfHeader,
} from "./layoutCodec";

export type { JucfDisplayMode, JucfFrameStyle, JucfPanOrigin, JucfSubImage, JucfTextAlign };

/**
 * 利用する JSON UI プリセット種別。
 * - `"custom"`: 推奨（既定）。`465×262` の透明キャンバス（`showInventory: true` で下部インベントリも表示可能）
 * - `"pan"`: 2D ドラッグ移動対応の `640×360` キャンバス
 * - `"skill"`: 2D ドラッグ移動＋ヘッダズーム枠対応のスキルツリー用キャンバス
 * - `"map"` / `"gem"` / `"gacha"`: `custom` 互換のサンプルプリセット用識別子
 * - `"default"` / `"inv"`: 旧プリセット（JSON UI 側で `ignored: true`）
 */
export type JucfPreset =
  | "custom"
  | "default"
  | "inv"
  | "pan"
  | "skill"
  | "map"
  | "gem"
  | "gacha";

/** クリックコールバックへ渡されるコンテキスト。 */
export interface JucfClickContext {
  /** クリックしたプレイヤー。 */
  player: Player;
  /** 論理スロット番号。 */
  slot: number;
  /** 対象の `JucfContainer` インスタンス。 */
  ui: JucfContainer;
  /** クリック時点の要素定義。 */
  element: JucfElementOptions;
}

/** 通常プリセットでキャンバス領域に割り当てるスロット数。 */
export const JUCF_CANVAS_SLOTS = 51;
/** ヘッダ固定 HUD スロットの開始番号。 */
export const JUCF_HUD_SLOT_START = 51;
/** 汎用ズーム縮小ボタンの論理スロット番号。 */
export const JUCF_ZOOM_OUT_SLOT = 51;
/** 汎用ズーム倍率表示／リセットボタンの論理スロット番号。 */
export const JUCF_ZOOM_LABEL_SLOT = 52;
/** 汎用ズーム拡大ボタンの論理スロット番号。 */
export const JUCF_ZOOM_IN_SLOT = 53;
/** 標準ビューポート幅（px）。 */
export const JUCF_DEFAULT_VIEWPORT_WIDTH = 318;
/** 標準ビューポート高さ（px）。 */
export const JUCF_DEFAULT_VIEWPORT_HEIGHT = 162;
/** 既定のズーム倍率段階。 */
export const JUCF_DEFAULT_ZOOM_STEPS = [0.5, 0.75, 1.0, 1.35] as const;

/** ズーム機能の設定。 */
export interface JucfZoomOptions {
  /** 選択できる倍率の配列（正の数）。 */
  steps?: readonly number[];
  /** 初期倍率インデックス。省略時は `1.0` に近い要素を自動選択。 */
  defaultIndex?: number;
  /** 拡縮の中心座標（px）。 */
  center?: { x: number; y: number };
  /** 既定ヘッダの `- / 倍率 / +` ボタンを自動描画するか。 */
  showHeaderControls?: boolean;
}

interface ResolvedZoomConfig {
  steps: readonly number[];
  defaultIndex: number;
  center: { x: number; y: number };
  showHeaderControls: boolean;
}

/**
 * UI 要素 1 件分の配置・表示・操作オプション。
 */
export interface JucfElementOptions {
  /** 描画／保持に使うアイテム ID（省略時は `"minecraft:paper"`）。 */
  itemId?: string;
  /**
   * 既存の `ItemStack` をクローンして描画する。
   * エンチャント光・染色・装飾・既存 Lore を保ったまま表示したい場合に利用する。
   */
  itemStack?: ItemStack;
  /** キャンバス基準の左上 X 座標（px）。 */
  x: number;
  /** キャンバス基準の左上 Y 座標（px）。 */
  y: number;
  /** 要素の幅（px）。省略時は `18`。 */
  width?: number;
  /** 要素の高さ（px）。省略時は `18`。 */
  height?: number;
  /** 主な表示モード。 */
  mode?: JucfDisplayMode;
  /** アイテムアイコンを描画するか。 */
  showItem?: boolean;
  /** 背景画像のテクスチャパス（拡張子なし）。 */
  texturePath?: string;
  /** 要素上に重ねて描画するラベル文字列。 */
  labelText?: string;
  /**
   * ラベルの水平揃え指定（既定 `"center"`）。
   * `"left"` / `"right"` 指定時、枠・背景なしのテキスト要素であれば推定文字幅から
   * 描画用 `x` / `width` を自動逆算して指定位置へ揃える。
   */
  textAlign?: JucfTextAlign;
  /** ホバー時にツールチップとして表示するタイトル文字列。 */
  hoverText?: string;
  /** 枠のビジュアルスタイル。 */
  frameStyle?: JucfFrameStyle;
  /** `true` で枠なし。 */
  hideFrame?: boolean;
  /** `true` でホバー表示を無効化。 */
  hideHover?: boolean;
  /** `true` でクリック判定を無効化。 */
  disableClick?: boolean;
  /**
   * タッチ操作（`InputMode.Touch`）時の挙動制御。
   * - `true`: 1 タップ目で即座に `onClick` を実行（閉じる・確定ボタン等向け）
   * - 省略 / `false`: 1 タップ目は選択（ホバー確認）、同じ要素への連続タップで `onClick` を実行
   */
  touchSingleTap?: boolean;
  /** 付属サブ画像（最大 2 件・矩形ライン描画等）。 */
  subImages?: JucfSubImage[];
  /** `true` でズーム倍率変更の影響を受けない固定配置にする。 */
  fixed?: boolean;
  /** `mode: "text"` 時の既定ラベル／ホバー名として使われる文字列。 */
  name?: string;
  /** ツールチップに表示する説明行。 */
  lore?: string[];
  /** 表示するスタック個数。 */
  amount?: number;
  /** `true`（既定）の場合、プレイヤーが要素を取り出したり置いたりできないよう保護する。 */
  preventTake?: boolean;
  /** クリック時に呼び出されるコールバック。 */
  onClick?: (ctx: JucfClickContext) => void;
}

/** `setButton` 用のオプション（`labelText` を必須とし、クリック向け既定値を適用）。 */
export interface JucfButtonOptions
  extends Omit<JucfElementOptions, "mode" | "disableClick"> {
  /** ボタンに表示するラベル文字列。 */
  labelText: string;
}

/** `setLabel` 用のオプション（クリック不可のテキスト表示向け）。 */
export interface JucfLabelOptions
  extends Omit<JucfElementOptions, "mode" | "disableClick" | "onClick"> {
  /** 表示するテキスト文字列。 */
  labelText: string;
}

/** `setBackground` 用のオプション（クリック不可・ホバー無しの画像向け）。 */
export interface JucfBackgroundOptions
  extends Omit<JucfElementOptions, "mode" | "name" | "disableClick" | "hideHover" | "onClick"> {
  /** 描画するテクスチャパス（拡張子なし）。 */
  texturePath: string;
}

/** 素のアイテムスロット配置オプション。 */
export interface JucfRawSlotOptions {
  /** キャンバス基準の左上 X 座標（px）。 */
  x: number;
  /** キャンバス基準の左上 Y 座標（px）。 */
  y: number;
  /** スロット幅（px）。省略時は `18`。 */
  width?: number;
  /** スロット高さ（px）。省略時は `18`。 */
  height?: number;
  /** 初期表示するアイテム。 */
  item?: ItemStack;
}

/** `JucfContainer` の生成オプション。 */
export interface JucfContainerOptions {
  /** 内部コンテナのスロット数（`1..54`）。`custom` 系は既定 `54`。 */
  size?: number;
  /** タイトル末尾へ付与する任意の識別子。 */
  titleSuffix?: string;
  /**
   * `true` でプレイヤーインベントリを同時表示する。
   * `preset: "custom"`（または省略時）は `VCUI:custom:inv` タイトルが自動で選ばれる。
   */
  showInventory?: boolean;
  /** 使用する JSON UI プリセット。省略時は `"custom"`。 */
  preset?: JucfPreset;
  /** `pan` / `skill` プリセットの初期カメラ位置。 */
  panOrigin?: JucfPanOrigin;
  /** ズーム機能の有効化および設定。 */
  zoom?: boolean | JucfZoomOptions;
  /**
   * `true`（既定）の場合、`open()` 時に未使用の物理キャンバススロットへ `"vh"` マーカーを自動補完する。
   * 再オープン時に退避先スロット（53, 52 等）へ前回の姿が残るのを防ぐために使用する。
   */
  clearUnusedSlotsOnOpen?: boolean;
  /** 初回 `open()` 時に素スロットの仮ヘッダをキャッシュへ定着させる待機 tick 数（既定 `20`（約 1 秒））。 */
  rawSlotBakeTicks?: number;
  /** 管理外スロット（素のアイテムスロット等）が変化した際のコールバック。 */
  onRawSlotChange?: (event: VirtualContainerItemChangeAfterEvent, ui: JucfContainer) => void;
  /** プレイヤーがコンテナを閉じた際のコールバック。 */
  onClose?: (player: Player, ui: JucfContainer) => void;
}

function isCustomCanvasPreset(preset: JucfPreset): boolean {
  return (
    preset === "custom" ||
    preset === "map" ||
    preset === "gem" ||
    preset === "gacha"
  );
}

function resolveZoomConfig(
  zoom?: boolean | JucfZoomOptions,
  preset: JucfPreset = "default"
): ResolvedZoomConfig | undefined {
  if (!zoom) {
    return undefined;
  }
  const opts: JucfZoomOptions = zoom === true ? {} : zoom;
  const filteredSteps = opts.steps
    ? opts.steps.filter((s) => typeof s === "number" && Number.isFinite(s) && s > 0)
    : [];
  const steps: readonly number[] =
    filteredSteps.length > 0 ? filteredSteps : JUCF_DEFAULT_ZOOM_STEPS;

  let defaultIndex = 0;
  if (typeof opts.defaultIndex === "number" && Number.isFinite(opts.defaultIndex)) {
    defaultIndex = Math.max(0, Math.min(steps.length - 1, Math.trunc(opts.defaultIndex)));
  } else {
    let bestDiff = Math.abs(steps[0] - 1.0);
    for (let i = 1; i < steps.length; i++) {
      const diff = Math.abs(steps[i] - 1.0);
      if (diff < bestDiff) {
        bestDiff = diff;
        defaultIndex = i;
      }
    }
  }

  const defaultCenter = isCustomCanvasPreset(preset)
    ? {
        x: Math.round(CUSTOM_CANVAS_WIDTH / 2),
        y: Math.round(CUSTOM_CANVAS_HEIGHT / 2),
      }
    : {
        x: Math.round(JUCF_DEFAULT_VIEWPORT_WIDTH / 2),
        y: Math.round(JUCF_DEFAULT_VIEWPORT_HEIGHT / 2),
      };

  return {
    steps,
    defaultIndex,
    center: opts.center ?? defaultCenter,
    showHeaderControls: opts.showHeaderControls ?? !isCustomCanvasPreset(preset),
  };
}

const activeContainers = new Map<VirtualContainer, JucfContainer>();
let eventsRegistered = false;

function buildItemStack(slot: number, element: JucfElementOptions): ItemStack {
  const item = element.itemStack
    ? element.itemStack.clone()
    : new ItemStack(element.itemId ?? "minecraft:paper", element.amount ?? 1);
  if (element.itemStack && element.amount !== undefined) {
    item.amount = element.amount;
  }
  const frameStyle =
    element.frameStyle ??
    (element.hideFrame ? "none" : element.texturePath ? "none" : undefined);
  const inheritedLore = element.lore ?? (element.itemStack ? item.getLore() : undefined);

  let resolvedX = element.x;
  let resolvedWidth = element.width ?? DEFAULT_SLOT_WIDTH;
  const resolvedLabel = element.labelText ?? (element.mode === "text" ? element.name ?? "" : "");
  const isPlainTextOnly =
    (frameStyle === "none" || element.hideFrame === true) &&
    !element.texturePath &&
    element.showItem !== true;

  if (
    isPlainTextOnly &&
    resolvedLabel.length > 0 &&
    (element.textAlign === "left" || element.textAlign === "right")
  ) {
    const layoutWidth = estimateMinecraftTextWidth(resolvedLabel);
    const safeWidth = Math.max(12, Math.ceil(layoutWidth * 1.15) + 10);
    if (element.textAlign === "left") {
      resolvedX = Math.round(element.x + layoutWidth / 2 - safeWidth / 2);
    } else {
      resolvedX = Math.round(element.x + resolvedWidth - layoutWidth / 2 - safeWidth / 2);
    }
    resolvedWidth = safeWidth;
  }

  const payload = encodeJucfItemPayload(
    element.name ?? "",
    {
      x: resolvedX,
      y: element.y,
      width: resolvedWidth,
      height: element.height ?? DEFAULT_SLOT_HEIGHT,
      mode: element.mode ?? (element.showItem === undefined ? "item" : undefined),
      showItem: element.showItem,
      texturePath: element.texturePath,
      labelText: element.labelText,
      hoverText: element.hoverText,
      frameStyle,
      hideFrame: element.hideFrame ?? false,
      hideHover: element.hideHover,
      disableClick: element.disableClick ?? false,
      subImages: element.subImages,
    },
    slot,
    inheritedLore
  );
  item.nameTag = payload.nameTag;
  if (payload.lore.length > 0) {
    item.setLore(payload.lore);
  } else if (element.itemStack) {
    item.setLore([]);
  }
  return item;
}

function isManagedJucfItemName(nameTag?: string): boolean {
  return nameTag === JUCF_HIDDEN_MARKER || hasJucfHeader(nameTag);
}

function isTouchInput(player: Player): boolean {
  try {
    return player.inputInfo.lastInputModeUsed === InputMode.Touch;
  } catch {
    return false;
  }
}

function purgeJucfItemsFromPlayer(player: Player): void {
  if (!player.isValid) {
    return;
  }

  const cursor = player.getComponent("minecraft:cursor_inventory");
  if (cursor?.item && isManagedJucfItemName(cursor.item.nameTag)) {
    cursor.clear();
  }

  const inv = player.getComponent("minecraft:inventory")?.container;
  if (inv) {
    for (let i = 0; i < inv.size; i++) {
      const item = inv.getItem(i);
      if (item && isManagedJucfItemName(item.nameTag)) {
        inv.setItem(i, undefined);
      }
    }
  }

  const nearbyItems = player.dimension.getEntities({
    type: "minecraft:item",
    location: player.location,
    maxDistance: 8,
  });
  for (const entity of nearbyItems) {
    const itemComp = entity.getComponent("minecraft:item");
    if (itemComp && isManagedJucfItemName(itemComp.itemStack.nameTag)) {
      entity.remove();
    }
  }
}

function dropItemAtPlayer(player: Player, item: ItemStack): void {
  const loc = player.location;
  player.dimension.spawnItem(item, { x: loc.x, y: loc.y + 0.5, z: loc.z });
}

function deliverItemToPlayer(player: Player, item: ItemStack): void {
  if (!player.isValid) {
    return;
  }
  const inv = player.getComponent("minecraft:inventory")?.container;
  if (!inv) {
    dropItemAtPlayer(player, item);
    return;
  }

  let remaining = item.amount;
  try {
    if (item.maxAmount > 1) {
      for (let i = 0; i < inv.size && remaining > 0; i++) {
        const existing = inv.getItem(i);
        if (existing && existing.amount < existing.maxAmount && existing.isStackableWith(item)) {
          const add = Math.min(remaining, existing.maxAmount - existing.amount);
          existing.amount += add;
          inv.setItem(i, existing);
          remaining -= add;
        }
      }
    }

    for (let i = 0; i < inv.size && remaining > 0; i++) {
      if (inv.getItem(i) === undefined) {
        const stackToPlace = item.clone();
        const put = Math.min(stackToPlace.maxAmount, remaining);
        stackToPlace.amount = put;
        inv.setItem(i, stackToPlace);
        remaining -= put;
      }
    }
  } catch {
    // 途中まで配置できなかった残余は足元ドロップへフォールバックする
  }

  if (remaining > 0) {
    const dropStack = item.clone();
    dropStack.amount = remaining;
    dropItemAtPlayer(player, dropStack);
  }
}

/**
 * プレイヤーのインベントリへアイテムを返却する（満杯時は足元へドロップする）。
 * `defer = true`（既定）のとき次 tick に返却し、コンテナ移動トランザクション中の上書き消滅を防ぐ。
 */
export function returnItemToPlayer(player: Player, item: ItemStack, defer = true): void {
  const cloned = item.clone();
  if (defer) {
    system.run(() => deliverItemToPlayer(player, cloned));
    return;
  }
  deliverItemToPlayer(player, cloned);
}

/**
 * `JucfContainer` が利用するグローバルイベントを登録する（複数回呼び出しても 1 回のみ登録）。
 * `ui.open(player)` からも自動実行されるが、明示的に起動時へ呼び出しても問題ない。
 */
export function registerJucfContainerEvents(): void {
  if (eventsRegistered) {
    return;
  }
  eventsRegistered = true;

  world.afterEvents.virtualContainerItemChange.subscribe((event) => {
    const ui = activeContainers.get(event.container);
    if (!ui) {
      return;
    }

    const logicalSlot = ui.getLogicalSlot(event.slot);
    if (logicalSlot === undefined) {
      if (event.itemStack && isManagedJucfItemName(event.itemStack.nameTag)) {
        return;
      }
      ui.handleRawSlotChange(event);
      return;
    }

    const element = ui.getElement(logicalSlot);
    if (!element) {
      return;
    }

    const preventTake = element.preventTake ?? true;
    const placedNonJucfItem =
      event.itemStack && !hasJucfHeader(event.itemStack.nameTag)
        ? event.itemStack.clone()
        : undefined;

    const clickedPhysicalSlot = event.slot;
    if (preventTake) {
      ui.syncPhysicalSlotAfterClick(clickedPhysicalSlot);
      purgeJucfItemsFromPlayer(event.player);
      if (placedNonJucfItem) {
        returnItemToPlayer(event.player, placedNonJucfItem);
      }
      system.run(() => {
        purgeJucfItemsFromPlayer(event.player);
        ui.refreshSlot(logicalSlot);
        ui.syncPhysicalSlotAfterClick(clickedPhysicalSlot);
      });
      system.runTimeout(() => {
        purgeJucfItemsFromPlayer(event.player);
      }, 2);
    }

    if (
      !element.disableClick &&
      element.onClick &&
      event.player.isValid &&
      ui.shouldInvokeClick(event.player, logicalSlot, element)
    ) {
      element.onClick({
        player: event.player,
        slot: logicalSlot,
        ui,
        element,
      });
    }
  });

  world.afterEvents.virtualContainerClose.subscribe((event) => {
    const ui = activeContainers.get(event.container);
    if (!ui) {
      return;
    }

    ui.clearTouchSelection(event.player.id);
    ui.handleClose(event.player);

    if (event.player.isValid) {
      purgeJucfItemsFromPlayer(event.player);
    }

    if (event.container.getViewers().length === 0) {
      activeContainers.delete(event.container);
    }
  });
}

/**
 * `VirtualContainer` + JSON UI をラップしたカスタム画面ビルダー。
 * スロット番号が大きいほど前面に描画される（Z 順）ため、背景 → 装飾 → ボタン／アイテムの順に配置する。
 */
export class JucfContainer {
  /** 内部の Bedrock `VirtualContainer` インスタンス。 */
  public readonly container: VirtualContainer;
  /** コンテナのスロット数（`1..54`）。 */
  public readonly size: number;
  private readonly preset: JucfPreset;
  private readonly canvasSlotLimit: number;
  private readonly elements = new Map<number, JucfElementOptions>();
  private readonly rawSlots = new Map<number, JucfRawSlotOptions>();
  private readonly pendingRawRestore = new Map<number, ItemStack | undefined>();
  private rawInitEpoch = 0;
  private readonly logicalToPhysical = new Map<number, number>();
  private readonly physicalToLogical = new Map<number, number>();
  private relocateCursor: number;
  private readonly lastTouchSlot = new Map<string, number>();
  private readonly zoomConfig?: ResolvedZoomConfig;
  private zoomIndex = 0;
  private readonly clearUnusedSlotsOnOpen: boolean;
  private readonly rawSlotBakeTicks: number;
  private rawSlotChangeHandler?: (event: VirtualContainerItemChangeAfterEvent, ui: JucfContainer) => void;
  private closeHandler?: (player: Player, ui: JucfContainer) => void;

  /**
   * 新しいカスタム UI コンテナを生成する。
   */
  constructor(options: JucfContainerOptions = {}) {
    const preset: JucfPreset = options.preset ?? "custom";
    this.preset = preset;
    this.zoomConfig = resolveZoomConfig(options.zoom, preset);
    this.zoomIndex = this.zoomConfig?.defaultIndex ?? 0;
    this.clearUnusedSlotsOnOpen = options.clearUnusedSlotsOnOpen ?? true;
    this.rawSlotBakeTicks = Math.max(1, Math.trunc(options.rawSlotBakeTicks ?? 20));
    this.rawSlotChangeHandler = options.onRawSlotChange;
    this.closeHandler = options.onClose;

    const requestedSize =
      options.size ??
      (this.zoomConfig?.showHeaderControls
        ? 54
        : isCustomCanvasPreset(preset)
          ? 54
          : 27);
    const effectiveSize = this.zoomConfig?.showHeaderControls
      ? Math.max(54, requestedSize)
      : requestedSize;
    this.size = Math.max(1, Math.min(54, Math.trunc(effectiveSize)));

    this.canvasSlotLimit =
      preset === "gem"
        ? Math.min(this.size, 50)
        : isCustomCanvasPreset(preset)
          ? this.size
          : preset === "skill"
            ? Math.min(this.size, 24)
            : (preset === "default" || preset === "inv") && this.size >= 54
              ? JUCF_CANVAS_SLOTS
              : this.size;
    this.relocateCursor = Math.max(0, this.canvasSlotLimit - 1);

    const prefix =
      preset === "gacha"
        ? JUCF_PRESET_GACHA_PREFIX
        : preset === "gem"
          ? JUCF_PRESET_GEM_PREFIX
          : preset === "map"
            ? JUCF_PRESET_MAP_PREFIX
            : preset === "custom"
              ? options.showInventory
                ? JUCF_PRESET_CUSTOM_INV_PREFIX
                : JUCF_PRESET_CUSTOM_PREFIX
              : preset === "skill"
                ? JUCF_PRESET_SKILL_PREFIX
                : preset === "pan"
                  ? JUCF_PRESET_PAN_PREFIX
                  : preset === "inv"
                    ? JUCF_PRESET_INV_PREFIX
                    : JUCF_PRESET_PREFIX;
    const title =
      preset === "skill"
        ? encodeJucfSkillTitle(options.panOrigin ?? "center", options.titleSuffix ?? "スキルツリー")
        : preset === "pan"
          ? encodeJucfPanTitle(options.panOrigin ?? "center", options.titleSuffix)
          : options.titleSuffix
            ? `${prefix}:${options.titleSuffix}`
            : prefix;

    this.container = world.virtualContainerManager.create({
      size: this.size,
      title,
    });

    if (this.zoomConfig?.showHeaderControls) {
      this.renderZoomControls();
    }
  }

  private writeHiddenMarker(physicalSlot: number, itemId = "minecraft:paper"): void {
    const hidden = new ItemStack(itemId, 1);
    hidden.nameTag = JUCF_HIDDEN_MARKER;
    this.container.setItem(physicalSlot, hidden);
  }

  private clearUnusedCanvasPhysicalSlots(): void {
    if (!this.container.title.startsWith("VCUI:")) {
      return;
    }
    for (let p = 0; p < this.canvasSlotLimit; p++) {
      if (
        !this.physicalToLogical.has(p) &&
        !this.rawSlots.has(p) &&
        this.container.getItem(p) === undefined
      ) {
        this.writeHiddenMarker(p);
      }
    }
  }

  private buildRawSlotMarkerItem(slot: number, opts: JucfRawSlotOptions): ItemStack {
    const marker = new ItemStack("minecraft:paper", 1);
    const payload = encodeJucfItemPayload(
      "",
      {
        x: opts.x,
        y: opts.y,
        width: opts.width ?? DEFAULT_SLOT_WIDTH,
        height: opts.height ?? DEFAULT_SLOT_HEIGHT,
        rawSlot: true,
      },
      slot
    );
    marker.nameTag = payload.nameTag;
    return marker;
  }

  private writeElementToPhysical(
    logicalSlot: number,
    physicalSlot: number,
    element: JucfElementOptions
  ): void {
    this.container.setItem(
      physicalSlot,
      buildItemStack(physicalSlot, this.buildScaledElement(logicalSlot, element))
    );
  }

  private findFreeCanvasPhysicalSlot(excludePhysical?: number): number | undefined {
    if (this.canvasSlotLimit <= 0) {
      return undefined;
    }
    for (let i = 0; i < this.canvasSlotLimit; i++) {
      const cand = (this.relocateCursor - i + this.canvasSlotLimit) % this.canvasSlotLimit;
      if (
        cand !== excludePhysical &&
        !this.physicalToLogical.has(cand) &&
        !this.rawSlots.has(cand)
      ) {
        this.relocateCursor = (cand - 1 + this.canvasSlotLimit) % this.canvasSlotLimit;
        return cand;
      }
    }
    return undefined;
  }

  private relocateLogicalSlot(logicalSlot: number): boolean {
    if (logicalSlot < 0 || logicalSlot >= this.canvasSlotLimit) {
      return false;
    }
    const element = this.elements.get(logicalSlot);
    if (!element) {
      return false;
    }
    const oldPhysical = this.logicalToPhysical.get(logicalSlot);
    const newPhysical = this.findFreeCanvasPhysicalSlot(oldPhysical);
    if (newPhysical === undefined) {
      return false;
    }

    if (oldPhysical !== undefined) {
      this.physicalToLogical.delete(oldPhysical);
    }
    this.logicalToPhysical.set(logicalSlot, newPhysical);
    this.physicalToLogical.set(newPhysical, logicalSlot);
    this.writeElementToPhysical(logicalSlot, newPhysical, element);
    if (oldPhysical !== undefined) {
      this.writeHiddenMarker(oldPhysical, element.itemId ?? element.itemStack?.typeId ?? "minecraft:paper");
    }
    return true;
  }

  /** 物理スロット番号から対応する論理スロット番号を取得する。 */
  public getLogicalSlot(physicalSlot: number): number | undefined {
    return this.physicalToLogical.get(physicalSlot);
  }

  /** 論理スロット番号から現在割り当てられている物理スロット番号を取得する。 */
  public getPhysicalSlot(logicalSlot: number): number | undefined {
    return this.logicalToPhysical.get(logicalSlot);
  }

  /** クリック後に物理スロットの保護表示を再同期する（内部利用向け）。 */
  public syncPhysicalSlotAfterClick(physicalSlot: number): void {
    if (physicalSlot < 0 || physicalSlot >= this.size) {
      return;
    }
    const logicalSlot = this.physicalToLogical.get(physicalSlot);
    if (logicalSlot === undefined) {
      const current = this.container.getItem(physicalSlot);
      if (current?.nameTag === JUCF_HIDDEN_MARKER) {
        return;
      }
      this.writeHiddenMarker(physicalSlot);
      return;
    }
    const element = this.elements.get(logicalSlot);
    if (element) {
      this.writeElementToPhysical(logicalSlot, physicalSlot, element);
    }
  }

  private buildScaledElement(logicalSlot: number, element: JucfElementOptions): JucfElementOptions {
    if (!this.zoomConfig || element.fixed || logicalSlot >= this.canvasSlotLimit) {
      return element;
    }
    const scale = this.getZoomScale();
    const { center } = this.zoomConfig;
    const baseW = element.width ?? DEFAULT_SLOT_WIDTH;
    const baseH = element.height ?? DEFAULT_SLOT_HEIGHT;
    const elemCx = element.x + baseW / 2;
    const elemCy = element.y + baseH / 2;
    const scaledW = Math.max(4, Math.round(baseW * scale));
    const scaledH = Math.max(4, Math.round(baseH * scale));
    const scaledCx = Math.round(center.x + (elemCx - center.x) * scale);
    const scaledCy = Math.round(center.y + (elemCy - center.y) * scale);
    return {
      ...element,
      x: Math.round(scaledCx - scaledW / 2),
      y: Math.round(scaledCy - scaledH / 2),
      width: scaledW,
      height: scaledH,
    };
  }

  private formatZoomLabel(scale: number): string {
    return Number.isInteger(scale) ? `${scale}.0x` : `${Number(scale.toFixed(2))}x`;
  }

  private renderZoomControls(): void {
    if (!this.zoomConfig?.showHeaderControls || this.size < 54) {
      return;
    }
    const atMin = this.zoomIndex <= 0;
    const atMax = this.zoomIndex >= this.zoomConfig.steps.length - 1;
    const scale = this.getZoomScale();

    this.setHudElement(JUCF_ZOOM_OUT_SLOT, {
      mode: "text",
      x: 220,
      y: 2,
      width: 18,
      height: 14,
      frameStyle: atMin ? "dark_dim" : "default",
      hideHover: false,
      touchSingleTap: true,
      name: atMin ? "§8-" : "§f-",
      lore: [atMin ? "§7最小倍率です" : "§7クリックで縮小"],
      onClick: () => {
        this.zoomOut();
      },
    });

    this.setHudElement(JUCF_ZOOM_LABEL_SLOT, {
      mode: "text",
      x: 240,
      y: 2,
      width: 36,
      height: 14,
      frameStyle: "default",
      hideHover: false,
      touchSingleTap: true,
      name: `§f${this.formatZoomLabel(scale)}`,
      lore: ["§7クリックでリセット"],
      onClick: () => {
        this.resetZoom();
      },
    });

    this.setHudElement(JUCF_ZOOM_IN_SLOT, {
      mode: "text",
      x: 278,
      y: 2,
      width: 18,
      height: 14,
      frameStyle: atMax ? "dark_dim" : "default",
      hideHover: false,
      touchSingleTap: true,
      name: atMax ? "§8+" : "§f+",
      lore: [atMax ? "§7最大倍率です" : "§7クリックで拡大"],
      onClick: () => {
        this.zoomIn();
      },
    });
  }

  /** 現在のズーム倍率を取得する。ズーム無効時は `1.0`。 */
  public getZoomScale(): number {
    if (!this.zoomConfig) {
      return 1.0;
    }
    return this.zoomConfig.steps[this.zoomIndex] ?? 1.0;
  }

  /** 現在のズーム倍率インデックスを取得する。 */
  public getZoomIndex(): number {
    return this.zoomIndex;
  }

  /** ズーム倍率インデックスを変更し、非固定要素を再配置する。 */
  public setZoomIndex(index: number): this {
    if (!this.zoomConfig) {
      return this;
    }
    const clamped = Math.max(0, Math.min(this.zoomConfig.steps.length - 1, Math.trunc(index)));
    if (clamped === this.zoomIndex) {
      return this;
    }
    this.zoomIndex = clamped;
    for (const [logicalSlot, element] of this.elements.entries()) {
      if (logicalSlot < this.canvasSlotLimit && !element.fixed) {
        const physicalSlot = this.logicalToPhysical.get(logicalSlot);
        if (physicalSlot !== undefined) {
          this.writeElementToPhysical(logicalSlot, physicalSlot, element);
        }
      }
    }
    if (this.zoomConfig.showHeaderControls) {
      this.renderZoomControls();
    }
    return this;
  }

  /** ズーム倍率を 1 段階上げる。 */
  public zoomIn(): this {
    return this.setZoomIndex(this.zoomIndex + 1);
  }

  /** ズーム倍率を 1 段階下げる。 */
  public zoomOut(): this {
    return this.setZoomIndex(this.zoomIndex - 1);
  }

  /** ズーム倍率を初期値へ戻す。 */
  public resetZoom(): this {
    if (!this.zoomConfig) {
      return this;
    }
    return this.setZoomIndex(this.zoomConfig.defaultIndex);
  }

  /** 指定した論理スロットの要素定義を取得する。 */
  public getElement(slot: number): JucfElementOptions | undefined {
    return this.elements.get(slot);
  }

  /** 指定した論理スロットへ UI 要素を配置する。 */
  public setElement(slot: number, element: JucfElementOptions): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    if (this.rawSlots.has(slot)) {
      this.rawSlots.delete(slot);
      this.pendingRawRestore.delete(slot);
    }
    let physicalSlot = this.logicalToPhysical.get(slot);
    if (physicalSlot === undefined) {
      const occupant = this.physicalToLogical.get(slot);
      if (occupant !== undefined && occupant !== slot) {
        const moved = this.relocateLogicalSlot(occupant);
        physicalSlot = moved ? slot : (this.findFreeCanvasPhysicalSlot() ?? slot);
      } else {
        physicalSlot = slot;
      }
      this.logicalToPhysical.set(slot, physicalSlot);
      this.physicalToLogical.set(physicalSlot, slot);
    }

    const stored: JucfElementOptions = { ...element };
    this.elements.set(slot, stored);
    this.writeElementToPhysical(slot, physicalSlot, stored);
    return this;
  }

  /** ズームの影響を受けない固定 HUD 要素（`fixed: true`）を配置する。 */
  public setHudElement(slot: number, options: Omit<JucfElementOptions, "fixed">): this {
    return this.setElement(slot, {
      ...options,
      fixed: true,
    });
  }

  /** テキスト要素（アイテム非表示）を配置する。切替時の紙チラつきを防ぐため直前の `itemId` を引き継ぐ。 */
  public setTextElement(slot: number, options: Omit<JucfElementOptions, "mode">): this {
    const prev = this.elements.get(slot);
    const fallbackItemId = prev?.itemId ?? prev?.itemStack?.typeId ?? "minecraft:paper";
    return this.setElement(slot, {
      ...options,
      itemId: options.itemId ?? fallbackItemId,
      showItem: options.showItem ?? false,
      labelText: options.labelText ?? options.name ?? "",
      hoverText: options.hoverText ?? options.name ?? "",
      hideHover: options.hideHover ?? (options.hoverText === undefined),
    });
  }

  /** 枠なし・非表示の透明クリック領域を配置する。 */
  public setHitboxElement(
    slot: number,
    options: Omit<JucfElementOptions, "mode" | "name"> & { name?: string }
  ): this {
    return this.setElement(slot, {
      ...options,
      itemId: options.itemId ?? "minecraft:paper",
      name: options.name ?? "",
      showItem: false,
      frameStyle: options.frameStyle ?? "none",
      hideFrame: options.hideFrame ?? true,
      hideHover: options.hideHover ?? (options.hoverText === undefined),
    });
  }

  /** 任意のテクスチャ画像要素を配置する。切替時の紙チラつきを防ぐため直前の `itemId` を引き継ぐ。 */
  public setImageElement(
    slot: number,
    options: Omit<JucfElementOptions, "mode" | "name"> & { texturePath: string; name?: string }
  ): this {
    const { texturePath, ...rest } = options;
    const prev = this.elements.get(slot);
    const fallbackItemId = prev?.itemId ?? prev?.itemStack?.typeId ?? "minecraft:paper";
    return this.setElement(slot, {
      ...rest,
      itemId: options.itemId ?? fallbackItemId,
      name: options.name ?? "",
      showItem: options.showItem ?? false,
      texturePath,
      labelText: options.labelText,
      hoverText: options.hoverText ?? "",
      frameStyle: options.frameStyle ?? "none",
      hideFrame: options.hideFrame ?? true,
      hideHover: options.hideHover ?? (options.hoverText === undefined),
    });
  }

  /**
   * クリック可能なボタンを配置する高レベルショートカット。
   * 既定で `touchSingleTap: true` とし、`texturePath` 指定時は自動で枠なしにする。
   */
  public setButton(slot: number, options: JucfButtonOptions): this {
    const hasCustomTexture = Boolean(options.texturePath);
    return this.setTextElement(slot, {
      ...options,
      disableClick: false,
      touchSingleTap: options.touchSingleTap ?? true,
      frameStyle: options.frameStyle ?? (hasCustomTexture ? "none" : "default"),
      hideFrame: options.hideFrame ?? hasCustomTexture,
      hideHover: options.hideHover ?? (options.hoverText === undefined),
    });
  }

  /**
   * クリック不可のテキスト見出し／ラベルを配置する高レベルショートカット。
   */
  public setLabel(slot: number, options: JucfLabelOptions): this {
    return this.setTextElement(slot, {
      ...options,
      disableClick: true,
      frameStyle: options.frameStyle ?? "none",
      hideFrame: options.hideFrame ?? true,
      hideHover: options.hideHover ?? (options.hoverText === undefined),
    });
  }

  /**
   * クリック不可・ホバー無しの背景画像を配置する高レベルショートカット。
   */
  public setBackground(slot: number, options: JucfBackgroundOptions): this {
    return this.setImageElement(slot, {
      ...options,
      disableClick: true,
      hideHover: true,
      frameStyle: options.frameStyle ?? "none",
      hideFrame: options.hideFrame ?? true,
    });
  }

  /** 指定スロットの要素定義を部分更新して再描画する。 */
  public updateElement(slot: number, patch: Partial<JucfElementOptions>): this {
    const element = this.elements.get(slot);
    if (!element) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    const next: JucfElementOptions = { ...element, ...patch };
    this.elements.set(slot, next);
    if (physicalSlot !== undefined) {
      this.writeElementToPhysical(slot, physicalSlot, next);
    }
    return this;
  }

  /** 指定スロットの現在の定義でアイテム表示を再書き込みする。 */
  public refreshSlot(slot: number): this {
    const element = this.elements.get(slot);
    if (!element) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    if (physicalSlot !== undefined) {
      this.writeElementToPhysical(slot, physicalSlot, element);
    }
    return this;
  }

  /**
   * 要素を新しい座標へ移動する。
   * `relocate = true`（既定）のとき空き物理スロットへ退避し、ツールチップの残留を防ぐ。
   */
  public moveElement(slot: number, x: number, y: number, relocate = true): this {
    const element = this.elements.get(slot);
    if (!element) {
      return this;
    }
    element.x = x;
    element.y = y;
    if (relocate && this.relocateLogicalSlot(slot)) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    if (physicalSlot !== undefined) {
      this.writeElementToPhysical(slot, physicalSlot, element);
    }
    return this;
  }

  /** 要素のサイズを変更する。`relocate = true`（既定）で空きスロットへ退避する。 */
  public resizeElement(slot: number, width: number, height: number, relocate = true): this {
    const element = this.elements.get(slot);
    if (!element) {
      return this;
    }
    element.width = width;
    element.height = height;
    if (relocate && this.relocateLogicalSlot(slot)) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    if (physicalSlot !== undefined) {
      this.writeElementToPhysical(slot, physicalSlot, element);
    }
    return this;
  }

  /**
   * クリック時に `onClick` を発火させるか判定する（タッチ時は `touchSingleTap` が `true` のみ即発火）。
   */
  public shouldInvokeClick(
    player: Player,
    logicalSlot: number,
    element: JucfElementOptions
  ): boolean {
    if (!isTouchInput(player)) {
      return true;
    }
    if (element.touchSingleTap === true) {
      this.lastTouchSlot.delete(player.id);
      return true;
    }
    if (this.lastTouchSlot.get(player.id) === logicalSlot) {
      return true;
    }
    this.lastTouchSlot.set(player.id, logicalSlot);
    return false;
  }

  /** タッチ操作の連続タップ選択状態をクリアする。 */
  public clearTouchSelection(playerId?: string): void {
    if (playerId === undefined) {
      this.lastTouchSlot.clear();
      return;
    }
    this.lastTouchSlot.delete(playerId);
  }

  private clearTouchSelectionForSlot(slot: number): void {
    for (const [playerId, selectedSlot] of this.lastTouchSlot.entries()) {
      if (selectedSlot === slot) {
        this.lastTouchSlot.delete(playerId);
      }
    }
  }

  /** 指定スロットから要素を削除して空（`undefined`）にする。 */
  public clearElement(slot: number): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    this.elements.delete(slot);
    this.logicalToPhysical.delete(slot);
    this.clearTouchSelectionForSlot(slot);
    if (physicalSlot !== undefined) {
      this.physicalToLogical.delete(physicalSlot);
      this.container.setItem(physicalSlot, undefined);
    } else if (!this.physicalToLogical.has(slot)) {
      this.container.setItem(slot, undefined);
    }
    return this;
  }

  /**
   * 非空のマーカー文字列（`"vh"`）を設定して要素を非表示化する。
   * （JSON UI のホバー保持ロジックは空文字を無視して直前の値を残すため `"vh"` を使用する。）
   */
  public hideElement(slot: number): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    const physicalSlot = this.logicalToPhysical.get(slot);
    const prev = this.elements.get(slot);
    const prevItemId = prev?.itemId ?? prev?.itemStack?.typeId ?? "minecraft:paper";
    this.elements.delete(slot);
    this.logicalToPhysical.delete(slot);
    this.clearTouchSelectionForSlot(slot);
    if (physicalSlot !== undefined) {
      this.physicalToLogical.delete(physicalSlot);
      this.writeHiddenMarker(physicalSlot, prevItemId);
    } else if (!this.physicalToLogical.has(slot)) {
      this.writeHiddenMarker(slot, prevItemId);
    }
    return this;
  }

  /** 指定範囲（`fromSlot..toSlot` 両端含む）のスロットを一括で非表示化する。 */
  public hideRange(fromSlot: number, toSlot: number): this {
    const start = Math.max(0, Math.trunc(Math.min(fromSlot, toSlot)));
    const end = Math.min(this.size - 1, Math.trunc(Math.max(fromSlot, toSlot)));
    for (let slot = start; slot <= end; slot++) {
      this.hideElement(slot);
    }
    return this;
  }

  /**
   * 未使用スロットを `"vh"` マーカーで埋める。
   * 素のアイテムスロットを混在させる画面で、Shift+クリック等のクイック移動が
   * 未使用スロットへ流れ込むのを防ぐ用途に利用する。
   */
  public fillUnusedSlots(upToSlot = this.canvasSlotLimit): this {
    const limit = Math.max(0, Math.min(this.size, Math.trunc(upToSlot)));
    for (let slot = 0; slot < limit; slot++) {
      if (!this.elements.has(slot) && !this.rawSlots.has(slot)) {
        this.hideElement(slot);
      }
    }
    return this;
  }

  /**
   * 任意座標にバニラ同様の素のアイテムスロットを配置する。
   * 画面オープン時に `vc` ヘッダ（flag `"r"`）を一時的に書き込んでキャッシュへ記憶させ、
   * 直後に本来のアイテム（または空）へ差し替える。
   */
  public setRawSlot(slot: number, options: JucfRawSlotOptions): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    if (this.elements.has(slot)) {
      this.elements.delete(slot);
      const prevPhys = this.logicalToPhysical.get(slot);
      if (prevPhys !== undefined) {
        this.physicalToLogical.delete(prevPhys);
        if (prevPhys !== slot) {
          this.writeHiddenMarker(prevPhys);
        }
      }
      this.logicalToPhysical.delete(slot);
    }
    const occupant = this.physicalToLogical.get(slot);
    if (occupant !== undefined && occupant !== slot) {
      if (!this.relocateLogicalSlot(occupant)) {
        this.elements.delete(occupant);
        this.logicalToPhysical.delete(occupant);
      }
      this.physicalToLogical.delete(slot);
    }
    this.clearTouchSelectionForSlot(slot);

    const stored: JucfRawSlotOptions = { ...options };
    this.rawSlots.set(slot, stored);

    if (this.isOpen()) {
      const epoch = ++this.rawInitEpoch;
      this.pendingRawRestore.set(slot, stored.item);
      this.container.setItem(slot, this.buildRawSlotMarkerItem(slot, stored));
      system.runTimeout(() => {
        if (this.rawInitEpoch !== epoch) {
          return;
        }
        for (const [pendingSlot, restoredItem] of this.pendingRawRestore.entries()) {
          this.container.setItem(pendingSlot, restoredItem);
        }
        this.pendingRawRestore.clear();
      }, Math.min(this.rawSlotBakeTicks, 4));
    } else {
      this.container.setItem(slot, stored.item);
    }
    return this;
  }

  /** 指定した素のアイテムスロット設定を解除して非表示化する。 */
  public removeRawSlot(slot: number): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    this.rawSlots.delete(slot);
    this.pendingRawRestore.delete(slot);
    this.hideElement(slot);
    return this;
  }

  /** 指定スロットが `setRawSlot` により素スロットとして管理されているか返す。 */
  public isRawSlot(slot: number): boolean {
    return this.rawSlots.has(slot);
  }

  /** 素のコンテナスロットへアイテムを直接設定する。 */
  public setRawItem(slot: number, item?: ItemStack): this {
    if (slot < 0 || slot >= this.size) {
      return this;
    }
    if (this.pendingRawRestore.has(slot)) {
      this.pendingRawRestore.set(slot, item);
      return this;
    }
    this.container.setItem(slot, item);
    return this;
  }

  /** 素のコンテナスロットから現在のアイテムを取得する。 */
  public getRawItem(slot: number): ItemStack | undefined {
    if (slot < 0 || slot >= this.size) {
      return undefined;
    }
    if (this.pendingRawRestore.has(slot)) {
      return this.pendingRawRestore.get(slot);
    }
    return this.container.getItem(slot);
  }

  /** プレイヤーにこのコンテナ画面を開く（未登録時はグローバルイベントを自動登録する）。 */
  public open(player: Player): void {
    registerJucfContainerEvents();
    let rawEpoch: number | undefined;
    if (this.rawSlots.size > 0) {
      rawEpoch = ++this.rawInitEpoch;
      this.pendingRawRestore.clear();
      for (const [slot, opts] of this.rawSlots.entries()) {
        const current = this.container.getItem(slot);
        const saved = current && !isManagedJucfItemName(current.nameTag) ? current : undefined;
        this.pendingRawRestore.set(slot, saved);
        this.container.setItem(slot, this.buildRawSlotMarkerItem(slot, opts));
      }
    }
    if (this.clearUnusedSlotsOnOpen) {
      this.clearUnusedCanvasPhysicalSlots();
    }
    activeContainers.set(this.container, this);
    try {
      this.container.open(player);
    } catch (error) {
      if (rawEpoch !== undefined && this.rawInitEpoch === rawEpoch) {
        for (const [slot, item] of this.pendingRawRestore.entries()) {
          this.container.setItem(slot, item);
        }
        this.pendingRawRestore.clear();
      }
      if (this.container.getViewers().length === 0) {
        activeContainers.delete(this.container);
      }
      const reason =
        error instanceof VirtualContainerOpenError
          ? error.reason
          : error instanceof Error
            ? error.message
            : String(error);
      console.warn(`[VCUI] JucfContainer の表示に失敗しました: ${reason}`);
      if (player.isValid) {
        player.sendMessage(`§c[VCUI] コンテナを開けませんでした: ${reason}`);
      }
      return;
    }
    if (rawEpoch !== undefined) {
      const expectedEpoch = rawEpoch;
      system.runTimeout(() => {
        if (this.rawInitEpoch !== expectedEpoch) {
          return;
        }
        for (const [slot, item] of this.pendingRawRestore.entries()) {
          this.container.setItem(slot, item);
        }
        this.pendingRawRestore.clear();
      }, this.rawSlotBakeTicks);
    }
  }

  /** 現在この画面を開いているプレイヤー一覧を返す。 */
  public getViewers(): Player[] {
    return this.container.getViewers();
  }

  /** 1 人以上のプレイヤーがこの画面を開いているか返す。 */
  public isOpen(): boolean {
    return this.container.getViewers().length > 0;
  }

  /** 管理外スロットの変化時ハンドラを登録する。 */
  public setRawSlotChangeHandler(
    handler?: (event: VirtualContainerItemChangeAfterEvent, ui: JucfContainer) => void
  ): this {
    this.rawSlotChangeHandler = handler;
    return this;
  }

  /** 画面閉鎖時ハンドラを登録する。 */
  public setCloseHandler(handler?: (player: Player, ui: JucfContainer) => void): this {
    this.closeHandler = handler;
    return this;
  }

  /** 管理外スロット変化イベントをディスパッチする（内部利用向け）。 */
  public handleRawSlotChange(event: VirtualContainerItemChangeAfterEvent): void {
    this.rawSlotChangeHandler?.(event, this);
  }

  /** 閉鎖イベントをディスパッチする（内部利用向け）。 */
  public handleClose(player: Player): void {
    this.closeHandler?.(player, this);
  }

  /** 画面を閉じる。`player` 省略時は閲覧者全員を閉じる。 */
  public close(player?: Player): number {
    return this.container.close(player);
  }
}
