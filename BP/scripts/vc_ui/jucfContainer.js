import { ItemStack, VirtualContainerOpenError, system, world, } from "@minecraft/server";
import { DEFAULT_SLOT_HEIGHT, DEFAULT_SLOT_WIDTH, JUCF_HIDDEN_MARKER, JUCF_PRESET_INV_PREFIX, JUCF_PRESET_PAN_PREFIX, JUCF_PRESET_PREFIX, JUCF_PRESET_SKILL_PREFIX, encodeJucfItemName, encodeJucfPanTitle, encodeJucfSkillTitle, hasJucfHeader, } from "./layoutCodec";
const activeContainers = new Map();
let eventsRegistered = false;
function buildItemStack(slot, element) {
    const item = new ItemStack(element.itemId ?? "minecraft:paper", element.amount ?? 1);
    item.nameTag = encodeJucfItemName(element.name, {
        x: element.x,
        y: element.y,
        width: element.width ?? DEFAULT_SLOT_WIDTH,
        height: element.height ?? DEFAULT_SLOT_HEIGHT,
        mode: element.mode ?? "item",
        frameStyle: element.frameStyle,
        hideFrame: element.hideFrame ?? false,
        hideHover: element.hideHover ?? false,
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
        maxDistance: 4,
    });
    for (const entity of nearbyItems) {
        const itemComp = entity.getComponent("minecraft:item");
        if (itemComp && isManagedJucfItemName(itemComp.itemStack.nameTag)) {
            entity.remove();
        }
    }
}
function returnItemToPlayer(player, item) {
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
        const element = ui.getElement(event.slot);
        if (!element) {
            return;
        }
        const preventTake = element.preventTake ?? true;
        const placedNonJucfItem = event.itemStack && !hasJucfHeader(event.itemStack.nameTag)
            ? event.itemStack.clone()
            : undefined;
        if (preventTake) {
            ui.refreshSlot(event.slot);
            purgeJucfItemsFromPlayer(event.player);
            if (placedNonJucfItem) {
                returnItemToPlayer(event.player, placedNonJucfItem);
            }
            system.run(() => {
                purgeJucfItemsFromPlayer(event.player);
                ui.refreshSlot(event.slot);
            });
        }
        if (element.onClick && event.player.isValid) {
            element.onClick({
                player: event.player,
                slot: event.slot,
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
    elements = new Map();
    constructor(options) {
        this.size = Math.max(1, Math.min(54, Math.trunc(options.size)));
        const preset = options.preset ?? (options.showInventory ? "inv" : "default");
        const prefix = preset === "skill"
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
    }
    getElement(slot) {
        return this.elements.get(slot);
    }
    setElement(slot, element) {
        if (slot < 0 || slot >= this.size) {
            return this;
        }
        this.elements.set(slot, { ...element });
        this.container.setItem(slot, buildItemStack(slot, element));
        return this;
    }
    setTextElement(slot, options) {
        return this.setElement(slot, {
            ...options,
            itemId: options.itemId ?? "minecraft:paper",
            mode: "text",
            hideHover: options.hideHover ?? true,
        });
    }
    setHitboxElement(slot, options) {
        return this.setElement(slot, {
            ...options,
            itemId: options.itemId ?? "minecraft:paper",
            name: options.name ?? "",
            mode: "hitbox",
            frameStyle: options.frameStyle ?? "none",
            hideFrame: options.hideFrame ?? true,
            hideHover: options.hideHover ?? true,
        });
    }
    setImageElement(slot, options) {
        const { texturePath, ...rest } = options;
        return this.setElement(slot, {
            ...rest,
            itemId: options.itemId ?? "minecraft:paper",
            name: texturePath,
            mode: "image",
            frameStyle: options.frameStyle ?? "none",
            hideFrame: options.hideFrame ?? true,
            hideHover: options.hideHover ?? true,
        });
    }
    updateElement(slot, patch) {
        const element = this.elements.get(slot);
        if (!element) {
            return this;
        }
        const next = { ...element, ...patch };
        this.elements.set(slot, next);
        this.container.setItem(slot, buildItemStack(slot, next));
        return this;
    }
    refreshSlot(slot) {
        const element = this.elements.get(slot);
        if (!element) {
            return this;
        }
        this.container.setItem(slot, buildItemStack(slot, element));
        return this;
    }
    moveElement(slot, x, y) {
        const element = this.elements.get(slot);
        if (!element) {
            return this;
        }
        element.x = x;
        element.y = y;
        this.container.setItem(slot, buildItemStack(slot, element));
        return this;
    }
    resizeElement(slot, width, height) {
        const element = this.elements.get(slot);
        if (!element) {
            return this;
        }
        element.width = width;
        element.height = height;
        this.container.setItem(slot, buildItemStack(slot, element));
        return this;
    }
    clearElement(slot) {
        if (slot < 0 || slot >= this.size) {
            return this;
        }
        this.elements.delete(slot);
        this.container.setItem(slot, undefined);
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
        this.elements.delete(slot);
        const hidden = new ItemStack("minecraft:paper", 1);
        hidden.nameTag = JUCF_HIDDEN_MARKER;
        this.container.setItem(slot, hidden);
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
    close(player) {
        return this.container.close(player);
    }
}
