import { EnchantmentTypes, ItemStack, system } from "@minecraft/server";
import { JucfContainer } from "./jucfContainer";
const PROMOTION_SHAKE_STEPS = [
    [-2, 0],
    [2, -1],
    [-2, 1],
    [2, 0],
    [-2, -1],
    [3, 1],
    [-3, -1],
    [3, -1],
    [-3, 1],
    [3, 0],
    [-4, -1],
    [4, 1],
    [-4, 1],
    [4, -1],
    [0, -2],
];
const SHAKE_SOUND_STEPS = {
    2: { sound: "note.hat", pitch: 1.0, volume: 0.45 },
    5: { sound: "note.hat", pitch: 1.15, volume: 0.5 },
    8: { sound: "note.hat", pitch: 1.3, volume: 0.55 },
    10: { sound: "note.pling", pitch: 1.35, volume: 0.5 },
    12: { sound: "note.hat", pitch: 1.45, volume: 0.6 },
    13: { sound: "note.hat", pitch: 1.6, volume: 0.62 },
    14: { sound: "note.pling", pitch: 1.75, volume: 0.65 },
};
const RARITY_ORDER = ["N", "R", "SR", "SSR"];
const RARITY_META = {
    N: {
        rarity: "N",
        label: "N",
        color: "§7",
        shulkerId: "minecraft:light_gray_shulker_box",
        cardTex: "textures/vc_ui/gacha_card_n",
        frameStyle: "dark_dim",
        openSound: "random.pop",
        openPitch: 1.0,
    },
    R: {
        rarity: "R",
        label: "R",
        color: "§b",
        shulkerId: "minecraft:light_blue_shulker_box",
        cardTex: "textures/vc_ui/gacha_card_r",
        frameStyle: "default",
        openSound: "note.chime",
        openPitch: 1.2,
    },
    SR: {
        rarity: "SR",
        label: "SR",
        color: "§d",
        shulkerId: "minecraft:purple_shulker_box",
        cardTex: "textures/vc_ui/gacha_card_sr",
        frameStyle: "green",
        openSound: "random.orb",
        openPitch: 1.1,
    },
    SSR: {
        rarity: "SSR",
        label: "SSR",
        color: "§6",
        shulkerId: "minecraft:yellow_shulker_box",
        cardTex: "textures/vc_ui/gacha_card_ssr",
        frameStyle: "gold",
        openSound: "random.levelup",
        openPitch: 1.0,
    },
};
const FLASH_TEXTURE = "textures/vc_ui/gacha_flash";
const BTN_GOLD = "textures/vc_ui/gacha_btn_gold";
const BTN_BLUE = "textures/vc_ui/gacha_btn_blue";
const BTN_EMERALD = "textures/vc_ui/gacha_btn_emerald";
const BTN_DARK = "textures/vc_ui/gacha_btn_dark";
const BTN_CLOSE = "textures/vc_ui/gacha_btn_close";
const GACHA_POOLS = {
    weapon: {
        SSR: [
            { itemId: "minecraft:netherite_sword", label: "ネザライトの剣", enchanted: true },
            { itemId: "minecraft:netherite_axe", label: "ネザライトの斧", enchanted: true },
        ],
        SR: [
            { itemId: "minecraft:diamond_sword", label: "ダイヤの剣", enchanted: true },
            { itemId: "minecraft:diamond_axe", label: "ダイヤの斧", enchanted: true },
        ],
        R: [
            { itemId: "minecraft:iron_sword", label: "鉄の剣" },
            { itemId: "minecraft:iron_axe", label: "鉄の斧" },
            { itemId: "minecraft:golden_sword", label: "金の剣" },
            { itemId: "minecraft:golden_axe", label: "金の斧" },
        ],
        N: [
            { itemId: "minecraft:stone_sword", label: "石の剣" },
            { itemId: "minecraft:stone_axe", label: "石の斧" },
            { itemId: "minecraft:wooden_sword", label: "木の剣" },
            { itemId: "minecraft:wooden_axe", label: "木の斧" },
        ],
    },
    material: {
        SSR: [
            { itemId: "minecraft:nether_star", label: "ネザースター" },
            { itemId: "minecraft:netherite_ingot", label: "ネザライトインゴット" },
        ],
        SR: [
            { itemId: "minecraft:diamond", label: "ダイヤモンド" },
            { itemId: "minecraft:emerald", label: "エメラルド" },
            { itemId: "minecraft:amethyst_shard", label: "アメジスト" },
            { itemId: "minecraft:ender_pearl", label: "エンダーパール" },
        ],
        R: [
            { itemId: "minecraft:gold_ingot", label: "金インゴット" },
            { itemId: "minecraft:iron_ingot", label: "鉄インゴット" },
            { itemId: "minecraft:quartz", label: "クォーツ" },
            { itemId: "minecraft:raw_gold", label: "金の原石" },
            { itemId: "minecraft:raw_iron", label: "鉄の原石" },
        ],
        N: [
            { itemId: "minecraft:iron_nugget", label: "鉄塊" },
            { itemId: "minecraft:gold_nugget", label: "金塊" },
            { itemId: "minecraft:clay_ball", label: "粘土玉" },
            { itemId: "minecraft:stick", label: "棒" },
            { itemId: "minecraft:coal", label: "石炭" },
        ],
    },
};
const GACHA_TYPE_META = {
    weapon: {
        name: "武器ガチャ",
        color: "§c",
        shortDesc: "各種レアリティの剣・斧が出現",
        featured: [
            { itemId: "minecraft:netherite_sword", rarity: "SSR", label: "ネザライトの剣" },
            { itemId: "minecraft:netherite_axe", rarity: "SSR", label: "ネザライトの斧" },
            { itemId: "minecraft:diamond_sword", rarity: "SR", label: "ダイヤの剣" },
            { itemId: "minecraft:iron_sword", rarity: "R", label: "鉄の剣" },
        ],
    },
    material: {
        name: "素材ガチャ",
        color: "§b",
        shortDesc: "宝石・インゴット・原石・日用品が出現",
        featured: [
            { itemId: "minecraft:nether_star", rarity: "SSR", label: "ネザースター" },
            { itemId: "minecraft:netherite_ingot", rarity: "SSR", label: "ネザライトインゴット" },
            { itemId: "minecraft:diamond", rarity: "SR", label: "ダイヤモンド" },
            { itemId: "minecraft:emerald", rarity: "SR", label: "エメラルド" },
        ],
    },
};
function pickRandom(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
}
function rollRarity(guaranteedSrPlus) {
    const r = Math.random();
    if (guaranteedSrPlus) {
        return r < 0.22 ? "SSR" : "SR";
    }
    if (r < 0.06)
        return "SSR";
    if (r < 0.25)
        return "SR";
    if (r < 0.6)
        return "R";
    return "N";
}
function rollShownRarity(trueRarity) {
    // 昇格演出は SSR 当選時のみ発生させる
    if (trueRarity === "SSR" && Math.random() < 0.45) {
        return pickRandom(["N", "R", "SR"]);
    }
    return trueRarity;
}
function createPreviewStack(entry) {
    const stack = new ItemStack(entry.itemId, 1);
    if (entry.enchanted) {
        try {
            const ench = stack.getComponent("minecraft:enchantable");
            const unbreaking = EnchantmentTypes.get("minecraft:unbreaking");
            if (ench && unbreaking && ench.canAddEnchantment({ type: unbreaking, level: 1 })) {
                ench.addEnchantment({ type: unbreaking, level: 1 });
            }
        }
        catch {
            // エンチャント付与失敗時は通常表示へフォールバック
        }
    }
    return stack;
}
function playSoundSafe(player, soundId, pitch = 1.0, volume = 0.85) {
    if (!player.isValid) {
        return;
    }
    try {
        player.playSound(soundId, { pitch, volume });
    }
    catch {
        // サウンド再生失敗は無視
    }
}
export function openGachaDemo(player) {
    const ui = new JucfContainer({
        size: 54,
        preset: "gacha",
    });
    let closed = false;
    let activeType = "weapon";
    let mode = "menu";
    let pulls = [];
    let isPlacing = false;
    let isBatchOpening = false;
    const timers = new Set();
    const schedule = (ticks, fn) => {
        if (closed || !player.isValid) {
            return;
        }
        const id = system.runTimeout(() => {
            timers.delete(id);
            if (!closed && player.isValid) {
                fn();
            }
        }, ticks);
        timers.add(id);
    };
    const clearAllTimers = () => {
        for (const id of timers) {
            try {
                system.clearRun(id);
            }
            catch {
                // 既に終了済みの runId は無視
            }
        }
        timers.clear();
        isPlacing = false;
        isBatchOpening = false;
    };
    ui.setCloseHandler(() => {
        closed = true;
        clearAllTimers();
    });
    const hideDynamicSlots = () => {
        for (let s = 4; s <= 39; s++) {
            ui.hideElement(s);
        }
    };
    const updateHeader = () => {
        const tMeta = GACHA_TYPE_META[activeType];
        ui.setTextElement(1, {
            x: 132,
            y: 31,
            width: 200,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: mode === "menu" ? "§eガチャメニュー" : `${tMeta.color}${tMeta.name}`,
        });
        ui.hideElement(2);
    };
    const buildPullState = (count) => {
        const list = [];
        for (let i = 0; i < count; i++) {
            const guaranteed = count === 10 && i === 9;
            const trueRarity = rollRarity(guaranteed);
            const shownRarity = rollShownRarity(trueRarity);
            const item = pickRandom(GACHA_POOLS[activeType][trueRarity]);
            list.push({
                index: i,
                trueRarity,
                shownRarity,
                item,
                stage: "unplaced",
                isGuaranteed: guaranteed,
                shakeStep: 0,
            });
        }
        return list;
    };
    const isAllOpened = () => pulls.length > 0 && pulls.every((p) => p.stage === "opened");
    const hasClosedOrUnplaced = () => pulls.some((p) => p.stage === "closed" || p.stage === "unplaced");
    const getTenCardRect = (index) => {
        const col = index % 5;
        const row = Math.floor(index / 5);
        return {
            x: 26 + col * 84,
            y: row === 0 ? 50 : 124,
        };
    };
    const renderSingleFooter = () => {
        const p = pulls[0];
        const opened = p?.stage === "opened";
        ui.setTextElement(34, {
            x: 68,
            y: 202,
            width: 96,
            height: 24,
            texturePath: BTN_BLUE,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§fメニューへ",
            onClick: () => {
                showMenu();
            },
        });
        ui.setTextElement(35, {
            x: 176,
            y: 202,
            width: 114,
            height: 24,
            texturePath: opened ? BTN_GOLD : BTN_EMERALD,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: opened ? "§eもう1回単発" : "§aシュルカー開封",
            onClick: () => {
                if (opened) {
                    startSinglePull();
                }
                else if (p) {
                    triggerOpenSlot(p);
                }
            },
        });
        ui.hideElement(36);
        ui.setTextElement(37, {
            x: 302,
            y: 202,
            width: 96,
            height: 24,
            texturePath: BTN_DARK,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§c閉じる",
            onClick: ({ player: pl, ui: target }) => {
                target.close(pl);
            },
        });
    };
    const renderTenFooter = () => {
        const allOpen = isAllOpened();
        const midLabel = isPlacing
            ? "§e配置スキップ"
            : allOpen
                ? "§eもう1回10連"
                : hasClosedOrUnplaced()
                    ? "§a一括開封"
                    : "§7開封中...";
        const midTex = isPlacing ? BTN_BLUE : allOpen ? BTN_GOLD : BTN_EMERALD;
        ui.setTextElement(34, {
            x: 68,
            y: 202,
            width: 96,
            height: 24,
            texturePath: BTN_BLUE,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§fメニューへ",
            onClick: () => {
                showMenu();
            },
        });
        ui.setTextElement(35, {
            x: 176,
            y: 202,
            width: 114,
            height: 24,
            texturePath: midTex,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: midLabel,
            onClick: () => {
                if (isPlacing) {
                    skipPlacement();
                }
                else if (allOpen) {
                    startTenPull();
                }
                else if (!isBatchOpening) {
                    openAllRemaining();
                }
            },
        });
        ui.hideElement(36);
        ui.setTextElement(37, {
            x: 302,
            y: 202,
            width: 96,
            height: 24,
            texturePath: BTN_DARK,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§c閉じる",
            onClick: ({ player: pl, ui: target }) => {
                target.close(pl);
            },
        });
    };
    const renderPullSlot = (state) => {
        if (mode === "single") {
            if (state.index !== 0)
                return;
            const shownMeta = RARITY_META[state.shownRarity];
            const trueMeta = RARITY_META[state.trueRarity];
            const cardMeta = state.stage === "opened" || state.stage === "promoting2" ? trueMeta : shownMeta;
            ui.setImageElement(4, {
                x: 162,
                y: 54,
                width: 140,
                height: 136,
                texturePath: cardMeta.cardTex,
                frameStyle: "none",
                disableClick: true,
                hideHover: true,
            });
            if (state.stage === "closed") {
                ui.setElement(14, {
                    itemId: shownMeta.shulkerId,
                    x: 206,
                    y: 72,
                    width: 52,
                    height: 52,
                    frameStyle: "none",
                    hideFrame: true,
                    hideHover: false,
                    touchSingleTap: true,
                    hoverText: `${shownMeta.color}${shownMeta.label} シュルカー`,
                    lore: ["§7クリックで開封"],
                    onClick: () => {
                        triggerOpenSlot(state);
                    },
                });
                ui.setTextElement(24, {
                    x: 170,
                    y: 138,
                    width: 124,
                    height: 14,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: `${shownMeta.color}${shownMeta.label} シュルカー`,
                });
                ui.setTextElement(25, {
                    x: 170,
                    y: 158,
                    width: 124,
                    height: 14,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: "§eクリックして開封",
                });
            }
            else if (state.stage === "promoting1") {
                ui.setImageElement(14, {
                    itemId: shownMeta.shulkerId,
                    x: 200,
                    y: 66,
                    width: 64,
                    height: 64,
                    texturePath: FLASH_TEXTURE,
                    frameStyle: "none",
                    disableClick: true,
                    hideHover: true,
                });
                ui.setTextElement(24, {
                    x: 170,
                    y: 140,
                    width: 124,
                    height: 16,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: "§e!? 昇格!!",
                });
                ui.hideElement(25);
            }
            else if (state.stage === "promoting1b") {
                ui.setImageElement(14, {
                    itemId: shownMeta.shulkerId,
                    x: 196,
                    y: 62,
                    width: 72,
                    height: 72,
                    texturePath: FLASH_TEXTURE,
                    frameStyle: "none",
                    disableClick: true,
                    hideHover: true,
                });
                ui.setTextElement(24, {
                    x: 170,
                    y: 140,
                    width: 124,
                    height: 16,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: "§6!! 昇格 !!",
                });
                ui.hideElement(25);
            }
            else if (state.stage === "promoting2") {
                const shakeIdx = Math.min(state.shakeStep, PROMOTION_SHAKE_STEPS.length - 1);
                const [dx, dy] = PROMOTION_SHAKE_STEPS[shakeIdx] ?? [0, 0];
                const grow = state.shakeStep >= 10 ? 2 : 0;
                const size = 58 + grow;
                ui.setElement(14, {
                    itemId: trueMeta.shulkerId,
                    x: 203 + dx - Math.floor(grow / 2),
                    y: 69 + dy - Math.floor(grow / 2),
                    width: size,
                    height: size,
                    frameStyle: "none",
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                });
                const isPromoted = state.shownRarity !== state.trueRarity;
                ui.setTextElement(24, {
                    x: 170,
                    y: 140,
                    width: 124,
                    height: 16,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: isPromoted
                        ? `${trueMeta.color}${trueMeta.label} へ昇格!`
                        : `${trueMeta.color}${trueMeta.label}!!`,
                });
                ui.hideElement(25);
            }
            else if (state.stage === "flashing") {
                ui.setImageElement(14, {
                    itemId: shownMeta.shulkerId,
                    x: 200,
                    y: 66,
                    width: 64,
                    height: 64,
                    texturePath: FLASH_TEXTURE,
                    frameStyle: "none",
                    disableClick: true,
                    hideHover: true,
                });
                ui.setTextElement(24, {
                    x: 170,
                    y: 140,
                    width: 124,
                    height: 14,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: "§f開封中...",
                });
                ui.hideElement(25);
            }
            else if (state.stage === "opened") {
                ui.setElement(14, {
                    itemStack: createPreviewStack(state.item),
                    x: 206,
                    y: 72,
                    width: 52,
                    height: 52,
                    frameStyle: "none",
                    hideFrame: true,
                    disableClick: true,
                    hideHover: false,
                    hoverText: `${trueMeta.color}[${trueMeta.label}] ${state.item.label}`,
                    lore: ["§7ガチャ獲得品"],
                });
                ui.setTextElement(24, {
                    x: 170,
                    y: 138,
                    width: 124,
                    height: 14,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: `${trueMeta.color}[${trueMeta.label}]`,
                });
                ui.setTextElement(25, {
                    x: 166,
                    y: 158,
                    width: 132,
                    height: 14,
                    hideFrame: true,
                    disableClick: true,
                    hideHover: true,
                    labelText: `§f${state.item.label}`,
                });
            }
            renderSingleFooter();
            return;
        }
        // 10連表示
        const pos = getTenCardRect(state.index);
        const cardSlot = 4 + state.index;
        const itemSlot = 14 + state.index;
        const labelSlot = 24 + state.index;
        if (state.stage === "unplaced") {
            ui.hideElement(cardSlot);
            ui.hideElement(itemSlot);
            ui.hideElement(labelSlot);
            return;
        }
        const shownMeta = RARITY_META[state.shownRarity];
        const trueMeta = RARITY_META[state.trueRarity];
        const cardMeta = state.stage === "opened" || state.stage === "promoting2" ? trueMeta : shownMeta;
        ui.setImageElement(cardSlot, {
            x: pos.x,
            y: pos.y,
            width: 68,
            height: 64,
            texturePath: cardMeta.cardTex,
            frameStyle: "none",
            disableClick: true,
            hideHover: true,
        });
        if (state.stage === "closed") {
            ui.setElement(itemSlot, {
                itemId: shownMeta.shulkerId,
                x: pos.x + 17,
                y: pos.y + 8,
                width: 34,
                height: 34,
                frameStyle: "none",
                hideFrame: true,
                hideHover: false,
                touchSingleTap: true,
                hoverText: `${shownMeta.color}${shownMeta.label} シュルカー`,
                lore: state.isGuaranteed
                    ? ["§e10枠目 SR以上確定", "§7クリックで開封"]
                    : ["§7クリックで開封"],
                onClick: () => {
                    triggerOpenSlot(state);
                },
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: state.isGuaranteed
                    ? `${shownMeta.color}${shownMeta.label} §e確定`
                    : `${shownMeta.color}${shownMeta.label}`,
            });
        }
        else if (state.stage === "promoting1") {
            ui.setImageElement(itemSlot, {
                itemId: shownMeta.shulkerId,
                x: pos.x + 14,
                y: pos.y + 5,
                width: 40,
                height: 40,
                texturePath: FLASH_TEXTURE,
                frameStyle: "none",
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§e!? 昇格!!",
            });
        }
        else if (state.stage === "promoting1b") {
            ui.setImageElement(itemSlot, {
                itemId: shownMeta.shulkerId,
                x: pos.x + 11,
                y: pos.y + 2,
                width: 46,
                height: 46,
                texturePath: FLASH_TEXTURE,
                frameStyle: "none",
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§6!! 昇格 !!",
            });
        }
        else if (state.stage === "promoting2") {
            const shakeIdx = Math.min(state.shakeStep, PROMOTION_SHAKE_STEPS.length - 1);
            const [dx, dy] = PROMOTION_SHAKE_STEPS[shakeIdx] ?? [0, 0];
            const grow = state.shakeStep >= 10 ? 2 : 0;
            const size = 38 + grow;
            ui.setElement(itemSlot, {
                itemId: trueMeta.shulkerId,
                x: pos.x + 15 + dx - Math.floor(grow / 2),
                y: pos.y + 6 + dy - Math.floor(grow / 2),
                width: size,
                height: size,
                frameStyle: "none",
                hideFrame: true,
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: `${trueMeta.color}${trueMeta.label}!!`,
            });
        }
        else if (state.stage === "flashing") {
            ui.setImageElement(itemSlot, {
                itemId: shownMeta.shulkerId,
                x: pos.x + 14,
                y: pos.y + 5,
                width: 40,
                height: 40,
                texturePath: FLASH_TEXTURE,
                frameStyle: "none",
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: "§f...",
            });
        }
        else if (state.stage === "opened") {
            ui.setElement(itemSlot, {
                itemStack: createPreviewStack(state.item),
                x: pos.x + 17,
                y: pos.y + 8,
                width: 34,
                height: 34,
                frameStyle: "none",
                hideFrame: true,
                disableClick: true,
                hideHover: false,
                hoverText: `${trueMeta.color}[${trueMeta.label}] ${state.item.label}`,
                lore: ["§7ガチャ獲得品"],
            });
            ui.setTextElement(labelSlot, {
                x: pos.x + 2,
                y: pos.y + 46,
                width: 64,
                height: 14,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: `${trueMeta.color}${trueMeta.label}`,
            });
        }
    };
    const runShakeAndReveal = (state) => {
        const trueMeta = RARITY_META[state.trueRarity];
        state.stage = "promoting2";
        state.shakeStep = 0;
        renderPullSlot(state);
        playSoundSafe(player, "note.bell", 1.2, 0.95);
        playSoundSafe(player, "random.orb", 1.35, 0.95);
        // SSR シュルカーを 2 tick × 15 ステップ = 30 tick (1.5 秒) 小刻みに振動させてから開封
        for (let step = 1; step < PROMOTION_SHAKE_STEPS.length; step++) {
            schedule(step * 2, () => {
                if (state.stage !== "promoting2")
                    return;
                state.shakeStep = step;
                renderPullSlot(state);
                const sfx = SHAKE_SOUND_STEPS[step];
                if (sfx) {
                    playSoundSafe(player, sfx.sound, sfx.pitch, sfx.volume);
                }
            });
        }
        schedule(PROMOTION_SHAKE_STEPS.length * 2, () => {
            if (state.stage !== "promoting2")
                return;
            state.stage = "opened";
            renderPullSlot(state);
            playSoundSafe(player, trueMeta.openSound, trueMeta.openPitch, 0.95);
            if (isAllOpened()) {
                isBatchOpening = false;
            }
            if (mode === "ten") {
                renderTenFooter();
            }
            else {
                renderSingleFooter();
            }
        });
    };
    const triggerOpenSlot = (state) => {
        if (state.stage !== "closed") {
            return;
        }
        const isPromotion = RARITY_ORDER.indexOf(state.trueRarity) > RARITY_ORDER.indexOf(state.shownRarity);
        const trueMeta = RARITY_META[state.trueRarity];
        if (isPromotion) {
            // 昇格演出（SSR 限定）: 閃光脈動 16 tick + 振動 30 tick = 合計 46 tick (約 2.3 秒)
            state.stage = "promoting1";
            renderPullSlot(state);
            playSoundSafe(player, "note.chime", 1.15, 0.9);
            schedule(8, () => {
                if (state.stage !== "promoting1")
                    return;
                state.stage = "promoting1b";
                renderPullSlot(state);
                playSoundSafe(player, "note.chime", 1.5, 0.95);
                playSoundSafe(player, "note.pling", 1.4, 0.8);
            });
            schedule(16, () => {
                if (state.stage !== "promoting1b")
                    return;
                runShakeAndReveal(state);
            });
            return;
        }
        if (state.trueRarity === "SSR") {
            // 通常 SSR も開封前に 1.5 秒小刻み振動演出を入れる
            runShakeAndReveal(state);
            return;
        }
        state.stage = "flashing";
        renderPullSlot(state);
        playSoundSafe(player, "random.click", 1.2, 0.7);
        schedule(3, () => {
            if (state.stage !== "flashing")
                return;
            state.stage = "opened";
            renderPullSlot(state);
            playSoundSafe(player, trueMeta.openSound, trueMeta.openPitch, 0.9);
            if (isAllOpened()) {
                isBatchOpening = false;
            }
            if (mode === "ten") {
                renderTenFooter();
            }
            else {
                renderSingleFooter();
            }
        });
    };
    const skipPlacement = () => {
        clearAllTimers();
        for (const state of pulls) {
            if (state.stage === "unplaced") {
                state.stage = "closed";
                renderPullSlot(state);
            }
        }
        playSoundSafe(player, "note.pling", 1.6, 0.75);
        renderTenFooter();
    };
    const openAllRemaining = () => {
        const targets = pulls.filter((p) => p.stage === "closed");
        if (targets.length === 0) {
            return;
        }
        isBatchOpening = true;
        renderTenFooter();
        targets.forEach((state, orderIdx) => {
            schedule(orderIdx * 2, () => {
                triggerOpenSlot(state);
                if (orderIdx === targets.length - 1) {
                    schedule(52, () => {
                        isBatchOpening = false;
                        if (mode === "ten") {
                            renderTenFooter();
                        }
                    });
                }
            });
        });
    };
    const showMenu = () => {
        clearAllTimers();
        mode = "menu";
        pulls = [];
        hideDynamicSlots();
        updateHeader();
        const tMeta = GACHA_TYPE_META[activeType];
        // 左側タブ (Slots 4..5)
        ui.setTextElement(4, {
            x: 20,
            y: 52,
            width: 112,
            height: 24,
            texturePath: activeType === "weapon" ? BTN_GOLD : BTN_DARK,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: activeType === "weapon" ? "§e武器ガチャ" : "§7武器ガチャ",
            onClick: () => {
                activeType = "weapon";
                showMenu();
            },
        });
        ui.setTextElement(5, {
            x: 20,
            y: 82,
            width: 112,
            height: 24,
            texturePath: activeType === "material" ? BTN_GOLD : BTN_DARK,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: activeType === "material" ? "§e素材ガチャ" : "§7素材ガチャ",
            onClick: () => {
                activeType = "material";
                showMenu();
            },
        });
        // 左側: 色付きシュルカーのレア度ガイド (Slots 6..13)
        const guideOrder = ["SSR", "SR", "R", "N"];
        const guideNames = {
            SSR: "§6SSR (6%)",
            SR: "§dSR (19%)",
            R: "§bR (35%)",
            N: "§7N (40%)",
        };
        guideOrder.forEach((rar, idx) => {
            const m = RARITY_META[rar];
            const gy = 114 + idx * 19;
            ui.setElement(6 + idx, {
                itemId: m.shulkerId,
                x: 22,
                y: gy,
                width: 16,
                height: 16,
                frameStyle: "none",
                hideFrame: true,
                disableClick: true,
                hideHover: true,
            });
            ui.setTextElement(10 + idx, {
                x: 42,
                y: gy + 2,
                width: 90,
                height: 12,
                hideFrame: true,
                disableClick: true,
                hideHover: true,
                labelText: guideNames[rar],
            });
        });
        // 右側バナー枠 (Slot 14) + 見出し (Slot 15) + 目玉アイテム4個 (Slots 16..19)
        ui.setImageElement(14, {
            x: 146,
            y: 52,
            width: 298,
            height: 136,
            texturePath: "textures/vc_ui/gem_info_panel_bg",
            frameStyle: "none",
            disableClick: true,
            hideHover: true,
        });
        ui.setTextElement(15, {
            x: 158,
            y: 62,
            width: 274,
            height: 14,
            hideFrame: true,
            disableClick: true,
            hideHover: true,
            labelText: `${tMeta.color}${tMeta.name} §7- ${tMeta.shortDesc}`,
        });
        tMeta.featured.forEach((feat, idx) => {
            const fm = RARITY_META[feat.rarity];
            ui.setElement(16 + idx, {
                itemStack: createPreviewStack({
                    itemId: feat.itemId,
                    label: feat.label,
                    enchanted: activeType === "weapon" && (feat.rarity === "SSR" || feat.rarity === "SR"),
                }),
                x: 164 + idx * 69,
                y: 100,
                width: 40,
                height: 40,
                texturePath: fm.cardTex,
                frameStyle: "none",
                hideFrame: true,
                disableClick: true,
                hideHover: false,
                hoverText: `${fm.color}[${fm.label}] ${feat.label}`,
                lore: ["§7ピックアップ対象"],
            });
        });
        // 下部実行ボタン (Slots 34..35)
        ui.setTextElement(34, {
            x: 146,
            y: 198,
            width: 142,
            height: 26,
            texturePath: BTN_BLUE,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§b単発を引く",
            onClick: () => {
                startSinglePull();
            },
        });
        ui.setTextElement(35, {
            x: 302,
            y: 198,
            width: 142,
            height: 26,
            texturePath: BTN_GOLD,
            frameStyle: "none",
            hideFrame: true,
            hideHover: true,
            touchSingleTap: true,
            labelText: "§e10連を引く",
            onClick: () => {
                startTenPull();
            },
        });
    };
    const startSinglePull = () => {
        clearAllTimers();
        mode = "single";
        pulls = buildPullState(1);
        pulls[0].stage = "closed";
        hideDynamicSlots();
        updateHeader();
        renderPullSlot(pulls[0]);
        playSoundSafe(player, "note.pling", 1.1, 0.8);
        if (pulls[0].shownRarity === "SSR") {
            playSoundSafe(player, "note.bell", 1.0, 0.85);
        }
    };
    const startTenPull = () => {
        clearAllTimers();
        mode = "ten";
        pulls = buildPullState(10);
        isPlacing = true;
        hideDynamicSlots();
        updateHeader();
        renderTenFooter();
        // 10枠を2 tick刻みで順番に配置する演出
        for (let i = 0; i < pulls.length; i++) {
            schedule(i * 2, () => {
                const st = pulls[i];
                if (!st || mode !== "ten")
                    return;
                st.stage = "closed";
                renderPullSlot(st);
                const pitch = 0.85 + i * 0.1;
                playSoundSafe(player, "note.pling", pitch, 0.72);
                if (st.shownRarity === "SSR") {
                    playSoundSafe(player, "note.bell", 1.15, 0.85);
                }
                if (i === pulls.length - 1) {
                    isPlacing = false;
                    renderTenFooter();
                }
            });
        }
    };
    // --- 常設フレーム (Slots 0..3) ---
    ui.setImageElement(0, {
        x: 4,
        y: 24,
        width: 457,
        height: 214,
        texturePath: "textures/vc_ui/gacha_stage_bg",
        frameStyle: "none",
        disableClick: true,
        hideHover: true,
    });
    ui.setTextElement(3, {
        x: 438,
        y: 29,
        width: 16,
        height: 16,
        texturePath: BTN_CLOSE,
        frameStyle: "none",
        hideFrame: true,
        touchSingleTap: true,
        labelText: "§f×",
        hoverText: "§c閉じる",
        lore: ["§7画面を閉じます"],
        onClick: ({ player: pl, ui: target }) => {
            target.close(pl);
        },
    });
    showMenu();
    ui.open(player);
}
