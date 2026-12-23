import { CommandPermissionLevel, CustomCommandParamType, CustomCommandStatus, ItemStack, Player, VirtualContainerOpenError, system, world, } from "@minecraft/server";
import { openBenchDemo } from "./vc_ui/benchDemo";
import { JucfContainer, registerJucfContainerEvents } from "./vc_ui/jucfContainer";
import { openSkillTreeDemo } from "./vc_ui/skillTreeDemo";
const VC_TITLE_PREFIX = "vc_ui:";
const DEFAULT_CONTAINER_SIZE = 27;
const MIN_CONTAINER_SIZE = 1;
const MAX_CONTAINER_SIZE = 54;
registerJucfContainerEvents();
function clampContainerSize(value) {
    const truncated = Math.trunc(value);
    if (Number.isNaN(truncated)) {
        return DEFAULT_CONTAINER_SIZE;
    }
    return Math.max(MIN_CONTAINER_SIZE, Math.min(MAX_CONTAINER_SIZE, truncated));
}
function createSampleItem(typeId, nameTag, lore) {
    const item = new ItemStack(typeId, 1);
    item.nameTag = nameTag;
    item.setLore(lore);
    return item;
}
function openSampleVirtualContainer(player, requestedSize = DEFAULT_CONTAINER_SIZE) {
    const size = clampContainerSize(requestedSize);
    const title = `${VC_TITLE_PREFIX}test`;
    const container = world.virtualContainerManager.create({
        size,
        title,
    });
    if (size > 0) {
        container.setItem(0, createSampleItem("minecraft:diamond", "§bサンプルアイテム", ["§7スロット 0 のテスト項目"]));
    }
    if (size > 4) {
        container.setItem(4, createSampleItem("minecraft:emerald", "§aイベント確認用", [
            "§7移動するとチャットにログが出ます",
        ]));
    }
    if (size > 13) {
        container.setItem(13, createSampleItem("minecraft:nether_star", "§e中央スロット", [
            "§7VirtualContainer 26.70 テスト",
        ]));
    }
    try {
        container.open(player);
    }
    catch (error) {
        const reason = error instanceof VirtualContainerOpenError
            ? error.reason
            : error instanceof Error
                ? error.message
                : String(error);
        console.warn(`[vc_ui] VirtualContainer の表示に失敗しました: ${reason}`);
        if (player.isValid) {
            player.sendMessage(`§c[vc_ui] コンテナを開けませんでした: ${reason}`);
        }
    }
}
function openJucfDemo(player, showInventory = false) {
    const ui = new JucfContainer({
        size: 54,
        showInventory,
        zoom: true,
    });
    const starPositions = [
        { x: 150, y: 72, label: "中央" },
        { x: 96, y: 56, label: "左上寄り" },
        { x: 198, y: 56, label: "右上寄り" },
        { x: 150, y: 86, label: "下中央" },
    ];
    let starStep = 0;
    let goldExpanded = true;
    let textClickCount = 0;
    let slot0HiddenAbove = false;
    let bgEnabled = false;
    ui.setElement(0, {
        itemId: "minecraft:diamond",
        x: 10,
        y: 10,
        width: 18,
        height: 18,
        name: "ダイヤモンド",
        onClick: ({ player: p }) => {
            p.sendMessage("§b[jucf] 左上ダイヤ (10, 10) をクリック");
        },
    });
    ui.setElement(1, {
        itemId: "minecraft:emerald",
        x: 288,
        y: 10,
        width: 18,
        height: 18,
        name: "エメラルド",
        onClick: ({ player: p }) => {
            p.sendMessage("§a[jucf] 右上エメラルド (288, 10) をクリック");
        },
    });
    ui.setElement(2, {
        itemId: "minecraft:nether_star",
        x: starPositions[0].x,
        y: starPositions[0].y,
        width: 18,
        height: 18,
        name: "§eクリックで移動",
        lore: ["§7画面を開いたまま座標を変更します"],
        onClick: ({ player: p, ui: target }) => {
            starStep = (starStep + 1) % starPositions.length;
            const next = starPositions[starStep];
            target.moveElement(2, next.x, next.y);
            p.sendMessage(`§e[jucf] 移動: ${next.label} (${next.x}, ${next.y})`);
        },
    });
    ui.setElement(3, {
        itemId: "minecraft:gold_ingot",
        x: 38,
        y: 88,
        width: 36,
        height: 36,
        name: "§6サイズ切替 (36x36 / 18x18)",
        lore: ["§7クリックで枠と表示サイズを切り替えます"],
        onClick: ({ player: p, ui: target }) => {
            goldExpanded = !goldExpanded;
            const nextSize = goldExpanded ? 36 : 18;
            target.resizeElement(3, nextSize, nextSize);
            p.sendMessage(`§6[jucf] 金インゴットのサイズ変更: ${nextSize}x${nextSize}`);
        },
    });
    ui.setElement(4, {
        itemId: "minecraft:amethyst_shard",
        x: 222,
        y: 104,
        width: 18,
        height: 18,
        hideFrame: true,
        name: "アメジストの欠片",
        onClick: ({ player: p }) => {
            p.sendMessage("§d[jucf] 枠非表示アメジスト (222, 104) をクリック");
        },
    });
    ui.setElement(5, {
        itemId: "minecraft:iron_sword",
        x: 150,
        y: 136,
        width: 18,
        height: 18,
        name: "鉄の剣",
        onClick: ({ player: p }) => {
            p.sendMessage("§f[jucf] 鉄の剣 (150, 136) をクリック");
        },
    });
    ui.setTextElement(6, {
        x: 94,
        y: 10,
        width: 128,
        height: 20,
        hideFrame: false,
        hideHover: false,
        labelText: "§eテキストボタン (0)",
        hoverText: "§6ホバー専用タイトル",
        lore: ["§7ラベルと別内容のホバー表示"],
        onClick: ({ player: p, ui: target }) => {
            textClickCount += 1;
            target.updateElement(6, { labelText: `§eテキストボタン (${textClickCount})` });
            p.sendMessage(`§e[jucf] テキストボタンをクリック (${textClickCount})`);
        },
    });
    ui.setTextElement(7, {
        x: 94,
        y: 34,
        width: 128,
        height: 14,
        hideFrame: true,
        disableClick: true,
        hideHover: false,
        name: "§bクリック不可テキスト",
        lore: ["§7disableClick: true / hideHover: false", "§7クリック無効・ホバー表示あり"],
    });
    ui.setTextElement(8, {
        x: 236,
        y: 36,
        width: 72,
        height: 12,
        hideFrame: true,
        disableClick: true,
        hideHover: true,
        name: "§8↓透明ボタン",
    });
    ui.setHitboxElement(9, {
        x: 242,
        y: 50,
        width: 62,
        height: 40,
        onClick: ({ player: p, ui: target }) => {
            textClickCount += 1;
            target.updateElement(6, { labelText: `§eテキストボタン (${textClickCount})` });
            p.sendMessage("§d[jucf] 透明クリック領域 (242, 50, 62x40) をクリック");
        },
    });
    ui.setTextElement(10, {
        x: 10,
        y: 42,
        width: 72,
        height: 20,
        hideFrame: false,
        name: "§dSlot0画面外",
        lore: ["§7Slot 0 の Y 座標を 10 ⇔ -40 で切替", "§7画面外でも他スロットが消えないか検証"],
        onClick: ({ player: p, ui: target }) => {
            slot0HiddenAbove = !slot0HiddenAbove;
            const nextY = slot0HiddenAbove ? -40 : 10;
            target.moveElement(0, 10, nextY);
            target.updateElement(10, {
                name: slot0HiddenAbove ? "§aSlot0戻す" : "§dSlot0画面外",
            });
            p.sendMessage(slot0HiddenAbove
                ? "§d[jucf] Slot 0 をビューポート外 (y=-40) に移動しました"
                : "§a[jucf] Slot 0 を表示域 (y=10) に戻しました");
        },
    });
    ui.setElement(11, {
        itemId: "minecraft:book",
        x: 94,
        y: 106,
        width: 118,
        height: 22,
        showItem: true,
        texturePath: "textures/vc_ui/l_bl",
        frameStyle: "gold",
        hideHover: false,
        labelText: "§f画像+文字+ｱｲﾃﾑ",
        hoverText: "§b4軸+3分割テスト",
        lore: ["§7背景画像・アイテム・文字・別ホバーを同時表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§b[jucf] 4軸同時デモ (Slot 11) をクリック");
        },
    });
    ui.setTextElement(12, {
        x: 10,
        y: 64,
        width: 72,
        height: 18,
        hideFrame: false,
        labelText: "§b背景切替",
        onClick: ({ player: p, ui: target }) => {
            bgEnabled = !bgEnabled;
            if (bgEnabled) {
                target.setImageElement(49, {
                    x: 0,
                    y: 0,
                    width: 318,
                    height: 162,
                    texturePath: "textures/vc_ui/l_bl",
                    disableClick: true,
                    fixed: true,
                });
                p.sendMessage("§b[jucf] 背景テクスチャ ON (Slot 49)");
            }
            else {
                target.hideElement(49);
                p.sendMessage("§7[jucf] 背景テクスチャ OFF");
            }
        },
    });
    ui.setElement(27, {
        itemId: "minecraft:lapis_lazuli",
        x: 10,
        y: 138,
        width: 18,
        height: 18,
        frameStyle: "green",
        name: "ラピスラズリ",
        onClick: ({ player: p }) => {
            p.sendMessage("§9[jucf] Slot 27 (ラピスラズリ) をクリック");
        },
    });
    ui.setElement(36, {
        itemId: "minecraft:redstone",
        x: 84,
        y: 138,
        width: 18,
        height: 18,
        frameStyle: "gold",
        name: "レッドストーンダスト",
        onClick: ({ player: p }) => {
            p.sendMessage("§c[jucf] Slot 36 (レッドストーン) をクリック");
        },
    });
    ui.setElement(45, {
        itemId: "minecraft:ender_pearl",
        x: 212,
        y: 138,
        width: 18,
        height: 18,
        frameStyle: "green",
        name: "エンダーパール",
        onClick: ({ player: p }) => {
            p.sendMessage("§3[jucf] Slot 45 (エンダーパール) をクリック");
        },
    });
    ui.setElement(50, {
        itemId: "minecraft:netherite_ingot",
        x: 288,
        y: 138,
        width: 18,
        height: 18,
        frameStyle: "gold",
        name: "ネザライトインゴット",
        onClick: ({ player: p }) => {
            p.sendMessage("§6[jucf] Slot 50 (ネザライト) をクリック");
        },
    });
    ui.open(player);
}
function openJucfPanDemo(player, panOrigin = "center") {
    const ui = new JucfContainer({
        size: 27,
        preset: "pan",
        panOrigin,
    });
    const starPositions = [
        { x: 311, y: 171, label: "中央" },
        { x: 140, y: 96, label: "左上(NW)" },
        { x: 470, y: 96, label: "右上(NE)" },
        { x: 470, y: 260, label: "右下(SE)" },
        { x: 140, y: 260, label: "左下(SW)" },
    ];
    let starStep = 0;
    let nwCount = 0;
    let neCount = 0;
    let swCount = 0;
    let seCount = 0;
    // 左上 (NW)
    ui.setElement(0, {
        itemId: "minecraft:diamond",
        x: 16,
        y: 16,
        width: 18,
        height: 18,
        name: "§bNW ダイヤ (16, 16)",
        lore: ["§7初期表示域のアイテム"],
        onClick: ({ player: p }) => {
            p.sendMessage("§b[pan] NW ダイヤ (16, 16) をクリック");
        },
    });
    ui.setTextElement(1, {
        x: 54,
        y: 16,
        width: 150,
        height: 22,
        hideFrame: false,
        name: "§eNW カウントボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            nwCount += 1;
            target.updateElement(1, { name: `§eNW カウントボタン (${nwCount})` });
            p.sendMessage(`§e[pan] NW ボタン (${nwCount})`);
        },
    });
    ui.setTextElement(2, {
        x: 16,
        y: 48,
        width: 250,
        height: 14,
        hideFrame: true,
        name: "§7右ドラッグで 640x360 を自在に移動",
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] NW 案内テキストをクリック");
        },
    });
    ui.setElement(3, {
        itemId: "minecraft:nether_star",
        x: starPositions[0].x,
        y: starPositions[0].y,
        width: 18,
        height: 18,
        name: "§e4象限ワープスター",
        lore: ["§7クリックで 中央→NW→NE→SE→SW を移動"],
        onClick: ({ player: p, ui: target }) => {
            starStep = (starStep + 1) % starPositions.length;
            const next = starPositions[starStep];
            target.moveElement(3, next.x, next.y);
            p.sendMessage(`§e[pan] スター移動: ${next.label} (${next.x}, ${next.y})`);
        },
    });
    // 右上 (NE)
    ui.setElement(4, {
        itemId: "minecraft:emerald",
        x: 360,
        y: 24,
        width: 18,
        height: 18,
        name: "§aNE エメラルド (360, 24)",
        lore: ["§7右へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§a[pan] NE エメラルド (360, 24) をクリック");
        },
    });
    ui.setTextElement(5, {
        x: 410,
        y: 70,
        width: 140,
        height: 22,
        hideFrame: false,
        name: "§aNE ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            neCount += 1;
            target.updateElement(5, { name: `§aNE ボタン (${neCount})` });
            p.sendMessage(`§a[pan] NE ボタン (${neCount})`);
        },
    });
    ui.setElement(6, {
        itemId: "minecraft:gold_ingot",
        x: 590,
        y: 24,
        width: 32,
        height: 32,
        name: "§6NE 金インゴット (590, 24)",
        lore: ["§7右端付近の確認用 32x32"],
        onClick: ({ player: p }) => {
            p.sendMessage("§6[pan] NE 金インゴット (590, 24) をクリック");
        },
    });
    // 左下 (SW)
    ui.setElement(7, {
        itemId: "minecraft:amethyst_shard",
        x: 24,
        y: 210,
        width: 18,
        height: 18,
        name: "§dSW アメジスト (24, 210)",
        lore: ["§7下へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§d[pan] SW アメジスト (24, 210) をクリック");
        },
    });
    ui.setTextElement(8, {
        x: 70,
        y: 250,
        width: 140,
        height: 22,
        hideFrame: false,
        name: "§dSW ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            swCount += 1;
            target.updateElement(8, { name: `§dSW ボタン (${swCount})` });
            p.sendMessage(`§d[pan] SW ボタン (${swCount})`);
        },
    });
    ui.setElement(9, {
        itemId: "minecraft:iron_sword",
        x: 24,
        y: 316,
        width: 24,
        height: 24,
        name: "§fSW 鉄の剣 (24, 316)",
        lore: ["§7下端付近の確認用 24x24"],
        onClick: ({ player: p }) => {
            p.sendMessage("§f[pan] SW 鉄の剣 (24, 316) をクリック");
        },
    });
    // 右下 (SE)
    ui.setElement(10, {
        itemId: "minecraft:compass",
        x: 360,
        y: 210,
        width: 18,
        height: 18,
        name: "§9SE コンパス (360, 210)",
        lore: ["§7右下へパンして表示"],
        onClick: ({ player: p }) => {
            p.sendMessage("§9[pan] SE コンパス (360, 210) をクリック");
        },
    });
    ui.setTextElement(11, {
        x: 420,
        y: 250,
        width: 150,
        height: 22,
        hideFrame: false,
        name: "§bSE ボタン (0)",
        onClick: ({ player: p, ui: target }) => {
            seCount += 1;
            target.updateElement(11, { name: `§bSE ボタン (${seCount})` });
            p.sendMessage(`§b[pan] SE ボタン (${seCount})`);
        },
    });
    ui.setElement(12, {
        itemId: "minecraft:netherite_ingot",
        x: 596,
        y: 316,
        width: 28,
        height: 28,
        name: "§8SE ネザライト (596, 316)",
        lore: ["§7右下隅の確認用 28x28"],
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] SE ネザライト (596, 316) をクリック");
        },
    });
    ui.setTextElement(13, {
        x: 340,
        y: 292,
        width: 240,
        height: 14,
        hideFrame: true,
        name: "§7右ドラッグで左・上(SW/NE/NW)へ移動",
        onClick: ({ player: p }) => {
            p.sendMessage("§7[pan] SE 案内テキストをクリック");
        },
    });
    ui.open(player);
}
system.beforeEvents.startup.subscribe((event) => {
    event.customCommandRegistry.registerCommand({
        name: "vc:open",
        description: "バーチャルコンテナのテスト画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "size",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawSize) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const size = typeof rawSize === "number" ? clampContainerSize(rawSize) : DEFAULT_CONTAINER_SIZE;
        system.run(() => {
            if (entity.isValid) {
                openSampleVirtualContainer(entity, size);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `VirtualContainer (${size}) を開きます。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:jucf",
        description: "アイテム名座標指定（vc_ui:jucf）のデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "with_inv",
                type: CustomCommandParamType.Boolean,
            },
        ],
    }, (origin, withInv) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const showInventory = withInv === true;
        system.run(() => {
            if (entity.isValid) {
                openJucfDemo(entity, showInventory);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf${showInventory ? ":inv" : ""} デモ画面を開きます。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:pan",
        description: "2D パン移動（vc_ui:jucf:pan）のデモ画面を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "x",
                type: CustomCommandParamType.Integer,
            },
            {
                name: "y",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawX, rawY) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const hasCoords = typeof rawX === "number" || typeof rawY === "number";
        const panOrigin = hasCoords
            ? { x: rawX ?? 0, y: rawY ?? 0 }
            : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openJucfPanDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf:pan デモ画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:skill",
        description: "スキルツリー風プリセット（vc_ui:jucf:skill）を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "x",
                type: CustomCommandParamType.Integer,
            },
            {
                name: "y",
                type: CustomCommandParamType.Integer,
            },
        ],
    }, (origin, rawX, rawY) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const hasCoords = typeof rawX === "number" || typeof rawY === "number";
        const panOrigin = hasCoords
            ? { x: rawX ?? 0, y: rawY ?? 0 }
            : "center";
        const label = hasCoords ? `(${rawX ?? 0}, ${rawY ?? 0})` : "center";
        system.run(() => {
            if (entity.isValid) {
                openSkillTreeDemo(entity, panOrigin);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf:skill 画面を開きます（開始位置: ${label}）。`,
        };
    });
    event.customCommandRegistry.registerCommand({
        name: "vc:bench",
        description: "view バインド・レンダラー負荷比較（vc_ui:jucf:bench）を開きます",
        permissionLevel: CommandPermissionLevel.Any,
        cheatsRequired: false,
        optionalParameters: [
            {
                name: "level",
                type: CustomCommandParamType.Integer,
            },
            {
                name: "live",
                type: CustomCommandParamType.Boolean,
            },
        ],
    }, (origin, rawLevel, rawLive) => {
        const entity = origin.sourceEntity;
        if (!(entity instanceof Player)) {
            return {
                status: CustomCommandStatus.Failure,
                message: "このコマンドはプレイヤーのみ実行できます。",
            };
        }
        const level = typeof rawLevel === "number" ? Math.max(0, Math.min(2, Math.trunc(rawLevel))) : 0;
        const live = rawLive === true;
        system.run(() => {
            if (entity.isValid) {
                openBenchDemo(entity, level, live);
            }
        });
        return {
            status: CustomCommandStatus.Success,
            message: `vc_ui:jucf:bench 画面を開きます（初期レベル: ${level}, 毎tick更新: ${live ? "ON" : "OFF"}）。`,
        };
    });
});
world.afterEvents.itemUse.subscribe((event) => {
    if (event.itemStack.typeId !== "minecraft:compass") {
        return;
    }
    openSampleVirtualContainer(event.source, DEFAULT_CONTAINER_SIZE);
});
world.afterEvents.virtualContainerItemChange.subscribe((event) => {
    if (!event.container.title.startsWith(VC_TITLE_PREFIX)) {
        return;
    }
    if (event.container.title.startsWith("vc_ui:jucf")) {
        return;
    }
    const beforeId = event.beforeItemStack?.typeId ?? "empty";
    const afterId = event.itemStack?.typeId ?? "empty";
    const message = `[vc_ui] slot ${event.slot}: ${beforeId} -> ${afterId}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§a${message}`);
    }
});
world.afterEvents.virtualContainerClose.subscribe((event) => {
    if (!event.container.title.startsWith(VC_TITLE_PREFIX)) {
        return;
    }
    if (event.container.title.startsWith("vc_ui:jucf")) {
        return;
    }
    const filledCount = event.items.filter((item) => item !== undefined).length;
    const message = `[vc_ui] closed (${event.reason}) / items: ${filledCount}/${event.items.length}`;
    console.warn(message);
    if (event.player.isValid) {
        event.player.sendMessage(`§7${message}`);
    }
});
