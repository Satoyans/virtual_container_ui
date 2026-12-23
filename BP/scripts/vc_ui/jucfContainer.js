import { InputMode, ItemStack, VirtualContainerOpenError, system, world, } from "@minecraft/server";
import { DEFAULT_SLOT_HEIGHT, DEFAULT_SLOT_WIDTH, JUCF2_CANVAS_HEIGHT, JUCF2_CANVAS_WIDTH, JUCF_HIDDEN_MARKER, JUCF_PRESET_INV_PREFIX, JUCF_PRESET_JUCF2_PREFIX, JUCF_PRESET_MAP_PREFIX, JUCF_PRESET_GEM_PREFIX, JUCF_PRESET_GACHA_PREFIX, JUCF_PRESET_PAN_PREFIX, JUCF_PRESET_PREFIX, JUCF_PRESET_SKILL_PREFIX, encodeJucfItemName, encodeJucfPanTitle, encodeJucfSkillTitle, hasJucfHeader, } from "./layoutCodec";
export const JUCF_CANVAS_SLOTS = 51;
export const JUCF_HUD_SLOT_START = 51;
export const JUCF_ZOOM_OUT_SLOT = 51;
export const JUCF_ZOOM_LABEL_SLOT = 52;
export const JUCF_ZOOM_IN_SLOT = 53;
export const JUCF_DEFAULT_VIEWPORT_WIDTH = 318;
export const JUCF_DEFAULT_VIEWPORT_HEIGHT = 162;
export const JUCF_DEFAULT_ZOOM_STEPS = [0.5, 0.75, 1.0, 1.35];
function resolveZoomConfig(zoom, preset = "default") {
    if (!zoom) {
        return undefined;
    }
    const opts = zoom === true ? {} : zoom;
    const filteredSteps = opts.steps
        ? opts.steps.filter((s) => typeof s === "number" && Number.isFinite(s) && s > 0)
        : [];
    const steps = filteredSteps.length > 0 ? filteredSteps : JUCF_DEFAULT_ZOOM_STEPS;
    let defaultIndex = 0;
    if (typeof opts.defaultIndex === "number" && Number.isFinite(opts.defaultIndex)) {
        defaultIndex = Math.max(0, Math.min(steps.length - 1, Math.trunc(opts.defaultIndex)));
    }
    else {
        let bestDiff = Math.abs(steps[0] - 1.0);
        for (let i = 1; i < steps.length; i++) {
            const diff = Math.abs(steps[i] - 1.0);
            if (diff < bestDiff) {
                bestDiff = diff;
                defaultIndex = i;
            }
        }
    }
    const defaultCenter = preset === "jucf2" || preset === "map" || preset === "gem" || preset === "gacha"
        ? {
            x: Math.round(JUCF2_CANVAS_WIDTH / 2),
            y: Math.round(JUCF2_CANVAS_HEIGHT / 2),
        }
        : {
            x: Math.round(JUCF_DEFAULT_VIEWPORT_WIDTH / 2),
            y: Math.round(JUCF_DEFAULT_VIEWPORT_HEIGHT / 2),
        };
    return {
        steps,
        defaultIndex,
        center: opts.center ?? defaultCenter,
        showHeaderControls: opts.showHeaderControls ??
            (preset !== "jucf2" && preset !== "map" && preset !== "gem" && preset !== "gacha"),
    };
}
const activeContainers = new Map();
let eventsRegistered = false;
function buildItemStack(slot, element) {
    const item = element.itemStack
        ? element.itemStack.clone()
        : new ItemStack(element.itemId ?? "minecraft:paper", element.amount ?? 1);
    if (element.itemStack && element.amount !== undefined) {
        item.amount = element.amount;
    }
    const frameStyle = element.frameStyle ??
        (element.hideFrame ? "none" : element.texturePath ? "none" : undefined);
    item.nameTag = encodeJucfItemName(element.name ?? "", {
        x: element.x,
        y: element.y,
        width: element.width ?? DEFAULT_SLOT_WIDTH,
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
    }, slot);
    if (element.lore && element.lore.length > 0) {
        item.setLore(element.lore);
    }
    return item;
}
function isManagedJucfItemName(nameTag) {
    return nameTag === JUCF_HIDDEN_MARKER || hasJucfHeader(nameTag);
}
function isTouchInput(player) {
    try {
        return player.inputInfo.lastInputModeUsed === InputMode.Touch;
    }
    catch {
        return false;
    }
}
function purgeJucfItemsFromPlayer(player) {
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
export function returnItemToPlayer(player, item) {
    if (!player.isValid) {
        return;
    }
    const inv = player.getComponent("minecraft:inventory")?.container;
    const leftover = inv ? inv.addItem(item) : item;
    if (leftover) {
        player.dimension.spawnItem(leftover, player.location);
    }
}
export function registerJucfContainerEvents() {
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
            ui.handleRawSlotChange(event);
            return;
        }
        const element = ui.getElement(logicalSlot);
        if (!element) {
            return;
        }
        const preventTake = element.preventTake ?? true;
        const placedNonJucfItem = event.itemStack && !hasJucfHeader(event.itemStack.nameTag)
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
        if (!element.disableClick &&
            element.onClick &&
            event.player.isValid &&
            ui.shouldInvokeClick(event.player, logicalSlot, element)) {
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
export class JucfContainer {
    container;
    size;
    preset;
    canvasSlotLimit;
    elements = new Map();
    logicalToPhysical = new Map();
    physicalToLogical = new Map();
    relocateCursor;
    lastTouchSlot = new Map();
    zoomConfig;
    zoomIndex = 0;
    rawSlotChangeHandler;
    closeHandler;
    constructor(options) {
        const preset = options.preset ?? (options.showInventory ? "inv" : "default");
        this.preset = preset;
        this.zoomConfig = resolveZoomConfig(options.zoom, preset);
        this.zoomIndex = this.zoomConfig?.defaultIndex ?? 0;
        this.rawSlotChangeHandler = options.onRawSlotChange;
        this.closeHandler = options.onClose;
        const requestedSize = options.size ??
            (this.zoomConfig?.showHeaderControls
                ? 54
                : preset === "jucf2" || preset === "map" || preset === "gem" || preset === "gacha"
                    ? 54
                    : 27);
        const effectiveSize = this.zoomConfig?.showHeaderControls
            ? Math.max(54, requestedSize)
            : requestedSize;
        this.size = Math.max(1, Math.min(54, Math.trunc(effectiveSize)));
        this.canvasSlotLimit =
            preset === "gem"
                ? Math.min(this.size, 50)
                : preset === "jucf2" || preset === "map" || preset === "gacha"
                    ? this.size
                    : preset === "skill"
                        ? Math.min(this.size, 24)
                        : (preset === "default" || preset === "inv") && this.size >= 54
                            ? JUCF_CANVAS_SLOTS
                            : this.size;
        this.relocateCursor = Math.max(0, this.canvasSlotLimit - 1);
        const prefix = preset === "gacha"
            ? JUCF_PRESET_GACHA_PREFIX
            : preset === "gem"
                ? JUCF_PRESET_GEM_PREFIX
                : preset === "map"
                    ? JUCF_PRESET_MAP_PREFIX
                    : preset === "jucf2"
                        ? JUCF_PRESET_JUCF2_PREFIX
                        : preset === "skill"
                            ? JUCF_PRESET_SKILL_PREFIX
                            : preset === "pan"
                                ? JUCF_PRESET_PAN_PREFIX
                                : preset === "inv"
                                    ? JUCF_PRESET_INV_PREFIX
                                    : JUCF_PRESET_PREFIX;
        const title = preset === "skill"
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
    writeHiddenMarker(physicalSlot, itemId = "minecraft:paper") {
        const hidden = new ItemStack(itemId, 1);
        hidden.nameTag = JUCF_HIDDEN_MARKER;
        this.container.setItem(physicalSlot, hidden);
    }
    writeElementToPhysical(logicalSlot, physicalSlot, element) {
        this.container.setItem(physicalSlot, buildItemStack(physicalSlot, this.buildScaledElement(logicalSlot, element)));
    }
    findFreeCanvasPhysicalSlot(excludePhysical) {
        if (this.canvasSlotLimit <= 0) {
            return undefined;
        }
        for (let i = 0; i < this.canvasSlotLimit; i++) {
            const cand = (this.relocateCursor - i + this.canvasSlotLimit) % this.canvasSlotLimit;
            if (cand !== excludePhysical && !this.physicalToLogical.has(cand)) {
                this.relocateCursor = (cand - 1 + this.canvasSlotLimit) % this.canvasSlotLimit;
                return cand;
            }
        }
        return undefined;
    }
    relocateLogicalSlot(logicalSlot) {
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
    getLogicalSlot(physicalSlot) {
        return this.physicalToLogical.get(physicalSlot);
    }
    getPhysicalSlot(logicalSlot) {
        return this.logicalToPhysical.get(logicalSlot);
    }
    syncPhysicalSlotAfterClick(physicalSlot) {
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
    buildScaledElement(logicalSlot, element) {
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
    formatZoomLabel(scale) {
        return Number.isInteger(scale) ? `${scale}.0x` : `${Number(scale.toFixed(2))}x`;
    }
    renderZoomControls() {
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
    getZoomScale() {
        if (!this.zoomConfig) {
            return 1.0;
        }
        return this.zoomConfig.steps[this.zoomIndex] ?? 1.0;
    }
    getZoomIndex() {
        return this.zoomIndex;
    }
    setZoomIndex(index) {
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
    zoomIn() {
        return this.setZoomIndex(this.zoomIndex + 1);
    }
    zoomOut() {
        return this.setZoomIndex(this.zoomIndex - 1);
    }
    resetZoom() {
        if (!this.zoomConfig) {
            return this;
        }
        return this.setZoomIndex(this.zoomConfig.defaultIndex);
    }
    getElement(slot) {
        return this.elements.get(slot);
    }
    setElement(slot, element) {
        if (slot < 0 || slot >= this.size) {
            return this;
        }
        let physicalSlot = this.logicalToPhysical.get(slot);
        if (physicalSlot === undefined) {
            const occupant = this.physicalToLogical.get(slot);
            if (occupant !== undefined && occupant !== slot) {
                const moved = this.relocateLogicalSlot(occupant);
                physicalSlot = moved ? slot : (this.findFreeCanvasPhysicalSlot() ?? slot);
            }
            else {
                physicalSlot = slot;
            }
            this.logicalToPhysical.set(slot, physicalSlot);
            this.physicalToLogical.set(physicalSlot, slot);
        }
        const stored = { ...element };
        this.elements.set(slot, stored);
        this.writeElementToPhysical(slot, physicalSlot, stored);
        return this;
    }
    setHudElement(slot, options) {
        return this.setElement(slot, {
            ...options,
            fixed: true,
        });
    }
    setTextElement(slot, options) {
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
    setHitboxElement(slot, options) {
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
    setImageElement(slot, options) {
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
    updateElement(slot, patch) {
        const element = this.elements.get(slot);
        if (!element) {
            return this;
        }
        const physicalSlot = this.logicalToPhysical.get(slot);
        const next = { ...element, ...patch };
        this.elements.set(slot, next);
        if (physicalSlot !== undefined) {
            this.writeElementToPhysical(slot, physicalSlot, next);
        }
        return this;
    }
    refreshSlot(slot) {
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
    moveElement(slot, x, y, relocate = true) {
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
    resizeElement(slot, width, height, relocate = true) {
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
    shouldInvokeClick(player, logicalSlot, element) {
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
    clearTouchSelection(playerId) {
        if (playerId === undefined) {
            this.lastTouchSlot.clear();
            return;
        }
        this.lastTouchSlot.delete(playerId);
    }
    clearTouchSelectionForSlot(slot) {
        for (const [playerId, selectedSlot] of this.lastTouchSlot.entries()) {
            if (selectedSlot === slot) {
                this.lastTouchSlot.delete(playerId);
            }
        }
    }
    clearElement(slot) {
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
        }
        else if (!this.physicalToLogical.has(slot)) {
            this.container.setItem(slot, undefined);
        }
        return this;
    }
    /**
     * jucf_hover_preserver は空文字 "" を無視して直前の値を維持するため、
     * 非空のマーカー文字列 ("vh") を設定して確実に #visible = false へ落とす。
     */
    hideElement(slot) {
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
        }
        else if (!this.physicalToLogical.has(slot)) {
            this.writeHiddenMarker(slot, prevItemId);
        }
        return this;
    }
    open(player) {
        activeContainers.set(this.container, this);
        try {
            this.container.open(player);
        }
        catch (error) {
            if (this.container.getViewers().length === 0) {
                activeContainers.delete(this.container);
            }
            const reason = error instanceof VirtualContainerOpenError
                ? error.reason
                : error instanceof Error
                    ? error.message
                    : String(error);
            console.warn(`[vc_ui] JucfContainer の表示に失敗しました: ${reason}`);
            if (player.isValid) {
                player.sendMessage(`§c[vc_ui] コンテナを開けませんでした: ${reason}`);
            }
        }
    }
    setRawSlotChangeHandler(handler) {
        this.rawSlotChangeHandler = handler;
        return this;
    }
    setCloseHandler(handler) {
        this.closeHandler = handler;
        return this;
    }
    handleRawSlotChange(event) {
        this.rawSlotChangeHandler?.(event, this);
    }
    handleClose(player) {
        this.closeHandler?.(player, this);
    }
    close(player) {
        return this.container.close(player);
    }
}
